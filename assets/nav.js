// 內頁共用 Header：手機漢堡選單（Esc 關閉、點連結關閉）＋標示目前所在區塊（aria-current）。
(function(){
  var btn=document.querySelector(".menu-btn"), nav=document.getElementById("siteNav");
  if(!btn||!nav) return;
  function set(open){ nav.classList.toggle("open",open); btn.setAttribute("aria-expanded",String(open)); btn.setAttribute("aria-label",open?"關閉選單":"開啟選單"); }
  btn.addEventListener("click",function(){ set(btn.getAttribute("aria-expanded")!=="true"); });
  nav.addEventListener("click",function(e){ if(e.target.closest("a")) set(false); });
  // 「連假攻略」下拉選單：點按鈕開關（電腦版滑鼠移過去也會開，由 CSS 處理），點外面或按 Esc 關閉
  var dd=nav.querySelector(".nav-dd"), ddBtn=dd&&dd.querySelector(".nav-dd-btn");
  function setDd(open){ if(!dd) return; dd.classList.toggle("open",open); ddBtn.setAttribute("aria-expanded",String(open)); }
  if(dd) ddBtn.addEventListener("click",function(){ setDd(ddBtn.getAttribute("aria-expanded")!=="true"); });
  document.addEventListener("keydown",function(e){
    if(e.key!=="Escape") return;
    if(dd&&dd.classList.contains("open")){ setDd(false); ddBtn.focus(); return; }
    if(nav.classList.contains("open")){ set(false); btn.focus(); }
  });
  document.addEventListener("click",function(e){
    if(dd&&!e.target.closest(".nav-dd")) setDd(false);
    if(nav.classList.contains("open")&&!e.target.closest(".site-head")) set(false);
  });
  var p=location.pathname;
  [["/tools/","/tools/"],["/news/","/news/"],["/concert/","/concert/"]].forEach(function(r){
    if(p.indexOf(r[0])===0){ var a=nav.querySelector('a[href="'+r[1]+'"]'); if(a) a.setAttribute("aria-current","page"); }
  });
  // 正在看的攻略：選單裡那一項變色，「連假攻略」按鈕也標成目前所在區塊
  if(dd) dd.querySelectorAll(".nav-dd-menu a").forEach(function(a){
    var h=a.getAttribute("href"); if(h.indexOf("#")>=0) return;
    if(p===h||p===h+"index.html"){ a.setAttribute("aria-current","page"); dd.classList.add("is-here"); }
  });
})();

// 手機底部快速導覽：標示目前所在的區塊。首頁依捲動位置切換，工具頁固定標「生活工具」。
(function(){
  var bn=document.querySelector(".bottom-nav"); if(!bn) return;
  function mark(k){ bn.querySelectorAll("a").forEach(function(a){ if(a.dataset.bn===k) a.setAttribute("aria-current","true"); else a.removeAttribute("aria-current"); }); }
  if(location.pathname.indexOf("/tools/")===0){ mark("tools"); return; }
  var ids=["planner","calendar","tools"].filter(function(id){ return document.getElementById(id); });
  if(location.pathname!=="/" || !ids.length) return;
  var ticking=false;
  function update(){
    ticking=false;
    var mid=window.innerHeight/2, cur=null;  // 區塊跨過畫面中線才算「在這裡」
    ids.forEach(function(id){ var r=document.getElementById(id).getBoundingClientRect(); if(r.top<=mid && r.bottom>mid) cur=id; });
    mark(cur||(window.scrollY<400?"home":null));
  }
  window.addEventListener("scroll",function(){ if(!ticking){ ticking=true; setTimeout(update,80); } },{passive:true});
  update();
})();

// 全站節日氣氛：每頁都有載入 nav.js，所以由這裡帶入 season.js（換氣氛只改 season.js，改了記得把 v 加 1）
(function(){ var s=document.createElement("script"); s.src="/assets/season.js?v=1"; s.async=true; document.head.appendChild(s); })();

// 跨年倒數細條（內頁用，首頁是大看板）：台灣時間 2027/1/1 01:00 後不再載入，過完年可連同 nye.js 一起刪掉
(function(){ if(Date.now()>=Date.parse("2027-01-01T01:00:00+08:00")) return; var s=document.createElement("script"); s.src="/assets/nye.js?v=1"; s.async=true; document.head.appendChild(s); })();
