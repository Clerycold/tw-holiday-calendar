import '../../chill/island-core.js';

export const CAPACITY=20;
export const MAX_BYTES=4096;
const core=globalThis.IslandCore;
const directions=new Set(['up','down','left','right']);
const phases=new Set(['idle','sweeping','carried','gone']);
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const bounded=(n,max)=>finite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
export const roomName=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,23}$/.test(value)?value:null;
export function cleanName(value){return Array.from(typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().replace(/\s+/g,' '):'').slice(0,12).join('')||'放空旅人';}
const dock=(x,y)=>x>=298&&x<=336&&y>=290&&y<=340;
export function normalizeState(input){
  if(!input||typeof input!=='object'||!finite(input.x)||!finite(input.y))return null;
  if(input.x<100||input.x>545||input.y<50||input.y>340||(!core.inside(input.x,input.y)&&!dock(input.x,input.y)))return null;
  const state={x:Math.round(input.x*100)/100,y:Math.round(input.y*100)/100,dir:directions.has(input.dir)?input.dir:'down',walking:input.walking===true,sitting:input.sitting===true,outfit:bounded(input.outfit,4),running:input.running===true,fishCount:bounded(input.fishCount,999999),laps:bounded(input.laps,999999),waving:input.waving===true,fish:null,wash:{phase:'idle',progress:0,caught:false,drift:0},deadline:null};
  if(input.fish&&finite(input.fish.x)&&finite(input.fish.y)&&input.fish.x>=0&&input.fish.x<=640&&input.fish.y>=0&&input.fish.y<=390&&Math.hypot(input.fish.x-state.x,input.fish.y-state.y)<=61&&!core.inside(input.fish.x,input.fish.y)&&!dock(input.fish.x,input.fish.y))state.fish={x:Math.round(input.fish.x),y:Math.round(input.fish.y),jump:input.fish.jump===true};
  if(phases.has(input.wash?.phase))state.wash={phase:input.wash.phase,progress:finite(input.wash.progress)?Math.max(0,Math.min(1,input.wash.progress)):0,caught:input.wash.caught===true,drift:finite(input.wash.drift)?Math.max(0,Math.min(1,input.wash.drift)):0};
  if(input.deadline&&finite(input.deadline.at)&&input.deadline.at>=0&&input.deadline.at<1e14)state.deadline={at:Math.floor(input.deadline.at),label:Array.from(typeof input.deadline.label==='string'?input.deadline.label:'等放假').slice(0,20).join('')};
  if(state.wash.phase!=='idle'){state.walking=false;state.sitting=false;state.running=false;state.fish=null;state.waving=false;}
  return state;
}
export function allowedOrigin(origin,requestOrigin,configured='',development=false){
  if(!origin)return false;
  if(origin===requestOrigin||configured.split(',').map(v=>v.trim()).filter(Boolean).includes(origin))return true;
  try{const url=new URL(origin);return development&&url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);}catch{return false;}
}

