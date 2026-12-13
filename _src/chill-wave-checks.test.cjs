const assert=require('node:assert/strict');
const test=require('node:test');
const WaveExit=require('../chill/island-wash.js');
const stage={width:550,camera:{x:-50,y:0,scale:1}};

test('only a future countdown crossing zero triggers the wave once',()=>{
  const wave=new WaveExit();
  assert.equal(wave.watch(8000,0),false);
  assert.equal(wave.watch(8000,7999),false);
  assert.equal(wave.watch(8000,8000),true);
  assert.equal(wave.start({x:320,y:220}),true);
  assert.equal(wave.watch(8000,9000),false);
  assert.equal(wave.start({x:200,y:200}),false);
});

test('an elapsed or invalid target on entry does not wash away the returning avatar',()=>{
  const wave=new WaveExit();
  assert.equal(wave.watch(8000,10000),false);
  assert.equal(wave.watch(8000,11000),false);
  assert.equal(wave.watch(NaN,11000),false);
  assert.equal(wave.phase,'idle');
  assert.equal(wave.watch(20000,11000),false);
  assert.equal(wave.watch(20000,20000),true);
});

test('changing a running timer to an already elapsed target does not simulate a crossing',()=>{
  const wave=new WaveExit();
  wave.watch(20000,1000);
  assert.equal(wave.watch(500,1000),false);
  assert.equal(wave.watch(500,2000),false);
});

test('the wave catches the avatar then leaves it gone across later deadlines',()=>{
  const wave=new WaveExit();wave.start({x:320,y:220});
  wave.update(3,stage);
  assert.equal(wave.caught,true);
  assert.equal(wave.phase,'sweeping');
  wave.update(3,stage);
  assert.equal(wave.phase,'gone');
  wave.update(200,stage);
  assert.equal(wave.phase,'gone');
  assert.equal(wave.watch(100000,0),false);
  assert.equal(wave.start({x:320,y:220}),false);
});

test('a real re-entry reset restores the avatar without immediately repeating an expired timer',()=>{
  const wave=new WaveExit();wave.start({x:320,y:220});wave.update(6,stage);
  wave.resetVisit();
  assert.equal(wave.phase,'idle');
  assert.equal(wave.caught,false);
  assert.equal(wave.origin,null);
  assert.equal(wave.watch(1000,9000),false);
  assert.equal(wave.watch(1000,10000),false);
});

test('reduced motion still removes the avatar and preserves the gone state',()=>{
  const wave=new WaveExit({reducedMotion:true});wave.start({x:320,y:220});
  assert.equal(wave.caught,true);
  wave.update(1.3,stage);
  assert.equal(wave.phase,'gone');
});

test('the crest renders the carried avatar and stops rendering after it is gone',()=>{
  const wave=new WaveExit();wave.start({x:320,y:220});wave.update(3,stage);
  const drawCalls=[];
  const canvas={width:550,height:350};
  const context=new Proxy({canvas},{get:(target,key)=>key in target?target[key]:(...args)=>drawCalls.push([key,...args])});
  let avatarDraws=0;
  wave.draw(context,{camera:stage.camera,drawAvatar:()=>avatarDraws++});
  assert.equal(avatarDraws,1);
  assert.ok(drawCalls.some(call=>call[0]==='fillRect'));
  assert.ok(drawCalls.some(call=>call[0]==='rotate'));
  wave.update(6,stage);wave.draw(context,{camera:stage.camera,drawAvatar:()=>avatarDraws++});
  assert.equal(avatarDraws,1);
});
