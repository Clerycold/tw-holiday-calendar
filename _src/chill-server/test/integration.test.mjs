import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {createIslandServer} from '../local-server.mjs';

const state=(extra={})=>({x:323,y:229,dir:'down',outfit:1,wash:{phase:'idle',progress:0,caught:false},...extra});
async function peer(base,room,name){
  const socket=new WebSocket(base.replace(/^http/,'ws')+'/_island/ws?room='+room,{headers:{Origin:base}}),messages=[],waiting=[];
  socket.on('error',()=>{});
  socket.on('message',raw=>{
    if(raw.toString()==='island-pong')return;const packet=JSON.parse(raw);
    const index=waiting.findIndex(w=>w.predicate(packet));
    if(index>=0){const item=waiting.splice(index,1)[0];clearTimeout(item.timer);item.resolve(packet);}else messages.push(packet);
  });
  const next=predicate=>{
    const found=messages.findIndex(predicate);if(found>=0)return Promise.resolve(messages.splice(found,1)[0]);
    return new Promise((resolve,reject)=>{const item={predicate,resolve};item.timer=setTimeout(()=>{waiting.splice(waiting.indexOf(item),1);reject(new Error('Timed out waiting for a real WebSocket packet'));},4000);waiting.push(item);});
  };
  await new Promise((resolve,reject)=>{socket.once('open',resolve);socket.once('error',reject);});
  socket.send(JSON.stringify({t:'join',v:1,name,state:state()}));
  const welcome=await next(m=>m.t==='welcome');
  return{socket,next,messages,id:welcome.id,welcome};
}

test('real WebSockets synchronize two players, isolate rooms and remove a closed peer',async t=>{
  const app=process.env.ISLAND_TEST_BASE?null:createIslandServer();
  if(app){await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));t.after(()=>app.close());}
  const base=process.env.ISLAND_TEST_BASE||'http://127.0.0.1:'+app.server.address().port;
  const room='qa-'+crypto.randomUUID().slice(0,8);
  const a=await peer(base,room,'海風'),b=await peer(base,room,'浪花'),c=await peer(base,room+'-other','另一座島');
  t.after(()=>{for(const p of[a,b,c])p.socket.terminate();});
  assert.equal(b.welcome.players.length,2);assert.equal(c.welcome.players.length,1);
  assert.equal((await a.next(m=>m.t==='joined')).player.id,b.id);
  b.socket.send(JSON.stringify({t:'state',seq:1,state:state({x:329,running:true,laps:1})}));
  const update=await a.next(m=>m.t==='player'&&m.player.id===b.id);
  assert.equal(update.player.running,true);assert.equal(update.player.laps,1);assert.equal(update.player.x,329);
  b.socket.send(JSON.stringify({t:'state',seq:2,state:state({wash:{phase:'gone',progress:1,caught:true,drift:1}})}));
  assert.equal((await a.next(m=>m.t==='player'&&m.player.wash.phase==='gone')).player.id,b.id);
  assert.equal(c.messages.some(m=>m.player?.id===b.id),false);
  b.socket.close();assert.equal((await a.next(m=>m.t==='left')).id,b.id);
  assert.equal((await fetch(base+'/_island/health')).status,200);
  if(app){
    assert.equal((await fetch(base+'/_src/chill-server/package.json')).status,404);
    assert.equal((await fetch(base+'/chill/')).status,200);
    assert.equal((await fetch(base+'/chill',{redirect:'manual'})).status,308);
  }else{a.socket.close();c.socket.close();}
});
