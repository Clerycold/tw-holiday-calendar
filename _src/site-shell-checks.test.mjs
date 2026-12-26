import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const read=file=>readFileSync(path.join(root,file),'utf8');
const files=execFileSync('git',['ls-files','-z','--','*.html'],{cwd:root,encoding:'utf8'}).split('\0').filter(f=>f&&!f.startsWith('_src/'));
const pages=files.map(file=>({file,html:read(file)})).filter(p=>p.html.includes('id="siteNav"'));
const island='https://fangjiatw-island.holiday-island-multiplayer.workers.dev/chill/?room=breeze';
const navigation=html=>html.match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1]||'';
const links=html=>[...navigation(html).matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m=>({href:m[1],label:m[2]}));
// 第一層選單（「連假攻略」是下拉按鈕，各篇攻略在 .nav-dd-menu 裡）
const topLevel=html=>[...navigation(html).replace(/<div class="nav-dd-menu"[\s\S]*?<\/div><\/div>/,'').matchAll(/<(?:a|button)\b[^>]*>([^<]+)</g)].map(m=>m[1]);
const ddLinks=html=>[...(navigation(html).match(/<div class="nav-dd-menu"[\s\S]*?<\/div><\/div>/)?.[0]||'').matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]);
const expected=['行事曆','連假攻略','生活工具','生活時事','演唱會住宿','常見問題'];
// 「等放假小島」在導覽列外面，是頁首的獨立按鈕
const islandHref=html=>html.match(/<a class="head-island" href="([^"]+)"/)?.[1];

test('every public page has the complete navigation and the same multiplayer room',()=>{
  assert.ok(pages.length>=65); // 2026-12-26：18 個單月頁、場館頁改成轉址頁後的頁數
  for(const{file,html}of pages){
    const menu=links(html);assert.deepEqual(topLevel(html),expected,file);
    assert.ok(ddLinks(html).includes('/2027/chunjie/')&&ddLinks(html).includes('/2027/qingming/'),file);
    assert.equal(islandHref(html),island,file);
    assert.equal(menu.find(a=>a.label==='生活工具').href,'/tools/',file);
    assert.equal((html.match(/id="siteNav"/g)||[]).length,1,file);
    assert.equal((html.match(/<script>document.documentElement.classList.add\("js"\)<\/script>/g)||[]).length,1,file);
    for(const a of menu){
      const url=new URL(a.href,'https://fangjiatw.com/');if(url.hostname!=='fangjiatw.com')continue;
      const target=url.pathname==='/'?'index.html':url.pathname.slice(1)+'index.html';
      assert.ok(existsSync(path.join(root,target)),`${file}: ${a.href}`);
      if(url.hash)assert.ok(read(target).includes(`id="${url.hash.slice(1)}"`),`${file}: ${a.href}`);
    }
  }
});

test('all pages share a nonblocking variable font request with a no-JavaScript fallback',()=>{
  const shared=read('_src/font-links.html').trim();
  for(const{file,html}of pages){
    assert.ok(html.includes(shared),file);
    assert.ok(!html.includes('wght@400;500;700;900'),file);
    assert.match(html,/<link rel="preconnect" href="https:\/\/fonts.gstatic.com" crossorigin>/,file);
    assert.match(html,/media="print" onload="this.media='all'"/,file);
    assert.match(html,/<noscript><link rel="stylesheet"[^>]+400\.\.900/,file);
  }
});

test('page generators preserve the shared header and font configuration',()=>{
  assert.deepEqual(topLevel(read('_src/header.html')),expected);
  for(const name of['tools','news','concert','workdays-2027']){
    const source=read(`_src/build-${name}.mjs`);
    assert.ok(source.includes('./header.html'),name);
    assert.ok(source.includes('./font-links.html')&&source.includes('${FONT_LINKS}'),name);
    assert.ok(!source.includes('wght@400;500;700;900'),name);
  }
});

test('the tools directory does not download calculator bundles or exchange-rate data',()=>{
  const html=read('tools/index.html');
  assert.doesNotMatch(html,/<script[^>]+(?:calc|ui)\.js/);
  assert.doesNotMatch(html,/fetch\(/);
});

test('syncing the shared shell is idempotent and covers the 404 page',()=>{
  const before=pages.map(p=>read(p.file));
  execFileSync(process.env.PYTHON||'python',['_src/apply_header.py'],{cwd:root});
  assert.deepEqual(pages.map(p=>read(p.file)),before);
  assert.equal(islandHref(read('404.html')),island);
});
