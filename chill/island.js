(function(){
  'use strict';
  const root=document.getElementById('holiday-island');
  if(!root)return;
  const $=id=>root.querySelector('#'+(root.dataset.idPrefix||'')+id), C=window.IslandCore;
  const canvas=$('island-world'),view=canvas.getContext('2d'),W=640,H=390;
  const world=document.createElement('canvas');world.width=W;world.height=H;
  const ctx=world.getContext('2d'),camera={x:0,y:0,baseX:0,baseY:0,scale:1};
  function resizeStage(){
    const bounds=canvas.getBoundingClientRect(),width=bounds.width,height=bounds.height;
    if(!width||!height)return;
    canvas.width=Math.max(1,Math.round(width/2));canvas.height=Math.max(1,Math.round(height/2));
    const cssScale=Math.min(Math.max(1,width-10)/438,Math.max(1,height-10)/334);
    camera.scale=cssScale/2;
    camera.x=camera.baseX=canvas.width/2-326*camera.scale;
    camera.y=camera.baseY=canvas.height/2-188*camera.scale;
  }
  const stageObserver=new ResizeObserver(resizeStage);stageObserver.observe(root);stageObserver.observe(canvas);resizeStage();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const waveExit=new window.IslandWaveExit({reducedMotion:reduced});
  let previewDeadline=null;
  let multiplayer=null,currentDeadline=null;
  const peerTags=new Map();
  const networkNow=()=>multiplayer?.now()??Date.now();
  let seed=719;const rand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
  const colors={sea:'#91cbbd',seaDeep:'#86c3b9',foam:'#c4e8cf',sand:'#efddb0',sandShade:'#d0c894',grass:'#a9c77b',grassLight:'#b5ce88',grassDark:'#8bb56c',trunk:'#94764e',leaf:'#6d9e63',leafLight:'#8cb679',leafDark:'#54895d'};
  const shirts=['#d28258','#7b9bcb','#e3ba57','#9d89b5','#75a796'];
  let saved={};try{saved=JSON.parse(localStorage.getItem('holiday-island-v1')||'{}')||{};}catch{}
  const hostState=window.openai?.widgetState;
  if(hostState)saved={...saved,...hostState.modelContent,...hostState.privateContent};
  let outfit=Number.isInteger(saved.outfit)?((saved.outfit%shirts.length)+shirts.length)%shirts.length:0;
  let night=false,sitting=false,waveUntil=0,emoteUntil=0,noticeUntil=0,destination=null,path=[],clickMark=null,keys=new Set(),last=0,time=0,lastDraw=0;
  const vacationKey='holiday-island-vacation-v1';
  let vacationSettings=null,vacationManual=null,vacation=null;
  const weekdays=['週日','週一','週二','週三','週四','週五','週六'];
  function loadVacation(){
    let stored=null;try{stored=JSON.parse(localStorage.getItem(vacationKey)||'null');}catch{}
    vacationSettings=C.vacationSchedule(stored?.schedule);vacationManual=C.validVacation(stored?.schedule)?stored.override:null;
    $('vacation-feedback').textContent=C.validVacation(stored?.schedule)?'':'尚未設定或資料無效，已使用預設：週五 18:00 至週一 08:00。';
  }
  loadVacation();
  let seatedBench=null,pendingAction=null,fishing=null,autoRun=null,fishCaught=0,lapsCompleted=0,fishJumpUntil=0;
  const lapWaypoints=[[320,288],[396,288],[448,277],[480,257],[512,218],[520,178],[504,126],[472,94],[424,78],[368,72],[280,72],[224,85],[184,111],[144,140],[128,180],[144,220],[168,254],[208,276],[264,288]].map(([x,y])=>({x,y}));
  const player={x:323,y:229,dir:'down',walking:false,step:0};
  const mode=$('countdown-mode'),workTime=$('work-time'),customTime=$('custom-time');
  const layoutSelect=$('countdown-layout'),layoutNames={minimal:'極簡文字列',topbar:'頂端細橫條',bottom:'底部儀表帶',sidebar:'左側資訊欄',flip:'右側翻頁鐘',ticket:'像素登機牌'};
  const effectSelect=$('countdown-effect');
  function setOceanEffect(value){
    const selected=root.dataset.fixedEffect||value;
    root.dataset.oceanEffect=selected==='wave'?'wave':'vortex';
    if(effectSelect)effectSelect.value=root.dataset.oceanEffect;
  }
  if(root.hasAttribute('data-ocean-effect'))setOceanEffect(saved.oceanEffect||root.dataset.oceanEffect);
  if(effectSelect)effectSelect.addEventListener('change',()=>{setOceanEffect(effectSelect.value);save();});
  const oceanLetters=window.OceanCountdown?.create(root,{reducedMotion:reduced});
  function setLayout(value){
    const selected=root.dataset.fixedLayout||value;
    root.dataset.layout=Object.hasOwn(layoutNames,selected)?selected:'minimal';
    layoutSelect.value=root.dataset.layout;resizeStage();
  }
  setLayout(saved.layout||'minimal');
  layoutSelect.addEventListener('change',()=>{setLayout(layoutSelect.value);save();});
  if(['personal','holiday','work','custom'].includes(saved.mode))mode.value=saved.mode;
  if(/^([01]\d|2[0-3]):[0-5]\d$/.test(saved.workTime||''))workTime.value=saved.workTime;
  if(Number.isFinite(C.localTarget(saved.customTime)))customTime.value=saved.customTime;
  else{const date=C.parts(Date.now()+C.DAY);customTime.value=C.dateKey(date)+'T18:00';}
  function save(){
    const state={outfit,layout:root.dataset.layout,oceanEffect:root.dataset.oceanEffect,mode:mode.value,workTime:workTime.value,customTime:customTime.value};
    try{localStorage.setItem('holiday-island-v1',JSON.stringify(state));}catch{}
    window.openai?.setWidgetState?.({modelContent:{layout:state.layout,oceanEffect:state.oceanEffect,mode:state.mode,workTime:state.workTime,customTime:state.customTime},privateContent:{outfit}}).catch(()=>{});
  }
  function setNight(value){
    night=value;root.classList.toggle('night',night);$('weather-toggle').setAttribute('aria-pressed',String(night));$('weather-toggle').textContent=night?'☾ 夜晚模式':'☀ 日光模式';
  }
  function saveVacation(){
    try{localStorage.setItem(vacationKey,JSON.stringify({schedule:vacationSettings,override:vacationManual}));return true;}
    catch{$('vacation-feedback').textContent='已套用本次設定；瀏覽器無法儲存，重新進入後請再次設定。';return false;}
  }
  function fillVacationForm(){
    for(const edge of ['start','end']){
      $('vacation-'+edge+'-day').value=vacationSettings[edge+'Day'];
      $('vacation-'+edge+'-time').value=vacationSettings[edge+'Time'];
    }
    $('vacation-end-time').setCustomValidity('');
  }
  function updateVacation(){
    const next=C.vacationStatus(vacationSettings,Date.now(),vacationManual);
    if(vacationManual&&!next.manual){vacationManual=null;saveVacation();}
    if(!vacation||vacation.active!==next.active)setNight(next.active);
    vacation=next;root.dataset.vacation=vacation.active?'active':'inactive';
    const date=new Date(vacation.nextAt),switchText=`預計${weekdays[date.getDay()]} ${C.pad(date.getHours())}:${C.pad(date.getMinutes())}${vacation.nextActive?'開始':'結束'}放假`;
    const nextText=`${switchText}（${date.getMonth()+1}/${date.getDate()}，裝置本地時間）`;
    const statusText=(vacation.active?'放假中':'尚未放假')+(vacation.manual?' · 手動調整':'');
    if($('vacation-status').textContent!==statusText)$('vacation-status').textContent=statusText;
    if($('vacation-next').textContent!==nextText)$('vacation-next').textContent=nextText;
    $('vacation-timezone').textContent=`依裝置本地時區：${Intl.DateTimeFormat().resolvedOptions().timeZone}。設定儲存在此瀏覽器。`;
    $('vacation-start-now').disabled=vacation.active;$('vacation-end-now').disabled=!vacation.active;
    $('vacation-resume').hidden=!vacation.manual;
    $('vacation-override-note').textContent=vacation.manual?`手動狀態持續至${nextText.slice(2)}；之後恢復每週排程。`:'手動調整會持續到下一次對應的每週切換時間。儲存時間會恢復每週排程。';
  }
  for(const edge of ['start','end'])for(const [day,label]of weekdays.entries()){
    const option=document.createElement('option');option.value=day;option.textContent=label;$('vacation-'+edge+'-day').append(option);
  }
  fillVacationForm();
  function useVacationSchedule(){previewDeadline=null;mode.value='personal';save();updateCountdown();}
  $('vacation-form').addEventListener('submit',event=>{
    event.preventDefault();
    const schedule={startDay:Number($('vacation-start-day').value),startTime:$('vacation-start-time').value,endDay:Number($('vacation-end-day').value),endTime:$('vacation-end-time').value};
    if(!C.validVacation(schedule)){$('vacation-end-time').setCustomValidity('請填入有效時間，且開始與結束不可完全相同。');$('vacation-end-time').reportValidity();return;}
    vacationSettings=C.vacationSchedule(schedule);vacationManual=null;
    if(saveVacation())$('vacation-feedback').textContent='已儲存，依每週排程切換你的小島。';
    useVacationSchedule();
  });
  $('vacation-form').addEventListener('input',()=>$('vacation-end-time').setCustomValidity(''));
  $('vacation-reset').addEventListener('click',()=>{
    vacationSettings=C.vacationSchedule(null);vacationManual=null;fillVacationForm();
    if(saveVacation())$('vacation-feedback').textContent='已恢復預設：週五 18:00 至週一 08:00。';
    useVacationSchedule();
  });
  for(const [id,active]of [['vacation-start-now',true],['vacation-end-now',false]])$(id).addEventListener('click',()=>{
    vacationManual=C.vacationOverride(vacationSettings,active,Date.now());
    if(saveVacation())$('vacation-feedback').textContent=active?'已立即開始放假。':'已結束放假。';
    useVacationSchedule();
  });
  $('vacation-resume').addEventListener('click',()=>{vacationManual=null;if(saveVacation())$('vacation-feedback').textContent='已恢復每週排程。';useVacationSchedule();});
  window.addEventListener('storage',event=>{if(event.key===vacationKey||event.key===null){loadVacation();fillVacationForm();updateCountdown();}});
  function beginWaveExit(){
    if(waveExit.phase!=='idle')return;
    if(!waveExit.start(player))return;
    stopFishing();cancelTravel();keys.clear();sitting=false;seatedBench=null;player.walking=false;waveUntil=0;emoteUntil=0;
    root.dataset.washState='sweeping';
    root.querySelector('.countdown-settings').open=false;
    for(const button of root.querySelectorAll('.action-buttons button'))button.disabled=true;
    $('wash-preview').disabled=true;$('player-status').classList.remove('visible');hideHint();
    activity('倒數結束，浪花來接你放假了');
    multiplayer?.publishNow(true);
  }
  function restoreVisit(){
    waveExit.resetVisit();previewDeadline=null;stopFishing();cancelTravel();keys.clear();sitting=false;seatedBench=null;
    Object.assign(player,{x:323,y:229,dir:'down',walking:false,step:0});
    root.dataset.washState='idle';$('wash-message').hidden=true;
    for(const button of root.querySelectorAll('.action-buttons button'))button.disabled=false;
    $('wash-preview').disabled=false;$('sit-button').setAttribute('aria-pressed','false');$('sit-button').innerHTML='<span aria-hidden="true">☕</span> 坐上長椅';
    last=0;updateCountdown();announce('歡迎回到小島，小人物回來了。');
    multiplayer?.reenter();
  }
  const waterBits=Array.from({length:115},()=>({x:Math.floor(rand()*W),y:Math.floor(rand()*H),w:3+Math.floor(rand()*9),phase:rand()*7}));
  const grassBits=Array.from({length:720},()=>({x:Math.floor(rand()*W),y:Math.floor(rand()*H),type:Math.floor(rand()*6)}));
  const stars=Array.from({length:40},()=>({x:Math.floor(rand()*W),y:Math.floor(rand()*H),phase:rand()*8}));
  function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
  function poly(g,points,c){g.fillStyle=c;g.beginPath();points.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill();}
  function oval(g,x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,Math.PI*2);g.fill();}
  function pixelOval(g,x,y,w,h,c){rect(g,x+4,y,w-8,h,c);rect(g,x,y+4,w,h-8,c);}
  function pixelLine(g,x0,y0,x1,y1,c){
    x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let error=dx+dy;
    while(true){rect(g,x0,y0,1,1,c);if(x0===x1&&y0===y1)break;const twice=2*error;if(twice>=dy){error+=dy;x0+=sx;}if(twice<=dx){error+=dx;y0+=sy;}}
  }
  function text(g,value,x,y,color,size=7,align='center'){g.fillStyle=color;g.font=`${size}px monospace`;g.textAlign=align;g.fillText(value,Math.round(x),Math.round(y));}
  function landShape(g,sx,sy,dy,c){g.save();g.translate(326,185+dy);g.scale(sx,sy);g.translate(-326,-185);poly(g,C.land,c);g.restore();}
  const base=document.createElement('canvas');base.width=W;base.height=H;const b=base.getContext('2d');b.imageSmoothingEnabled=false;
  landShape(b,1.12,1.13,10,'#9dd6be');landShape(b,1.065,1.07,8,'#b8dfbf');
  landShape(b,1.025,1.04,9,'#97b68b');landShape(b,1.03,1.035,3,colors.sandShade);landShape(b,1.03,1.035,0,colors.sand);
  landShape(b,.933,.904,-5,'#91ad69');landShape(b,.934,.892,-8,colors.grass);
  for(const p of grassBits){if(C.inside(p.x,p.y)&&p.y>80&&p.x>143&&p.x<508&&p.y<284){const edge=(!C.inside(p.x-16,p.y)||!C.inside(p.x+16,p.y)||!C.inside(p.x,p.y-16)||!C.inside(p.x,p.y+16));if(!edge){rect(b,p.x,p.y,p.type===2?3:1,1,p.type>2?'#b6ce87':'#98bb70');if(p.type===0){rect(b,p.x+1,p.y-2,1,2,'#98bb70');rect(b,p.x+3,p.y-1,1,1,'#98bb70');}}}}
  // A gently stepped footpath, with small stones instead of a rigid tile grid.
  poly(b,[[300,300],[330,300],[330,250],[344,250],[344,211],[378,211],[378,190],[431,190],[431,146],[410,146],[410,174],[360,174],[360,188],[319,188],[319,159],[293,159],[293,198],[307,198],[307,236],[300,236]],'#d7cd9c');
  poly(b,[[305,299],[325,299],[325,245],[339,245],[339,207],[373,207],[373,186],[425,186],[425,148],[414,148],[414,178],[364,178],[364,193],[315,193],[315,164],[298,164],[298,194],[312,194],[312,240],[305,240]],'#e6d8ab');
  for(let i=0;i<95;i++){const x=280+rand()*150,y=155+rand()*140;if(b.getImageData(Math.floor(x),Math.floor(y),1,1).data[0]>210)rect(b,x,y,2,1,'#d0c395');}
  // The west pond.
  pixelOval(b,177,174,64,31,'#8caa6d');pixelOval(b,179,172,62,28,'#c5d89b');pixelOval(b,183,174,53,23,'#81b7a0');pixelOval(b,188,176,46,18,'#9ac8ab');
  rect(b,190,183,16,1,'#b9dbc0');rect(b,216,179,10,1,'#b9dbc0');rect(b,219,189,7,3,'#6d9f6e');rect(b,220,188,5,2,'#90b875');rect(b,222,187,2,2,'#e5b5b6');
  // A little wooden pier reaches into the water.
  rect(b,303,297,31,49,'#8f8460');rect(b,301,296,32,45,'#b19467');
  for(let y=298;y<341;y+=6){rect(b,302,y,30,4,'#c0a376');rect(b,305,y,2,1,'#d8bd8d');}
  for(const x of [298,332]){rect(b,x,294,4,10,'#806c4b');rect(b,x,329,4,16,'#806c4b');rect(b,x,293,4,3,'#d5bd88');rect(b,x,328,4,3,'#d5bd88');}
  // Scattered seashells on the quiet beaches.
  [[172,246],[246,287],[460,263],[493,211],[394,300],[138,185],[455,97]].forEach(([x,y],i)=>{rect(b,x,y,4,2,i%2?'#f8edc9':'#e8c4a4');rect(b,x+1,y-1,2,1,'#fff3d5');});
  const objects=[],obstacles=[];
  function add(x,y,draw,block){objects.push({x,y,draw});if(block)obstacles.push({x:x+block[0],y:y+block[1],w:block[2],h:block[3]});}
  function tree(x,y,size=1){add(x,y,(g)=>{g.save();g.translate(x,y);g.scale(size,size);oval(g,2,1,19,5,'#74985d45');rect(g,-3,-17,6,17,colors.trunk);rect(g,0,-16,3,16,'#7d6d47');rect(g,-6,-27,5,13,colors.trunk);rect(g,3,-29,5,12,'#94764e');pixelOval(g,-19,-40,38,25,colors.leafDark);pixelOval(g,-24,-54,46,28,colors.leaf);pixelOval(g,-15,-65,32,23,colors.leaf);pixelOval(g,-17,-57,30,21,colors.leafLight);rect(g,-17,-49,6,4,'#a2c184');rect(g,-7,-61,12,4,'#9cbd7e');rect(g,11,-46,8,7,'#79a96a');rect(g,-22,-38,8,6,'#61955e');rect(g,0,-32,12,6,'#80a96b');rect(g,10,-25,6,4,'#467b55');g.restore();},[-6,-10,12,13]);}
  function pine(x,y,size=1){add(x,y,g=>{g.save();g.translate(x,y);g.scale(size,size);oval(g,1,0,13,4,'#74985d44');rect(g,-2,-16,5,17,'#94744a');poly(g,[[-18,-13],[-12,-22],[-15,-22],[-9,-31],[-12,-31],[-6,-41],[-8,-41],[0,-57],[8,-41],[6,-41],[12,-31],[9,-31],[15,-22],[12,-22],[18,-13]],'#548d64');poly(g,[[-18,-13],[-12,-22],[-15,-22],[-9,-31],[-12,-31],[-6,-41],[-8,-41],[0,-57],[0,-14]],'#75a46e');rect(g,-6,-31,3,6,'#8bb379');g.restore();},[-5,-7,10,10]);}
  function bush(x,y){add(x,y,g=>{oval(g,x,y,11,3,'#83a566');pixelOval(g,x-12,y-12,24,12,'#6d9d60');pixelOval(g,x-8,y-16,15,12,'#86ad6a');rect(g,x-6,y-12,3,2,'#adc784');rect(g,x+4,y-8,3,3,'#e7ad8c');});}
  function flower(x,y,c='#f1d68c'){rect(b,x,y,1,4,'#679d62');rect(b,x-2,y-2,5,2,c);rect(b,x-1,y-3,3,4,c);rect(b,x,y-1,1,1,'#c69b57');}
  [[162,154],[166,159],[173,149],[262,115],[267,109],[270,117],[364,259],[369,263],[375,258],[460,205],[467,201],[471,208],[254,247],[248,252],[405,92],[410,88],[414,95],[202,228],[208,233]].forEach(([x,y],i)=>flower(x,y,i%3?'#f1dda1':'#ead6d8'));
  tree(176,140,.85);tree(206,107,.8);tree(274,101,.92);tree(329,92,.77);tree(371,104,.85);pine(485,146,.85);pine(497,179,.72);tree(152,205,.75);pine(177,238,.78);tree(222,268,.78);tree(438,258,.8);tree(469,230,.72);
  bush(244,100);bush(351,99);bush(486,190);bush(190,251);bush(394,266);
  // The island café: terracotta roof, striped awning and a tiny menu board.
  add(423,159,g=>{oval(g,426,161,39,8,'#7b9b6144');rect(g,391,111,66,46,'#f3e4bd');rect(g,391,149,66,9,'#dbcca2');rect(g,447,112,10,44,'#dac79e');rect(g,400,126,18,24,'#8e7855');rect(g,402,128,14,22,'#617b69');rect(g,404,130,9,13,'#aac6a5');rect(g,412,143,2,2,'#dace98');rect(g,427,126,18,14,'#927e57');rect(g,429,128,14,10,'#92b7a1');rect(g,435,128,2,10,'#e0cea0');rect(g,429,132,14,2,'#e0cea0');
    poly(g,[[385,114],[390,106],[394,106],[394,99],[400,99],[400,92],[447,92],[447,99],[454,99],[454,106],[462,106],[466,114]],'#ae7958');poly(g,[[385,111],[390,103],[394,103],[394,96],[400,96],[400,89],[447,89],[447,96],[454,96],[454,103],[462,103],[466,111]],'#cc8d64');rect(g,400,90,46,3,'#dfaa79');for(let j=0;j<3;j++){rect(g,398-j*5,97+j*5,52+j*10,1,'#b77c57');}rect(g,445,81,7,15,'#baa484');rect(g,443,80,11,3,'#d5bea0');
    rect(g,398,113,52,10,'#f5eacb');for(let x=398;x<450;x+=12)rect(g,x,113,6,10,'#779775');rect(g,398,121,52,3,'#d8d4af');rect(g,427,146,20,5,'#a59368');rect(g,430,142,3,4,'#779a64');rect(g,437,141,5,5,'#7da669');text(g,'SLOW COFFEE',423,108,'#fff1cf',5);
    rect(g,457,145,13,19,'#8b7c55');rect(g,459,147,9,11,'#405f4b');text(g,'TAKE',463,152,'#e1dfb7',3);text(g,'IT EASY',463,157,'#e1dfb7',3);rect(g,456,164,3,3,'#8b7c55');rect(g,468,164,3,3,'#8b7c55');
  },[-34,-46,71,45]);
  // The public clock board and a simple sign to the sea.
  add(307,147,g=>{rect(g,288,131,3,17,'#a48a5f');rect(g,323,131,3,17,'#a48a5f');rect(g,283,108,48,28,'#9d8357');rect(g,285,110,44,23,'#eee7c0');rect(g,285,110,44,2,'#f7f0d0');text(g,'DAY OFF',307,119,'#71815b',6);text(g,'SOON :)',307,128,'#8f9b70',6);},[-24,-12,48,12]);
  add(282,260,g=>{rect(g,280,247,3,16,'#8e7e52');poly(g,[[271,244],[290,244],[294,248],[290,252],[271,252]],'#bd9f68');text(g,'SEA',281,250,'#faf0cb',5);},[-3,-4,6,7]);
  const benches=[{x:272,y:195},{x:379,y:237}];
  for(const seat of benches)add(seat.x,seat.y,g=>{const{x,y}=seat;oval(g,x,y+3,18,4,'#83a36555');rect(g,x-15,y-11,30,4,'#b29261');rect(g,x-15,y-6,30,4,'#c5a570');rect(g,x-17,y-1,34,5,'#c8aa77');rect(g,x-15,y+4,3,5,'#847b53');rect(g,x+12,y+4,3,5,'#847b53');rect(g,x-17,y-6,3,8,'#7f805b');rect(g,x+14,y-6,3,8,'#7f805b');},[-19,-13,38,14]);
  // A picnic cloth and a tiny book on the grass.
  add(352,269,g=>{rect(g,338,255,30,17,'#e4d9bb');for(let row=0;row<4;row++)for(let col=0;col<7;col++)if((row+col)%2===0)rect(g,338+col*4,255+row*4,4,4,'#d5ac8e');rect(g,345,259,9,7,'#819475');rect(g,346,259,1,7,'#5d7862');rect(g,358,259,4,5,'#f6e8be');rect(g,362,260,2,3,'#ecddb3');});
  function rock(x,y){add(x,y,g=>{pixelOval(g,x-7,y-6,14,7,'#a3aa8b');rect(g,x-5,y-7,8,3,'#bec1a0');rect(g,x+3,y-3,3,3,'#8f9f82');},[-7,-5,14,7]);}rock(144,168);rock(252,279);rock(497,225);rock(367,291);
  // Palm by the beach.
  add(463,278,g=>{oval(g,462,280,17,4,'#b9b58066');poly(g,[[459,278],[464,278],[467,247],[472,231],[467,229],[462,245]],'#a28b5c');rect(g,464,256,3,3,'#c0a46b');poly(g,[[470,231],[456,226],[441,232],[447,224],[461,220],[471,226]],'#74a16d');poly(g,[[469,229],[476,216],[488,217],[498,225],[485,221],[477,225]],'#6f9c65');poly(g,[[468,228],[461,214],[451,210],[454,205],[467,213],[474,226]],'#88af76');poly(g,[[470,229],[478,228],[490,237],[490,243],[480,235]],'#568a61');rect(g,468,228,4,4,'#c1a56b');rect(g,472,230,3,3,'#ad955d');},[-5,-5,10,9]);
  const isWalkable=(x,y)=>{
    const dock=x>306&&x<329&&y>290&&y<338;
    if(!dock&&(!C.inside(x,y)||!C.inside(x-5,y)||!C.inside(x+5,y)||!C.inside(x,y-3)||!C.inside(x,y+3)))return false;
    if(x>180&&x<240&&y>169&&y<200)return false;
    return !obstacles.some(o=>x>o.x-3&&x<o.x+o.w+3&&y>o.y-2&&y<o.y+o.h+3);
  };
  function announce(value,duration=2700){$('player-status').textContent=value;$('player-status').classList.add('visible');noticeUntil=performance.now()+duration;}
  function activity(value){if($('activity-label').textContent!==value)$('activity-label').textContent=value;}
  function hideHint(){$('move-hint').classList.add('hidden');}
  function refreshStats(){
    $('play-stats').hidden=!fishCaught&&!lapsCompleted;
    $('play-stats').textContent=`釣到 ${fishCaught} 條魚 · 跑完 ${lapsCompleted} 圈`;
  }
  function stopFishing(){fishing=null;$('fish-button').innerHTML='<span aria-hidden="true">🎣</span> 海邊釣魚';$('fish-button').setAttribute('aria-pressed','false');}
  function stopRunning(){autoRun=null;$('run-button').innerHTML='<span aria-hidden="true">👟</span> 繞島跑圈';$('run-button').setAttribute('aria-pressed','false');}
  function cancelTravel(){destination=null;path=[];pendingAction=null;stopRunning();}
  function stand(){
    if(waveExit.phase!=='idle')return;
    if(!sitting)return;
    if(seatedBench){player.x=seatedBench.x;player.y=seatedBench.y+12;}
    seatedBench=null;sitting=false;
    $('sit-button').innerHTML='<span aria-hidden="true">☕</span> 坐上長椅';$('sit-button').setAttribute('aria-pressed','false');
  }
  function sit(seat=null){
    if(waveExit.phase!=='idle')return;
    if(sitting){stand();announce('休息夠了，再去散散步。');activity('正在享受無所事事');return;}
    stopFishing();cancelTravel();keys.clear();sitting=true;player.walking=false;player.dir='down';
    seatedBench=seat||benches.find(s=>Math.hypot(s.x-player.x,s.y-player.y)<32)||null;
    if(seatedBench){player.x=seatedBench.x;player.y=seatedBench.y+1;announce('這張長椅，今天留給你。');}
    else announce(player.y>298?'坐在碼頭上，陪海浪發呆。':'就坐這裡吧，草地很舒服。');
    $('sit-button').innerHTML='<span aria-hidden="true">☕</span> 起來走走';$('sit-button').setAttribute('aria-pressed','true');activity(seatedBench?'坐在長椅上，看時間慢慢走':'坐著發呆，時間慢慢走');hideHint();
  }
  function walkTo(x,y,action=null){
    if(waveExit.phase!=='idle')return false;
    const route=findPath(x,y);
    if(!route.length&&Math.hypot(x-player.x,y-player.y)>3)return false;
    path=route;destination=path.shift()||null;pendingAction=action;return true;
  }
  function goSit(seat=null){
    if(waveExit.phase!=='idle')return;
    if(sitting){stand();cancelTravel();announce('休息夠了，再去散散步。');return;}
    stopFishing();cancelTravel();keys.clear();
    seat=seat||benches.slice().sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
    if(walkTo(seat.x,seat.y+12,{type:'sit',seat}))announce('走到長椅前，找個舒服的位置。');
    else announce('這邊暫時過不去，換張長椅試試。');
    hideHint();
  }
  const isDock=(x,y)=>x>=298&&x<=336&&y>=294&&y<=347;
  function seaTarget(){
    const facing={down:Math.PI/2,up:-Math.PI/2,left:Math.PI,right:0}[player.dir];
    const choices=[];
    for(let i=0;i<16;i++){
      const angle=facing+i*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
      const x=player.x+dx*29,y=player.y+dy*29;
      if(x<8||x>W-8||y<8||y>H-8||C.inside(x,y)||isDock(x,y))continue;
      const end={x:player.x+dx*43,y:player.y+dy*43};
      if(end.x<5||end.x>W-5||end.y<5||end.y>H-5||C.inside(end.x,end.y)||isDock(end.x,end.y))continue;
      if([[12,0],[-12,0],[0,12],[0,-12]].some(([ox,oy])=>C.inside(end.x+ox,end.y+oy)||isDock(end.x+ox,end.y+oy)))continue;
      choices.push({...end,dx,dy});
    }
    return choices[0]||null;
  }
  function startFishing(){
    if(waveExit.phase!=='idle')return;
    const water=seaTarget();if(!water){announce('再靠近海岸一點，就能拋竿了。');return;}
    stand();cancelTravel();keys.clear();player.walking=false;
    player.dir=Math.abs(water.dx)>Math.abs(water.dy)?(water.dx>0?'right':'left'):(water.dy>0?'down':'up');
    fishing={...water,wait:7+rand()*5,elapsed:0};
    $('fish-button').innerHTML='<span aria-hidden="true">🎣</span> 收起釣竿';$('fish-button').setAttribute('aria-pressed','true');
    announce('拋竿了！陪浮標一起發呆，魚會慢慢上鉤。',3800);hideHint();
  }
  function goFish(){
    if(waveExit.phase!=='idle')return;
    if(fishing||pendingAction?.type==='fish'){stopFishing();cancelTravel();announce('收起釣竿，去別的地方走走。');return;}
    stand();stopFishing();cancelTravel();keys.clear();
    if(seaTarget()){startFishing();return;}
    if(walkTo(317,332,{type:'fish'})){announce('先到海邊的碼頭，再慢慢釣魚。');$('fish-button').innerHTML='<span aria-hidden="true">🎣</span> 取消釣魚';$('fish-button').setAttribute('aria-pressed','true');}
    else announce('碼頭暫時過不去，試著靠近其他海岸。');
    hideHint();
  }
  function runNextLeg(){
    if(!autoRun)return;
    const point=lapWaypoints[autoRun.index];
    if(!walkTo(point.x,point.y)){cancelTravel();announce('前面有點難走，先休息一下。');}
  }
  function toggleRunning(){
    if(waveExit.phase!=='idle')return;
    if(autoRun){cancelTravel();announce('跑累了就慢慢走，隨時可以繼續。');return;}
    stand();stopFishing();cancelTravel();keys.clear();
    let nearest=0;lapWaypoints.forEach((p,i)=>{if(Math.hypot(p.x-player.x,p.y-player.y)<Math.hypot(lapWaypoints[nearest].x-player.x,lapWaypoints[nearest].y-player.y))nearest=i;});
    autoRun={index:nearest,start:nearest,armed:false,laps:0};runNextLeg();
    if(autoRun){$('run-button').innerHTML='<span aria-hidden="true">👟</span> 停止跑圈';$('run-button').setAttribute('aria-pressed','true');announce('沿著海岸繞島慢跑，按方向鍵就能停下。',3500);hideHint();}
  }
  function arrived(){
    if(pendingAction){const action=pendingAction;pendingAction=null;if(action.type==='sit')sit(action.seat);else startFishing();return;}
    if(!autoRun)return;
    if(autoRun.armed&&autoRun.index===autoRun.start){autoRun.laps++;lapsCompleted++;refreshStats();announce(`繞島第 ${autoRun.laps} 圈完成！海風陪你繼續跑。`);}
    autoRun.armed=true;autoRun.index=(autoRun.index+1)%lapWaypoints.length;runNextLeg();
  }
  $('sit-button').setAttribute('aria-pressed','false');$('sit-button').addEventListener('click',()=>goSit());
  $('fish-button').addEventListener('click',goFish);$('run-button').addEventListener('click',toggleRunning);
  $('wave-button').addEventListener('click',()=>{if(waveExit.phase!=='idle')return;waveUntil=performance.now()+2400;emoteUntil=performance.now()+2400;announce('嗨，路過的海風！');});
  $('outfit-button').addEventListener('click',()=>{if(waveExit.phase!=='idle')return;outfit=(outfit+1)%shirts.length;$('avatar-dot').style.setProperty('--shirt',shirts[outfit]);save();announce('換個顏色，換個心情。');});
  $('avatar-dot').style.setProperty('--shirt',shirts[outfit]);
  $('weather-toggle').addEventListener('click',()=>{setNight(!night);announce(night?'月亮上班了，你可以休息了。':'陽光回來了，海風還在。');});
  // A* on a tiny 8px grid keeps click-to-walk routes clear of trees and the pond.
  function findPath(tx,ty){
    const grid=8,cols=80,rows=49;
    const start={x:Math.round(player.x/grid),y:Math.round(player.y/grid)};
    let end={x:Math.round(tx/grid),y:Math.round(ty/grid)};
    if(!isWalkable(end.x*grid,end.y*grid)){
      const candidates=[];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const x=end.x+dx,y=end.y+dy;if(isWalkable(x*grid,y*grid))candidates.push({x,y,distance:Math.hypot(x*grid-tx,y*grid-ty)});
      }
      candidates.sort((a,b)=>a.distance-b.distance);if(!candidates.length)return [];end=candidates[0];
    }
    const key=(x,y)=>y*cols+x,sk=key(start.x,start.y),ek=key(end.x,end.y);
    const open=[{...start,g:0,f:0,id:sk}],cost=new Map([[sk,0]]),from=new Map(),closed=new Set();
    let final=null;
    for(let guard=0;open.length&&guard<cols*rows;guard++){
      open.sort((a,b)=>b.f-a.f);const n=open.pop();if(closed.has(n.id))continue;closed.add(n.id);
      if(n.id===ek){final=n;break;}
      for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
        const x=n.x+dx,y=n.y+dy,id=key(x,y);if(x<0||x>=cols||y<0||y>=rows||closed.has(id)||!isWalkable(x*grid,y*grid))continue;
        if(dx&&dy&&(!isWalkable(n.x*grid+dx*grid,n.y*grid)||!isWalkable(n.x*grid,n.y*grid+dy*grid)))continue;
        let clear=true;for(let sample=1;sample<=grid;sample++)if(!isWalkable(n.x*grid+dx*sample,n.y*grid+dy*sample)){clear=false;break;}if(!clear)continue;
        const g=n.g+(dx&&dy?1.414:1);if(g>=(cost.get(id)??Infinity))continue;
        cost.set(id,g);from.set(id,n.id);open.push({x,y,id,g,f:g+Math.hypot(x-end.x,y-end.y)});
      }
    }
    if(!final)return [];
    const result=[];let cursor=ek;while(cursor!==sk){result.push({x:(cursor%cols)*grid,y:Math.floor(cursor/cols)*grid});cursor=from.get(cursor);if(cursor===undefined)return [];}
    result.reverse();if(isWalkable(tx,ty))result.push({x:tx,y:ty});return result;
  }
  canvas.addEventListener('pointerdown',event=>{
    if(waveExit.phase!=='idle')return;
    if(event.button!==0)return;event.preventDefault();canvas.focus({preventScroll:true});
    root.querySelector('.countdown-settings').open=false;
    const bounds=canvas.getBoundingClientRect();
    const x=((event.clientX-bounds.left)*canvas.width/bounds.width-camera.x)/camera.scale;
    const y=((event.clientY-bounds.top)*canvas.height/bounds.height-camera.y)/camera.scale;
    const seat=benches.find(s=>Math.abs(s.x-x)<22&&y>s.y-21&&y<s.y+12);
    if(seat){if(sitting)stand();goSit(seat);return;}
    if(!C.inside(x,y)&&!isDock(x,y)&&seaTarget()){goFish();return;}
    if(!isWalkable(x,y)){announce(C.inside(x,y)?'換一個空一點的地方走走吧。':'海很漂亮，留在岸上看就好。');return;}
    stand();stopFishing();cancelTravel();keys.clear();
    if(!walkTo(x,y)){announce('那裡有點難走，換個位置試試。');return;}
    clickMark={x,y,until:performance.now()+900};hideHint();
  });
  const movementKeys=['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'];
  root.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.target.closest('input,select,textarea,summary,a,[contenteditable="true"]'))return;
    const key=event.key.toLowerCase();
    if(waveExit.phase!=='idle'){if(movementKeys.includes(key)||['f','r'].includes(key)||event.code==='Space')event.preventDefault();return;}
    if(event.target.closest('button')&&!movementKeys.includes(key)&&!['f','r','escape'].includes(key))return;
    if(movementKeys.includes(key)){event.preventDefault();canvas.focus({preventScroll:true});stand();stopFishing();cancelTravel();keys.add(key);hideHint();}
    if(event.code==='Space'&&!event.repeat){event.preventDefault();sit();}
    if(key==='f'&&!event.repeat){event.preventDefault();goFish();}
    if(key==='r'&&!event.repeat){event.preventDefault();toggleRunning();}
    if(key==='escape'){stand();stopFishing();cancelTravel();announce('先停下來，休息一下。');}
  });
  window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());
  document.addEventListener('visibilitychange',()=>{keys.clear();last=0;if(!document.hidden)updateCountdown();});
  window.addEventListener('focus',()=>updateCountdown());
  window.addEventListener('pageshow',event=>{if(event.persisted)restoreVisit();});
  function move(dx,dy){
    let moved=false;
    if(isWalkable(player.x+dx,player.y)){player.x+=dx;moved=true;}
    if(isWalkable(player.x,player.y+dy)){player.y+=dy;moved=true;}
    return moved;
  }
  function update(dt,now){
    if(waveExit.phase!=='idle'){
      const previousPhase=waveExit.phase;
      waveExit.update(dt,{width:canvas.width,camera:{x:camera.baseX,y:camera.baseY,scale:camera.scale}});
      root.dataset.washState=waveExit.phase==='gone'?'gone':waveExit.caught?'carried':'sweeping';
      if(waveExit.phase==='gone'){
        root.dataset.washState='gone';$('wash-message').hidden=false;activity('被浪花帶去放假了');
      }else activity(waveExit.caught?'被浪花帶去放假中':'倒數結束，浪花來接你放假了');
      if(now>noticeUntil)$('player-status').classList.remove('visible');
      if(previousPhase!==waveExit.phase)multiplayer?.publishNow(true);
      return;
    }
    let dx=0,dy=0;player.walking=false;
    if(fishing){
      fishing.elapsed+=dt;
      if(fishing.elapsed>=fishing.wait){
        fishCaught++;refreshStats();fishJumpUntil=now+1700;
        const names=['銀色小魚','小沙丁魚','圓滾滾的河豚','藍色小魚'];
        announce(`釣到${names[Math.floor(rand()*names.length)]}！目前共 ${fishCaught} 條。`,3500);
        fishing.elapsed=0;fishing.wait=8+rand()*6;
      }
    }
    if(!sitting&&!fishing){
      dx=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0);
      dy=(keys.has('arrowdown')||keys.has('s')?1:0)-(keys.has('arrowup')||keys.has('w')?1:0);
      let remaining=Infinity;
      if(!dx&&!dy&&destination){dx=destination.x-player.x;dy=destination.y-player.y;remaining=Math.hypot(dx,dy);if(remaining<.7){player.x=destination.x;player.y=destination.y;destination=path.shift()||null;dx=0;dy=0;if(!destination)arrived();}}
      const magnitude=Math.hypot(dx,dy);
      if(magnitude){dx/=magnitude;dy/=magnitude;const speed=Math.min((autoRun?84:52)*dt,remaining);player.walking=move(dx*speed,dy*speed);player.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');if(player.walking)player.step+=dt*(autoRun?11:8);}
      if(!destination&&pendingAction)arrived();
    }
    activity(fishing?`海邊釣魚中 · 已釣 ${fishCaught} 條`:sitting?(seatedBench?'坐在長椅上，看時間慢慢走':'坐著發呆，時間慢慢走'):autoRun?`繞島慢跑 · 第 ${autoRun.laps+1} 圈`:pendingAction?.type==='fish'?'正在走向海邊碼頭':pendingAction?.type==='sit'?'正在找長椅坐下':player.walking?'漫無目的地散散步':'正在享受無所事事');
    if(now>noticeUntil)$('player-status').classList.remove('visible');
  }
  function character(g,now,showName=true,remote=null){
    const actor=remote||{...player,sitting,outfit,fish:fishing,waving:now<waveUntil,fishJumpUntil};
    const x=Math.round(actor.x),y=Math.round(actor.y),bob=actor.walking?Math.floor(Math.sin(actor.step*3)*1):0;
    oval(g,x,y+2,7,actor.sitting?2:3,'#50745446');
    const bodyY=y-(actor.sitting?14:19)+bob,shirt=shirts[actor.outfit],skin='#efd0a3',hair='#5f503c',pants='#60716c';
    rect(g,x-4,bodyY,8,8,skin);rect(g,x-4,bodyY-1,8,3,hair);rect(g,x-5,bodyY+1,2,4,hair);rect(g,x+3,bodyY+1,2,4,hair);
    if(actor.dir==='up'){rect(g,x-4,bodyY,8,6,hair);rect(g,x-2,bodyY+5,4,2,'#796043');}
    else{const shift=actor.dir==='left'?-1:actor.dir==='right'?1:0;rect(g,x-2+shift,bodyY+4,1,1,'#4d4c3d');rect(g,x+1+shift,bodyY+4,1,1,'#4d4c3d');rect(g,x-3,bodyY+6,2,1,'#deaa88');rect(g,x+2,bodyY+6,2,1,'#deaa88');}
    rect(g,x-4,bodyY+8,8,actor.sitting?5:6,shirt);rect(g,x-1,bodyY+8,2,1,'#f0d6ac');
    const step=actor.walking?(Math.sin(actor.step*3)>0?1:-1):0;
    rect(g,x-6,bodyY+9,2,4,shirt);rect(g,x-6,bodyY+13,2,2,skin);
    if(actor.waving){const bounce=reduced?0:Math.floor(Math.sin(now/100)*1);rect(g,x+4,bodyY+6+bounce,2,5,shirt);rect(g,x+4,bodyY+3+bounce,2,3,skin);rect(g,x+6,bodyY+2+bounce,1,2,skin);}
    else{rect(g,x+4,bodyY+9,2,4,shirt);rect(g,x+4,bodyY+13,2,2,skin);}
    if(actor.sitting){rect(g,x-5,bodyY+13,4,3,pants);rect(g,x+1,bodyY+13,4,3,pants);rect(g,x-6,bodyY+15,4,2,'#f3e8cb');rect(g,x+2,bodyY+15,4,2,'#f3e8cb');}
    else{rect(g,x-3,bodyY+14,3,4+step,pants);rect(g,x+1,bodyY+14,3,4-step,pants);rect(g,x-4,bodyY+18+step,4,2,'#f7edcc');rect(g,x+1,bodyY+18-step,4,2,'#f7edcc');}
    if(actor.fish){
      const distance=Math.max(1,Math.hypot(actor.fish.x-actor.x,actor.fish.y-actor.y));
      const castX=(actor.fish.x-actor.x)/distance,castY=(actor.fish.y-actor.y)/distance;
      const handX=x+(castX<0?-5:5),handY=y-8;
      const tipX=x+castX*22,tipY=y-25+castY*10;
      const bobY=actor.fish.y+(reduced?0:Math.sin(time*2)*1.5);
      pixelLine(g,handX,handY,tipX,tipY,'#8c7152');pixelLine(g,handX+1,handY,tipX+1,tipY,'#d0b477');
      pixelLine(g,tipX,tipY,actor.fish.x,bobY,'#eef1d1');rect(g,actor.fish.x-1,bobY-2,3,3,'#dd956d');rect(g,actor.fish.x-1,bobY+1,3,2,'#fff1c7');
      const ripple=reduced?7:5+Math.floor((time*3)%5);
      rect(g,actor.fish.x-ripple,bobY+3,4,1,'#d4eacb');rect(g,actor.fish.x+ripple-3,bobY+3,4,1,'#d4eacb');
      if(now<actor.fishJumpUntil){
        const progress=1-(actor.fishJumpUntil-now)/1700,fishY=bobY-3-Math.sin(progress*Math.PI)*16;
        rect(g,actor.fish.x-3,fishY+1,8,3,'#edf1c3');rect(g,actor.fish.x-1,fishY,4,5,'#edf1c3');poly(g,[[actor.fish.x+3,fishY+2],[actor.fish.x+7,fishY-1],[actor.fish.x+7,fishY+5]],'#d2dfaa');rect(g,actor.fish.x-2,fishY+1,1,1,'#5c7d66');
      }
    }
    if(remote?actor.waving:now<emoteUntil){pixelOval(g,x-8,bodyY-17,18,13,'#fffae5');rect(g,x-2,bodyY-5,3,3,'#fffae5');text(g,'hi!',x+1,bodyY-8,'#698468',6);}
    else if(actor.sitting&&!reduced){text(g,'z',x+10,bodyY-5-Math.floor((now/500)%3)*3,'#f8f3db',7);}
    if(showName)text(g,'你',x,y+14,'#4f7256',6);
  }
  function draw(now){
    const peers=(multiplayer?.peers(now)||[]).filter(peer=>peer.wash?.phase!=='gone').map(peer=>{
      if(peer.wash?.caught){const q=peer.wash.drift||0;return{...peer,x:peer.x+(W+45-peer.x)*q,y:peer.y+Math.sin(q*Math.PI*3)*8,carried:true,turn:q*Math.PI*3.5};}
      return peer;
    });
    ctx.imageSmoothingEnabled=false;rect(ctx,0,0,W,H,colors.sea);
    for(const p of waterBits){const shift=reduced?0:Math.floor(Math.sin(time*.4+p.phase)*4);rect(ctx,p.x+shift,p.y,p.w,1,p.phase>3?colors.seaDeep:'#a8d8c3');if(p.phase>5)rect(ctx,p.x+shift+2,p.y+3,3,1,'#b9e0cc');}
    ctx.drawImage(base,0,0);
    if(autoRun){
      for(const p of lapWaypoints){rect(ctx,p.x-1,p.y,3,1,'#f1e8b3');rect(ctx,p.x,p.y-1,1,3,'#f1e8b3');}
    }
    // Small shore waves move without redrawing the terrain textures.
    for(const[x,y,w]of[[161,270,22],[245,315,23],[382,325,28],[520,206,17],[105,184,13],[459,290,18]]){const shift=reduced?0:Math.round(Math.sin(time*.9+x)*2);rect(ctx,x,y+shift,w,1,'#d5e8c5');rect(ctx,x+4,y+3+shift,w-9,1,'#b8dec1');}
    if(clickMark&&now<clickMark.until){const age=(clickMark.until-now)/900;ctx.globalAlpha=age;const r=5+(1-age)*7;rect(ctx,clickMark.x-r,clickMark.y,3,1,'#fffae6');rect(ctx,clickMark.x+r,clickMark.y,3,1,'#fffae6');rect(ctx,clickMark.x,clickMark.y-r,1,3,'#fffae6');rect(ctx,clickMark.x,clickMark.y+r,1,3,'#fffae6');ctx.globalAlpha=1;}
    const showPerson=waveExit.phase==='idle'||(waveExit.phase==='sweeping'&&!waveExit.caught);
    const visitors=peers.map(peer=>({y:peer.y,draw:g=>{
      g.save();
      if(peer.carried){oval(g,peer.x,peer.y+1,14,5,'#d1f4df');g.translate(peer.x,peer.y-9);g.rotate(peer.turn);g.translate(-peer.x,-peer.y+9);}
      character(g,now,false,peer);g.restore();
    }}));
    const scene=objects.concat(visitors,showPerson?[{y:player.y,draw:g=>character(g,now)}]:[]).sort((a,b)=>a.y-b.y);scene.forEach(o=>o.draw(ctx));
    // A friendly duck paddles in the pond; a gull glides over open water.
    const duckX=204+(reduced?0:Math.round(Math.sin(time*.22)*8));rect(ctx,duckX,184,7,3,'#f3e7c2');rect(ctx,duckX+5,181,3,4,'#f7edcd');rect(ctx,duckX+8,183,2,1,'#c39255');rect(ctx,duckX+7,182,1,1,'#69816b');
    if(!reduced){const gullX=(time*5+45)%690-25,gullY=81+Math.sin(time*.2)*7;rect(ctx,gullX,gullY,3,1,'#eff5da');rect(ctx,gullX-3,gullY-1,3,1,'#eff5da');rect(ctx,gullX+3,gullY-1,3,1,'#eff5da');}
    // Smoke drifts from the café chimney.
    for(let i=0;i<3;i++){const phase=reduced?i*7:(time*5+i*9)%27;ctx.globalAlpha=(1-phase/30)*.5;rect(ctx,445+Math.sin(phase*.2)*3,78-phase,3+Math.floor(phase/10),3,'#f2edd8');}ctx.globalAlpha=1;
    if(night){rect(ctx,0,0,W,H,'#243f6666');for(const star of stars){if(!C.inside(star.x,star.y)){ctx.globalAlpha=reduced?.7:.4+Math.sin(time+star.phase)*.3;rect(ctx,star.x,star.y,1,1,'#f8edc9');}}ctx.globalAlpha=1;rect(ctx,429,128,14,10,'#f2cd87');rect(ctx,435,128,2,10,'#ac9768');rect(ctx,429,132,14,2,'#ac9768');ctx.globalAlpha=.1;oval(ctx,436,140,25,17,'#ffe2a0');ctx.globalAlpha=1;
      if(!reduced)for(let i=0;i<7;i++){rect(ctx,260+Math.sin(time*.5+i)*60,210+Math.cos(time*.35+i*3)*55,1,1,'#f4e6a3');}}
    // Keep square pixels and the entire island visible; extend the ocean to every edge.
    view.imageSmoothingEnabled=false;rect(view,0,0,canvas.width,canvas.height,colors.sea);
    for(const p of waterBits){
      const x=((p.x*1.7+(reduced?0:Math.sin(time*.4+p.phase)*3))%canvas.width+canvas.width)%canvas.width;
      const y=p.y*1.7%canvas.height;
      rect(view,x,y,p.w,1,p.phase>3?colors.seaDeep:'#a8d8c3');
    }
    if(night)rect(view,0,0,canvas.width,canvas.height,'#243f6666');
    camera.x=camera.baseX;camera.y=camera.baseY;
    if(fishing){
      // Make room for a cast beyond the shore without shrinking the island at rest.
      const bobX=camera.x+fishing.x*camera.scale,bobY=camera.y+fishing.y*camera.scale;
      camera.x+=Math.max(0,10-bobX)-Math.max(0,bobX-(canvas.width-10));
      camera.y+=Math.max(0,10-bobY)-Math.max(0,bobY-(canvas.height-10));
    }
    view.drawImage(world,Math.round(camera.x),Math.round(camera.y),W*camera.scale,H*camera.scale);
    waveExit.draw(view,{camera,drawAvatar:g=>character(g,now,false)});
    const seen=new Set(),bounds=canvas.getBoundingClientRect();
    for(const peer of peers){
      if(peer.carried)continue;seen.add(peer.id);let tag=peerTags.get(peer.id);
      if(!tag){tag=document.createElement('span');tag.className='peer-tag';$('mp-tags').append(tag);peerTags.set(peer.id,tag);}
      if(tag.textContent!==peer.name)tag.textContent=peer.name;
      tag.style.left=((camera.x+peer.x*camera.scale)/canvas.width*bounds.width)+'px';
      tag.style.top=((camera.y+(peer.y-25)*camera.scale)/canvas.height*bounds.height)+'px';
    }
    for(const [id,tag]of peerTags)if(!seen.has(id)){tag.remove();peerTags.delete(id);}
    oceanLetters?.draw(now);
  }
  const dateFormatter=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function updateCountdown(){
    updateVacation();
    const personal=mode.value==='personal'&&previewDeadline===null;
    const now=personal?Date.now():networkNow(),holidayData=window.HolidayTW?.HOL||{};
    const t=previewDeadline!==null?{time:previewDeadline,name:'浪花體驗倒數'}:personal?{time:vacation.nextAt,name:vacation.active?'結束放假':'開始放假'}:C.target(mode.value,now,holidayData,workTime.value,customTime.value),valid=Number.isFinite(t.time);
    // Personal vacations are local scenery changes, never shared deadlines or terminal wave exits.
    currentDeadline=valid&&!personal?{at:t.time,label:t.name}:null;
    if(waveExit.watch(personal?NaN:t.time,now))beginWaveExit();
    $('work-input').hidden=mode.value!=='work';$('custom-input').hidden=mode.value!=='custom';
    $('countdown-title').textContent=previewDeadline!==null?'浪花體驗倒數':personal?(vacation.active?'放假中 · 距離結束':'距離我的放假時間'):mode.value==='work'?'距離今天下班':mode.value==='custom'?'距離你期待的那一天':'距離下一個假日';
    const r=valid?C.remaining(t.time,now):{days:0,hours:0,minutes:0,seconds:0,finished:false};
    for(const id of ['days','hours','minutes','seconds'])$(id).textContent=valid?C.pad(r[id]):'--';
    $('target-description').textContent=personal?$('vacation-next').textContent:valid?`${t.name} · ${dateFormatter.format(new Date(t.time))}（台灣）`:'請選擇完整的目標時間（台灣時間）';
    $('countdown-message').textContent=waveExit.phase!=='idle'?'浪花來接你去放假了！':!valid?'選好時間，就可以開始期待了。':previewDeadline!==null?'歸零時，人物會被浪花沖走。':r.finished?(mode.value==='work'?'下班時間到了，今天辛苦了！':mode.value==='holiday'?'今天就是假日，好好發呆吧。':'你期待的時間到了！'):'慢慢等，也是一種生活。';
    const taipei=C.parts(networkNow());$('taipei-clock').textContent=`${C.pad(taipei.getUTCHours())}:${C.pad(taipei.getUTCMinutes())}`;
    root.querySelector('[role="timer"]').setAttribute('aria-label',valid?`剩餘 ${r.days} 天 ${r.hours} 時 ${r.minutes} 分 ${r.seconds} 秒`:'尚未設定有效的倒數時間');
  }
  [mode,workTime,customTime].forEach(el=>el.addEventListener('change',()=>{previewDeadline=null;save();updateCountdown();}));
  $('wash-preview').addEventListener('click',()=>{
    if(waveExit.phase!=='idle')return;
    previewDeadline=networkNow()+8000;root.querySelector('.countdown-settings').open=false;
    updateCountdown();announce('8 秒後，浪花會把小人物帶去放假。',3500);
  });
  window.addEventListener('openai:set_globals',event=>{
    const state=event.detail?.globals?.widgetState;if(!state)return;
    const options={...state.modelContent,...state.privateContent};
    if(['personal','holiday','work','custom'].includes(options.mode))mode.value=options.mode;
    if(options.layout)setLayout(options.layout);
    if(options.oceanEffect)setOceanEffect(options.oceanEffect);
    if(/^([01]\d|2[0-3]):[0-5]\d$/.test(options.workTime||''))workTime.value=options.workTime;
    if(Number.isFinite(C.localTarget(options.customTime)))customTime.value=options.customTime;
    if(Number.isInteger(options.outfit)){outfit=((options.outfit%shirts.length)+shirts.length)%shirts.length;$('avatar-dot').style.setProperty('--shirt',shirts[outfit]);}
    updateCountdown();
  });
  updateCountdown();setInterval(updateCountdown,1000);
  if(window.IslandMultiplayer)multiplayer=window.IslandMultiplayer.create(root,{
    getState:()=>({x:player.x,y:player.y,dir:player.dir,walking:player.walking,sitting,outfit,running:!!autoRun,fishCount:fishCaught,laps:lapsCompleted,waving:performance.now()<waveUntil,fish:fishing?{x:fishing.x,y:fishing.y,jump:performance.now()<fishJumpUntil}:null,wash:{phase:root.dataset.washState||'idle',progress:Math.round(waveExit.progress*50)/50,caught:waveExit.caught,drift:waveExit.caught?Math.min(1,Math.max(0,(waveExit.elapsed-waveExit.captureAt)/Math.max(.1,waveExit.duration-waveExit.captureAt))):0},deadline:currentDeadline}),
    onReady:({self,first})=>{if(first&&self&&waveExit.phase==='idle'&&!player.walking&&!sitting&&!fishing&&!autoRun){player.x=self.x;player.y=self.y;}updateCountdown();},
    onCorrection:position=>{if(waveExit.phase==='idle'&&!sitting){player.x=position.x;player.y=position.y;}}
  });
  function frame(now){requestAnimationFrame(frame);if(document.hidden||!root.getClientRects().length){last=0;return;}if(now-lastDraw<1000/30)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;lastDraw=now;time+=dt;update(dt,now);draw(now);}
  requestAnimationFrame(frame);announce('歡迎來到微風島。今天，慢慢來。',4000);
})();
