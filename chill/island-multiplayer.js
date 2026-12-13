(function(global){
  'use strict';
  const validRoom=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,23}$/.test(value);
  const trimName=value=>Array.from(String(value||'').trim()).slice(0,12).join('')||'放空旅人';
  class IslandConnection {
    constructor({room,name,getState,onChange,onReady,onCorrection}){
      Object.assign(this,{room,name,getState,onChange,onReady,onCorrection});
      this.players=new Map();this.id=null;this.joined=false;this.everJoined=false;this.offset=0;this.retry=0;this.generation=0;this.seq=0;this.paused=false;this.status='connecting';this.lastState='';this.lastHeard=Date.now();
      this.pulseTimer=setInterval(()=>this.publishNow(),100);
      this.heartbeatTimer=setInterval(()=>this.heartbeat(),25000);
    }
    now(){return Date.now()+this.offset;}
    notify(){if(this.notifyTimer)return;this.notifyTimer=setTimeout(()=>{this.notifyTimer=null;this.onChange?.();},150);}
    setStatus(status){this.status=status;this.notify();}
    endpoint(){
      const url=new URL(global.ISLAND_MULTIPLAYER_CONFIG?.endpoint||'/_island/ws',location.href);
      if(url.protocol==='http:')url.protocol='ws:';if(url.protocol==='https:')url.protocol='wss:';
      if(!['ws:','wss:'].includes(url.protocol)||(location.protocol==='https:'&&url.protocol!=='wss:'))throw new Error('INVALID_ENDPOINT');
      url.searchParams.set('room',this.room);return url.href;
    }
    connect(){
      if(this.paused)return;clearTimeout(this.retryTimer);const generation=++this.generation;
      if(this.socket){try{this.socket.close(1000,'RECONNECT');}catch{}}
      this.joined=false;this.players.clear();this.setStatus(this.retry?'reconnecting':'connecting');
      let socket;try{socket=new WebSocket(this.endpoint());}catch{this.setStatus('offline');return;}
      this.socket=socket;
      const current=()=>generation===this.generation&&!this.paused;
      this.connectTimer=setTimeout(()=>{if(current()&&!this.joined)socket.close();},10000);
      socket.addEventListener('open',()=>{if(current()){this.lastHeard=Date.now();socket.send(JSON.stringify({t:'join',v:1,name:this.name,fresh:!this.everJoined,state:this.getState()}));}});
      socket.addEventListener('message',event=>{
        if(!current())return;this.lastHeard=Date.now();if(event.data==='island-pong')return;
        let packet;try{packet=JSON.parse(event.data);}catch{return;}
        if(packet.t==='welcome'){
          clearTimeout(this.connectTimer);this.offset=packet.serverNow-Date.now();this.id=packet.id;this.capacity=packet.capacity;this.seq=0;this.joined=true;this.retry=0;this.lastState='';
          this.players.clear();for(const p of packet.players||[])this.updatePlayer(p);
          const first=!this.everJoined;this.everJoined=true;this.setStatus('online');this.onReady?.({self:this.players.get(this.id),first});this.publishNow(true);return;
        }
        if(packet.t==='clock'&&Number.isFinite(packet.serverNow)){const transit=Number.isFinite(packet.sentAt)?Math.max(0,(Date.now()-packet.sentAt)/2):0;this.offset=packet.serverNow+transit-Date.now();return;}
        if(packet.t==='joined'||packet.t==='player'){this.updatePlayer(packet.player);this.notify();return;}
        if(packet.t==='left'){this.players.delete(packet.id);this.notify();return;}
        if(packet.t==='correct'&&Number.isFinite(packet.x)&&Number.isFinite(packet.y))this.onCorrection?.(packet);
      });
      socket.addEventListener('close',event=>{
        if(!current())return;clearTimeout(this.connectTimer);this.joined=false;this.players.clear();
        if(event.code===4001){this.setStatus('full');return;}
        this.setStatus('reconnecting');const delay=Math.min(30000,1000*Math.pow(2,this.retry++))+Math.random()*500;this.retryTimer=setTimeout(()=>this.connect(),delay);
      });
      socket.addEventListener('error',()=>{if(current())this.setStatus('reconnecting');});
    }
    point(p,now=performance.now()){const q=Math.min(1,Math.max(0,(now-p.receivedAt)/125));return{x:p.fromX+(p.x-p.fromX)*q,y:p.fromY+(p.y-p.fromY)*q};}
    updatePlayer(player){
      if(!player||typeof player.id!=='string'||!Number.isFinite(player.x)||!Number.isFinite(player.y))return;
      const old=this.players.get(player.id),point=old?this.point(old):player,now=performance.now();
      const jumpUntil=player.fish?.jump&&!old?.fish?.jump?now+1500:old?.jumpUntil||0;
      this.players.set(player.id,{...player,fromX:point.x,fromY:point.y,receivedAt:now,jumpUntil});
    }
    peers(now=performance.now()){return Array.from(this.players.values()).filter(p=>p.id!==this.id).map(p=>({...p,...this.point(p,now),step:now/1000*(p.running?11:8),fishJumpUntil:p.jumpUntil}));}
    send(packet){if(this.socket?.readyState===WebSocket.OPEN&&this.socket.bufferedAmount<65536){this.socket.send(typeof packet==='string'?packet:JSON.stringify(packet));return true;}return false;}
    publishNow(force=false){
      if(!this.joined)return;const state=this.getState(),serialized=JSON.stringify(state);
      if(!force&&serialized===this.lastState)return;
      if(this.send({t:'state',seq:++this.seq,state})){this.lastState=serialized;this.notify();}
    }
    heartbeat(){
      if(this.paused||!this.joined)return;
      if(Date.now()-this.lastHeard>90000){this.socket.close();return;}
      this.pings=(this.pings||0)+1;this.send(this.pings%4? 'island-ping':{t:'clock',sentAt:Date.now()});
    }
    change(name,room){
      this.name=trimName(name);
      if(room!==this.room){this.room=room;this.retry=0;this.connect();}
      else if(this.joined)this.send({t:'rename',name:this.name});
      else{this.retry=0;this.connect();}
    }
    pause(){this.paused=true;this.generation++;clearTimeout(this.retryTimer);clearTimeout(this.connectTimer);this.socket?.close(1000,'LEAVING');this.joined=false;this.players.clear();this.setStatus('offline');}
    reenter(){this.paused=false;this.everJoined=false;this.retry=0;this.connect();}
  }

  function create(root,{getState,onReady,onCorrection}){
    const $=id=>root.querySelector('#'+(root.dataset.idPrefix||'')+id);
    let profile={};try{profile=JSON.parse(localStorage.getItem('holiday-island-profile-v1')||'{}')||{};}catch{}
    const queryRoom=new URL(location.href).searchParams.get('room'),room=validRoom(queryRoom)?queryRoom:'breeze';
    const name=profile.name?trimName(profile.name):'旅人'+String(crypto.getRandomValues(new Uint32Array(1))[0]%900+100);
    $('mp-name').value=name;$('mp-room').value=room;
    let connection;
    let noteUntil=0;
    function describe(state){return state.wash?.phase==='gone'?'被浪花帶去放假':state.wash?.phase!=='idle'?'正被浪花帶走':state.fish?`釣魚中 · ${state.fishCount} 條`:state.running?`繞島慢跑 · ${state.laps} 圈`:state.sitting?'坐著發呆':state.walking?'散步中':'一起等放假';}
    function renderRoster(){
      const online=connection.status==='online',labels={connecting:'正在連線…',reconnecting:'連線中斷，重連中',offline:'尚未連線',full:'房間已滿，請換一間'};
      const text=online?`${connection.room} · 在線 ${connection.players.size}/${connection.capacity} 人`:labels[connection.status]||'尚未連線';
      if($('mp-status').textContent!==text)$('mp-status').textContent=text;
      root.dataset.connection=connection.status;
      if(performance.now()>noteUntil)$('mp-note').textContent=online?'分享房間連結，就能跟朋友待在同一座小島。':'連線恢復前仍可單人遊玩；其他玩家會在連線後出現。';
      const fragment=document.createDocumentFragment();
      if(online)for(const p of connection.players.values()){
        const own=p.id===connection.id,state=own?getState():p,item=document.createElement('li'),label=document.createElement('span'),detail=document.createElement('small');
        label.textContent=p.name+(own?'（你）':'');detail.textContent=describe(state);
        if(state.deadline&&state.wash?.phase==='idle'){const minutes=Math.max(0,Math.ceil((state.deadline.at-connection.now())/60000));detail.textContent+=` · ${minutes>=60?Math.floor(minutes/60)+' 小時':minutes+' 分鐘'}後放假`;}
        item.append(label,detail);fragment.append(item);
      }
      $('mp-roster').replaceChildren(fragment);
    }
    connection=new IslandConnection({room,name,getState,onChange:renderRoster,onReady,onCorrection});
    $('mp-form').addEventListener('submit',event=>{
      event.preventDefault();const next=$('mp-room').value.trim().toLowerCase();
      if(!validRoom(next)){$('mp-room').setCustomValidity('房間請用 1–24 個英文字母、數字或減號。');$('mp-room').reportValidity();return;}
      $('mp-room').setCustomValidity('');const nickname=trimName($('mp-name').value);$('mp-name').value=nickname;
      try{localStorage.setItem('holiday-island-profile-v1',JSON.stringify({name:nickname}));}catch{}
      const url=new URL(location.href);url.searchParams.set('room',next);history.replaceState(null,'',url);
      connection.change(nickname,next);$('mp-panel').open=false;
    });
    $('mp-room').addEventListener('input',()=>$('mp-room').setCustomValidity(''));
    $('mp-share').addEventListener('click',async()=>{
      const url=new URL(location.href);url.searchParams.set('room',connection.room);
      noteUntil=performance.now()+7000;
      try{await navigator.clipboard.writeText(url.href);$('mp-note').textContent='房間連結已複製，可以貼給朋友。';}catch{$('mp-note').textContent='請複製網址列的房間連結分享給朋友。';}
    });
    $('mp-panel').addEventListener('toggle',renderRoster);
    global.addEventListener('pagehide',()=>connection.pause());
    connection.connect();return connection;
  }
  global.IslandMultiplayer={create,IslandConnection};
})(window);
