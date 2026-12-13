(function(global){
  'use strict';
  const TAIPEI=8*3600000, DAY=86400000;
  const parts=now=>new Date(now+TAIPEI);
  const pad=n=>String(n).padStart(2,'0');
  const dateKey=d=>`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`;
  function localTarget(value){
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value||''))return NaN;
    return Date.parse(value+':00+08:00');
  }
  function target(mode,now,holidays,workTime,customTime){
    const today=parts(now), midnight=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate())-TAIPEI;
    if(mode==='custom')return {time:localTarget(customTime),name:'你期待的那一天'};
    if(mode==='work'){
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(workTime||''))return {time:NaN,name:'今天下班'};
      const [h,m]=workTime.split(':').map(Number);return {time:midnight+(h*60+m)*60000,name:'今天下班'};
    }
    for(let i=0;i<370;i++){
      const d=parts(midnight+i*DAY),key=dateKey(d),holiday=holidays[key];
      if(holiday||d.getUTCDay()===0||d.getUTCDay()===6)return {time:midnight+i*DAY,name:holiday?holiday[0]:'週末假期',today:i===0};
    }
    return {time:NaN,name:'下一個假日'};
  }
  function remaining(time,now){const seconds=Math.max(0,Math.ceil((time-now)/1000));return {days:Math.floor(seconds/86400),hours:Math.floor(seconds/3600)%24,minutes:Math.floor(seconds/60)%60,seconds:seconds%60,finished:time<=now};}
  const DEFAULT_VACATION=Object.freeze({startDay:5,startTime:'18:00',endDay:1,endTime:'08:00'});
  const validTime=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  function validVacation(value){
    return !!value&&Number.isInteger(value.startDay)&&value.startDay>=0&&value.startDay<=6&&
      Number.isInteger(value.endDay)&&value.endDay>=0&&value.endDay<=6&&validTime(value.startTime)&&validTime(value.endTime)&&
      !(value.startDay===value.endDay&&value.startTime===value.endTime);
  }
  function vacationSchedule(value){
    const source=validVacation(value)?value:DEFAULT_VACATION;
    return {startDay:source.startDay,startTime:source.startTime,endDay:source.endDay,endTime:source.endTime};
  }
  // Calendar arithmetic keeps the chosen wall-clock time through DST and timezone changes.
  // Start is inclusive; end is exclusive. Native Date resolves DST gaps forward and folds to the first occurrence.
  function vacationBoundary(day,time,now,next){
    const date=new Date(now),[hour,minute]=time.split(':').map(Number);
    const delta=(day-date.getDay()+7)%7;
    date.setDate(date.getDate()+(next?delta:delta===0?0:delta-7));
    date.setHours(hour,minute,0,0);
    if(next?date.getTime()<=now:date.getTime()>now){date.setDate(date.getDate()+(next?7:-7));date.setHours(hour,minute,0,0);}
    return date.getTime();
  }
  function vacationStatus(value,now=Date.now(),override=null){
    const schedule=vacationSchedule(value);
    const previousStart=vacationBoundary(schedule.startDay,schedule.startTime,now,false);
    const previousEnd=vacationBoundary(schedule.endDay,schedule.endTime,now,false);
    const scheduledActive=previousStart>previousEnd;
    // Only locally created, unexpired overrides are accepted; corrupt data cannot disable the schedule indefinitely.
    const manual=typeof override?.active==='boolean'&&Number.isFinite(override.createdAt)&&Number.isFinite(override.until)&&
      override.createdAt<=now&&override.until>now&&override.until>override.createdAt&&override.until-override.createdAt<=8*DAY;
    const active=manual?override.active:scheduledActive;
    const nextAt=manual?override.until:vacationBoundary(active?schedule.endDay:schedule.startDay,active?schedule.endTime:schedule.startTime,now,true);
    return {active,manual,nextAt,nextActive:!active};
  }
  function vacationOverride(value,active,now=Date.now()){
    const schedule=vacationSchedule(value);
    return {active:!!active,createdAt:now,until:vacationBoundary(active?schedule.endDay:schedule.startDay,active?schedule.endTime:schedule.startTime,now,true)};
  }
  const land=[[[270,55],[375,55],[375,64],[444,64],[444,80],[483,80],[483,105],[514,105],[514,140],[537,140],[537,196],[525,196],[525,233],[499,233],[499,270],[459,270],[459,295],[402,295],[402,312],[304,312],[304,302],[239,302],[239,291],[188,291],[188,268],[154,268],[154,240],[127,240],[127,207],[115,207],[115,152],[129,152],[129,117],[161,117],[161,90],[209,90],[209,70],[270,70]]][0];
  function inside(x,y){let yes=false;for(let i=0,j=land.length-1;i<land.length;j=i++){const a=land[i],b=land[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
  global.IslandCore={TAIPEI,DAY,parts,pad,dateKey,localTarget,target,remaining,DEFAULT_VACATION,validVacation,vacationSchedule,vacationStatus,vacationOverride,land,inside};
  if(typeof module!=='undefined')module.exports=global.IslandCore;
})(typeof window!=='undefined'?window:globalThis);
