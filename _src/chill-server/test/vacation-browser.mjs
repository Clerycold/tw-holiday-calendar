// Optional real-browser acceptance checks: node --test test/vacation-browser.mjs
// Requires Playwright and its Chromium browser, or ISLAND_PLAYWRIGHT_PATH / ISLAND_CHROMIUM_PATH.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createIslandServer} from '../local-server.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.ISLAND_PLAYWRIGHT_PATH||'playwright');
const key='holiday-island-vacation-v1';
const schedule={startDay:5,startTime:'18:00',endDay:1,endTime:'08:00'};

test('personal vacation browser acceptance',async t=>{
  const app=process.env.ISLAND_TEST_BASE?null:createIslandServer();
  if(app)await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{if(app)await app.close();});
  const browser=await chromium.launch({headless:true,...(process.env.ISLAND_CHROMIUM_PATH?{executablePath:process.env.ISLAND_CHROMIUM_PATH}:{})});
  t.after(async()=>{await browser.close();});
  const base=process.env.ISLAND_TEST_BASE||'http://127.0.0.1:'+app.server.address().port;
  const room='vacation-qa-'+crypto.randomUUID().slice(0,8);
  const errors=[];
  async function player(zone,time,viewport={width:1280,height:800},stored){
    const context=await browser.newContext({timezoneId:zone,viewport});
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.clock.install({time:new Date(time)});
    await page.clock.pauseAt(new Date(time));
    if(stored!==undefined)await page.addInitScript(({key,stored})=>localStorage.setItem(key,stored),{key,stored});
    await page.goto(base+'/chill/?room='+room);
    for(let i=0;i<40&&await page.locator('#holiday-island').getAttribute('data-connection')!=='online';i++)await page.clock.runFor(100);
    assert.equal(await page.locator('#holiday-island').getAttribute('data-connection'),'online',JSON.stringify(errors));
    return page;
  }
  const active=page=>page.locator('#holiday-island').getAttribute('data-vacation');
  const openSettings=async page=>{if(!await page.locator('#player-settings').evaluate(el=>el.open))await page.locator('#player-settings>summary').click();};
  const tick=async(page,time)=>{await page.clock.setSystemTime(new Date(time));await page.clock.runFor(1100);};
  const a=await player('Asia/Taipei','2026-12-11T09:59:50Z');
  const b=await player('America/New_York','2026-12-11T09:59:50Z');
  // Confirm both independent browser profiles joined the same live room before testing isolation.
  for(let i=0;i<20&&!/在線 2\/20/.test(await a.locator('#mp-status').textContent());i++)await a.clock.runFor(100);
  assert.match(await a.locator('#mp-status').textContent(),/在線 2\/20/);
  assert.match(await b.locator('#mp-status').textContent(),/在線 2\/20/);
  assert.equal(await active(a),'inactive');assert.equal(await active(b),'inactive');
  assert.match(await a.locator('#vacation-next').textContent(),/週五 18:00開始放假/);
  await tick(a,'2026-12-11T10:00:00Z');await tick(b,'2026-12-11T10:00:00Z');
  assert.equal(await active(a),'active');assert.equal(await active(b),'inactive');
  assert.match(await a.locator('#holiday-island').getAttribute('class'),/night/);
  assert.equal(await a.locator('#holiday-island').getAttribute('data-wash-state'),'idle');
  assert.equal(await a.locator('#fish-button').isEnabled(),true);
  assert.match(await a.locator('#countdown-title').textContent(),/放假中/);
  if(process.env.ISLAND_SCREENSHOT_PATH)await a.screenshot({path:process.env.ISLAND_SCREENSHOT_PATH.replace(/\.png$/,'-desktop.png')});
  await openSettings(a);await a.locator('#vacation-end-now').click();
  assert.equal(await active(a),'inactive');assert.match(await a.locator('#vacation-next').textContent(),/12\/18/);
  await a.reload();assert.equal(await active(a),'inactive');
  await openSettings(a);await a.locator('#vacation-resume').click();assert.equal(await active(a),'active');
  await a.locator('#vacation-start-day').selectOption('5');await a.locator('#vacation-start-time').fill('18:00');
  await a.locator('#vacation-end-day').selectOption('5');await a.locator('#vacation-end-time').fill('18:00');
  await a.locator('#vacation-form button[type=submit]').click();
  assert.equal(await a.locator('#vacation-end-time').evaluate(el=>el.validity.customError),true);
  await a.locator('#vacation-end-day').selectOption('6');await a.locator('#vacation-end-time').fill('09:00');
  await a.locator('#vacation-form button[type=submit]').click();
  assert.equal(await a.locator('#vacation-end-time').evaluate(el=>el.validity.valid),true);
  assert.match(await a.locator('#vacation-next').textContent(),/週六 09:00結束放假/);
  await tick(a,'2026-12-12T01:00:00Z');assert.equal(await active(a),'inactive');
  // Manual leave during work persists, then expires at the configured end even after missing timer ticks.
  await a.locator('#vacation-start-now').click();assert.equal(await active(a),'active');
  const saved=await a.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  await a.reload();assert.equal(await active(a),'active');
  await tick(a,new Date(saved.override.until).toISOString());assert.equal(await active(a),'inactive');
  assert.equal(await active(b),'inactive');
  assert.equal(await b.locator('#vacation-start-day').inputValue(),'5');
  assert.equal(await b.locator('#vacation-end-day').inputValue(),'1');
  assert.equal(await b.locator('#vacation-end-time').inputValue(),'08:00');
  assert.equal(await b.evaluate(key=>localStorage.getItem(key),key),null);
  // The unmodified multiplayer clock is still corrected to real server time, independently of the mocked device clock.
  assert.equal(await b.locator('#taipei-clock').textContent(),new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()));
  const mobile=await player('Asia/Taipei','2026-12-09T04:00:00Z',{width:390,height:844},'{broken');
  await openSettings(mobile);assert.match(await mobile.locator('#vacation-feedback').textContent(),/預設/);
  assert.equal(await mobile.locator('#vacation-start-day').inputValue(),'5');
  await mobile.locator('#vacation-start-now').click();assert.equal(await active(mobile),'active');
  await mobile.locator('#vacation-reset').click();assert.equal(await active(mobile),'inactive');
  const bounds=await mobile.locator('.vacation-popover').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=390);
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(process.env.ISLAND_SCREENSHOT_PATH)await mobile.screenshot({path:process.env.ISLAND_SCREENSHOT_PATH});
  await mobile.locator('#player-settings>summary').click();
  if(process.env.ISLAND_SCREENSHOT_PATH)await mobile.screenshot({path:process.env.ISLAND_SCREENSHOT_PATH.replace(/\.png$/,'-closed.png')});
  const invalid=await player('Asia/Kathmandu','2026-12-09T04:00:00Z',{width:1280,height:800},JSON.stringify({schedule:{...schedule,startDay:99}}));
  assert.equal(await invalid.locator('#vacation-start-day').inputValue(),'5');
  // localStorage failures must leave a playable island and report that preferences only last for this visit.
  await invalid.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('blocked');};});
  await openSettings(invalid);await invalid.locator('#vacation-start-now').click();
  assert.equal(await active(invalid),'active');assert.match(await invalid.locator('#vacation-feedback').textContent(),/無法儲存/);
  assert.deepEqual(errors,[]);
});
