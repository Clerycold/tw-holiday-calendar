import test from 'node:test';
import assert from 'node:assert/strict';
import {RoomEngine,normalizeState,cleanName,roomName,allowedOrigin} from '../room.mjs';

const state=(extra={})=>({x:323,y:229,dir:'down',outfit:0,wash:{phase:'idle',progress:0,caught:false},...extra});
function setup(){let now=1000;const room=new RoomEngine('test',{now:()=>now});return{room,advance:ms=>now+=ms};}
function join(room,name='旅人',initial=state()){
  const messages=[],closed=[];
  const wire={send:raw=>messages.push(raw==='island-pong'?raw:JSON.parse(raw)),close:(...args)=>closed.push(args),save:attachment=>wire.saved=structuredClone(attachment)};
  const id=room.connect(wire);if(id)room.receive(id,JSON.stringify({t:'join',v:1,name,state:initial}));
  return{id,wire,messages,closed};
}
const send=(room,id,seq,next)=>room.receive(id,JSON.stringify({t:'state',seq,state:next}));

test('welcome contains real peers and disconnect removes one peer',()=>{
  const{room}=setup(),a=join(room,'阿海'),b=join(room,'小浪');
  assert.equal(b.messages.find(m=>m.t==='welcome').players.length,2);
  assert.equal(a.messages.at(-1).player.name,'小浪');
  room.disconnect(b.id);assert.deepEqual(a.messages.at(-1),{t:'left',id:b.id});
});
test('movement, fishing and running are sent to peers with their own deadlines',()=>{
  const{room,advance}=setup(),a=join(room),b=join(room,'釣魚旅人',state({x:317,y:332}));advance(1000);
  send(room,b.id,1,state({x:317,y:332,fish:{x:317,y:375,jump:true},fishCount:3,deadline:{at:100000,label:'今天下班'}}));
  assert.equal(a.messages.at(-1).player.fishCount,3);assert.equal(a.messages.at(-1).player.fish.y,375);
  assert.equal(a.messages.at(-1).player.deadline.label,'今天下班');
  advance(1000);send(room,b.id,2,state({x:320,y:288,running:true,laps:2}));
  assert.equal(a.messages.at(-1).player.running,true);assert.equal(a.messages.at(-1).player.laps,2);
});
test('invalid coordinates, teleporting and stale sequence numbers cannot corrupt a peer',()=>{
  const{room,advance}=setup(),a=join(room),b=join(room);advance(100);
  send(room,b.id,1,state({x:500,y:210}));assert.equal(b.messages.at(-1).t,'correct');
  assert.equal(room.sessions.get(b.id).state.x,323);
  send(room,b.id,2,state({x:0,y:0}));assert.equal(b.messages.at(-1).code,'INVALID_STATE');
  advance(1000);send(room,b.id,3,state({x:330,walking:true}));const count=a.messages.length;
  send(room,b.id,2,state({x:340}));assert.equal(a.messages.length,count);
});
test('only the expired player disappears and cannot revive on the same connection',()=>{
  const{room}=setup(),a=join(room),b=join(room);
  send(room,a.id,1,state({wash:{phase:'gone',progress:1,caught:true,drift:1}}));
  assert.equal(room.sessions.get(a.id).state.wash.phase,'gone');
  assert.equal(room.sessions.get(b.id).state.wash.phase,'idle');
  send(room,a.id,2,state());assert.equal(room.sessions.get(a.id).state.wash.phase,'gone');
  room.disconnect(a.id);const fresh=join(room);assert.equal(room.sessions.get(fresh.id).state.wash.phase,'idle');
});
test('serialized hibernation state restores positions, sequence and terminal wash state',()=>{
  const{room}=setup(),a=join(room,'月光旅人');
  send(room,a.id,5,state({wash:{phase:'gone',progress:1,caught:true,drift:1}}));
  const woke=new RoomEngine('test');const messages=[];
  woke.connect({send:raw=>messages.push(JSON.parse(raw)),close(){}},a.wire.saved);
  assert.equal(woke.sessions.get(a.id).name,'月光旅人');assert.equal(woke.sessions.get(a.id).seq,5);
  send(woke,a.id,6,state());assert.equal(woke.sessions.get(a.id).state.wash.phase,'gone');
});
test('room capacity, stale presence and automatic heartbeat timestamps are bounded',()=>{
  const{room,advance}=setup();room.capacity=2;const a=join(room),b=join(room),c=join(room);
  assert.equal(c.id,null);assert.equal(c.closed[0][0],4001);
  advance(181000);room.reap(s=>s.id===a.id?182000:0);
  assert.equal(room.sessions.has(a.id),true);assert.equal(room.sessions.has(b.id),false);
});
test('oversized and excessive packets close abusive connections',()=>{
  const{room}=setup(),a=join(room);room.receive(a.id,'x'.repeat(5000));assert.equal(a.closed[0][0],4002);
  const b=join(room);for(let i=0;i<70;i++)room.receive(b.id,'island-ping');assert.equal(b.closed[0][0],4008);
});
test('names, room slugs, origin checks and fishing water are validated',()=>{
  assert.equal(cleanName('  小浪\u202e  '),'小浪');assert.equal(Array.from(cleanName('旅'.repeat(30))).length,12);
  assert.equal(roomName('../wrong'),null);assert.equal(roomName('friends-1'),'friends-1');
  assert.equal(allowedOrigin('https://evil.example','https://game.example'),false);
  assert.equal(allowedOrigin('https://fangjiatw.com','https://worker.example','https://fangjiatw.com'),true);
  assert.equal(normalizeState(state({fish:{x:325,y:235}})).fish,null);
});
