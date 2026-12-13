const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const corePath=require.resolve('../chill/island-core.js');
const C=require(corePath);

function inZone(zone,body){
  execFileSync(process.execPath,['-e',`const assert=require('node:assert/strict');const C=require(${JSON.stringify(corePath)});${body}`],{env:{...process.env,TZ:zone},stdio:'pipe'});
}

test('missing, partial, wrong-type, out-of-range and zero-duration schedules fall back to Friday/Monday',()=>{
  for(const value of [null,undefined,{},[],{startDay:5},'wrong',
    {...C.DEFAULT_VACATION,startDay:'5'},{...C.DEFAULT_VACATION,endDay:7},
    {...C.DEFAULT_VACATION,startTime:'24:00'},{...C.DEFAULT_VACATION,endTime:'08:60'},
    {...C.DEFAULT_VACATION,endDay:5,endTime:'18:00'}]){
    assert.equal(C.validVacation(value),false);
    assert.deepEqual(C.vacationSchedule(value),C.DEFAULT_VACATION);
  }
});

test('weekly interval includes Friday 18:00 and excludes Monday 08:00, including seconds',()=>inZone('Asia/Taipei',`
  for(const [date,active,next]of [
    ['2026-12-11T17:59:59.999',false,'2026-12-11T18:00:00'],
    ['2026-12-11T18:00:00',true,'2026-12-14T08:00:00'],
    ['2026-12-13T12:00:00',true,'2026-12-14T08:00:00'],
    ['2026-12-14T07:59:59.999',true,'2026-12-14T08:00:00'],
    ['2026-12-14T08:00:00',false,'2026-12-18T18:00:00']]){
    const status=C.vacationStatus(null,Date.parse(date));
    assert.equal(status.active,active,date);assert.equal(status.nextAt,Date.parse(next),date);
  }
`));

test('custom same-day, overnight and non-weekend schedules switch independently',()=>inZone('Asia/Taipei',`
  const day={startDay:3,startTime:'10:00',endDay:3,endTime:'14:00'};
  assert.equal(C.vacationStatus(day,Date.parse('2026-12-09T11:00')).active,true);
  assert.equal(C.vacationStatus(day,Date.parse('2026-12-09T14:00')).active,false);
  const overnight={startDay:3,startTime:'22:00',endDay:3,endTime:'06:00'};
  assert.equal(C.vacationStatus(overnight,Date.parse('2026-12-09T12:00')).active,false);
  assert.equal(C.vacationStatus(overnight,Date.parse('2026-12-10T01:00')).active,true);
  const weekday={startDay:2,startTime:'09:00',endDay:4,endTime:'17:00'};
  const now=Date.parse('2026-12-09T12:00');
  assert.equal(C.vacationStatus(weekday,now).active,true);
  assert.equal(C.vacationStatus(null,now).active,false);
`));

test('device timezone, not Taipei or the server clock, determines the same instant',()=>{
  inZone('Asia/Taipei',`assert.equal(C.vacationStatus(null,Date.parse('2026-12-11T10:00:00Z')).active,true);`);
  inZone('America/New_York',`const s=C.vacationStatus(null,Date.parse('2026-12-11T10:00:00Z'));assert.equal(s.active,false);assert.equal(s.nextAt,Date.parse('2026-12-11T23:00:00Z'));`);
  inZone('Asia/Kathmandu',`assert.equal(C.vacationStatus(null,Date.parse('2026-12-11T12:15:00Z')).active,true);`);
});

test('manual early start survives serialization and expires exactly at the scheduled end',()=>inZone('Asia/Taipei',`
  const now=Date.parse('2026-12-09T12:00');
  const override=JSON.parse(JSON.stringify(C.vacationOverride(null,true,now)));
  assert.equal(override.until,Date.parse('2026-12-14T08:00'));
  assert.equal(C.vacationStatus(null,now,override).manual,true);
  assert.equal(C.vacationStatus(null,Date.parse('2026-12-11T18:00'),override).active,true);
  const end=C.vacationStatus(null,override.until,override);
  assert.equal(end.manual,false);assert.equal(end.active,false);
`));

test('manual overtime skips this vacation until the next scheduled start; resume discards the override',()=>inZone('Asia/Taipei',`
  const now=Date.parse('2026-12-12T12:00'),override=C.vacationOverride(null,false,now);
  assert.equal(override.until,Date.parse('2026-12-18T18:00'));
  assert.equal(C.vacationStatus(null,now,override).active,false);
  assert.equal(C.vacationStatus(null,Date.parse('2026-12-14T08:00'),override).manual,true);
  assert.equal(C.vacationStatus(null,override.until,override).active,true);
  assert.equal(C.vacationStatus(null,now,null).active,true);
`));

test('corrupt, future-dated, expired and indefinitely extended overrides are ignored',()=>{
  const now=Date.parse('2026-12-09T04:00Z');
  for(const override of [null,{},true,{active:'true',createdAt:now,until:now+1000},
    {active:true,createdAt:now+1,until:now+1000},{active:true,createdAt:now-1000,until:now},
    {active:true,createdAt:now,until:now+9*C.DAY},{active:true,createdAt:now,until:Infinity}]){
    assert.equal(C.vacationStatus(null,now,override).manual,false);
  }
});

test('spring and fall DST preserve Monday 08:00 using calendar days instead of fixed week milliseconds',()=>inZone('America/New_York',`
  for(const [start,end,hours]of [
    ['2026-03-06T18:00','2026-03-09T08:00',61],
    ['2026-10-30T18:00','2026-11-02T08:00',63]]){
    const now=Date.parse(start),s=C.vacationStatus(null,now);
    assert.equal(s.active,true);assert.equal(s.nextAt,Date.parse(end));
    assert.equal((s.nextAt-now)/3600000,hours);
  }
`));

test('DST nonexistent start moves forward and repeated end fires on the first occurrence',()=>inZone('America/New_York',`
  const gap={startDay:0,startTime:'02:30',endDay:0,endTime:'05:00'};
  assert.equal(C.vacationStatus(gap,Date.parse('2026-03-08T03:00')).active,false);
  assert.equal(C.vacationStatus(gap,Date.parse('2026-03-08T03:30')).active,true);
  const fold={startDay:6,startTime:'20:00',endDay:0,endTime:'01:30'};
  assert.equal(C.vacationStatus(fold,Date.parse('2026-11-01T01:29:59-04:00')).active,true);
  assert.equal(C.vacationStatus(fold,Date.parse('2026-11-01T01:30:00-04:00')).active,false);
  assert.equal(C.vacationStatus(fold,Date.parse('2026-11-01T01:15:00-05:00')).active,false);
`));

test('returning after sleep or several weeks recomputes from current time',()=>inZone('Asia/Taipei',`
  assert.equal(C.vacationStatus(null,Date.parse('2026-12-11T17:59')).active,false);
  assert.equal(C.vacationStatus(null,Date.parse('2026-12-12T12:00')).active,true);
  assert.equal(C.vacationStatus(null,Date.parse('2027-01-04T08:00')).active,false);
`));

test('personal calculations do not change existing fixed Taipei countdowns',()=>inZone('America/New_York',`
  const now=Date.parse('2026-12-11T09:00Z');
  const before=C.target('work',now,{},'18:00','');
  C.vacationStatus({startDay:2,startTime:'09:00',endDay:4,endTime:'17:00'},now,C.vacationOverride(null,true,now));
  assert.deepEqual(C.target('work',now,{},'18:00',''),before);
  assert.equal(before.time,Date.parse('2026-12-11T10:00Z'));
`));