export class RoomEngine {
  constructor(room,{now=()=>Date.now(),capacity=CAPACITY}={}){this.room=room;this.now=now;this.capacity=capacity;this.sessions=new Map();}
  connect(wire,attachment=null){
    if(!attachment&&this.sessions.size>=this.capacity){wire.close(4001,'ROOM_FULL');return null;}
    const id=attachment?.id||crypto.randomUUID();
    const record={id,wire,joined:false,name:'放空旅人',state:null,seq:-1,lastSeen:this.now(),lastUpdate:this.now(),rateAt:this.now(),rateCount:0,...attachment};
    record.wire=wire;this.sessions.set(id,record);this.persist(record);return id;
  }
  persist(record){const{wire,...attachment}=record;wire.save?.(attachment);}
  send(record,payload){try{record.wire.send(typeof payload==='string'?payload:JSON.stringify(payload));}catch{this.disconnect(record.id);}}
  publicPlayer(record){return{id:record.id,name:record.name,...record.state};}
  broadcast(payload,except=null){for(const s of this.sessions.values())if(s.joined&&s.id!==except)this.send(s,payload);}
  receive(id,raw){
    const s=this.sessions.get(id);if(!s)return;
    const now=this.now();
    if(now-s.rateAt>=1000){s.rateAt=now;s.rateCount=0;}
    if(++s.rateCount>60){s.wire.close(4008,'RATE_LIMIT');this.disconnect(id);return;}
    if(s.rateCount>24)return;
    if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES){s.wire.close(4002,'BAD_MESSAGE');this.disconnect(id);return;}
    s.lastSeen=now;
    if(raw==='island-ping'){this.send(s,'island-pong');this.persist(s);return;}
    let packet;try{packet=JSON.parse(raw);}catch{this.send(s,{t:'error',code:'BAD_JSON'});return;}
    if(!packet||typeof packet!=='object')return;
    if(packet.t==='clock'){this.send(s,{t:'clock',serverNow:now,sentAt:packet.sentAt});this.persist(s);return;}
    if(packet.t==='join'){
      if(s.joined)return;
      if(packet.v!==1){s.wire.close(4002,'VERSION_MISMATCH');this.disconnect(id);return;}
      const state=normalizeState(packet.state);if(!state){this.send(s,{t:'error',code:'INVALID_STATE'});return;}
      if(packet.fresh&&state.wash.phase==='idle'){
        const spawns=[[323,229],[339,229],[307,229],[323,245],[339,245],[355,229]];
        const choice=spawns.find(([x,y])=>!Array.from(this.sessions.values()).some(p=>p.joined&&Math.hypot(p.state.x-x,p.state.y-y)<10));
        if(choice){state.x=choice[0];state.y=choice[1];}
      }
      s.name=cleanName(packet.name);s.state=state;s.joined=true;s.seq=0;s.lastUpdate=now;this.persist(s);
      this.send(s,{t:'welcome',v:1,id,room:this.room,serverNow:now,capacity:this.capacity,players:Array.from(this.sessions.values()).filter(p=>p.joined).map(p=>this.publicPlayer(p))});
      this.broadcast({t:'joined',player:this.publicPlayer(s)},id);return;
    }
    if(!s.joined)return;
    if(packet.t==='rename'){s.name=cleanName(packet.name);this.persist(s);this.broadcast({t:'player',player:this.publicPlayer(s)});return;}
    if(packet.t!=='state'||!Number.isSafeInteger(packet.seq)||packet.seq<=s.seq)return;
    let next=normalizeState(packet.state);if(!next){this.send(s,{t:'error',code:'INVALID_STATE'});return;}
    if(s.state.wash.phase==='gone')next={...s.state,waving:false};
    else{
      const elapsed=Math.min(2.5,Math.max(.04,(now-s.lastUpdate)/1000));
      if(Math.hypot(next.x-s.state.x,next.y-s.state.y)>110*elapsed+14){next.x=s.state.x;next.y=s.state.y;this.send(s,{t:'correct',x:next.x,y:next.y});}
      if(s.state.wash.phase!=='idle'&&next.wash.phase==='idle')next={...next,wash:s.state.wash,walking:false,sitting:false,running:false,fish:null};
    }
    s.state=next;s.seq=packet.seq;s.lastUpdate=now;this.persist(s);this.broadcast({t:'player',player:this.publicPlayer(s)},id);
  }
  disconnect(id){const s=this.sessions.get(id);if(!s)return;this.sessions.delete(id);if(s.joined)this.broadcast({t:'left',id});}
  reap(lastActivity=()=>0){for(const s of this.sessions.values()){const age=this.now()-Math.max(s.lastSeen,lastActivity(s));if(age>(s.joined?180000:15000)){s.wire.close(4000,'STALE');this.disconnect(s.id);}}}
}
