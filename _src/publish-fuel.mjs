// 每週油價一次做完：抓中油牌價 → 重建油價頁 → 檢查 → 發布 → 確認正式站。用法：node _src/publish-fuel.mjs [--dry]
// 在暫時的 git worktree（從 origin/main 開的乾淨副本）裡做，不會動到正在編輯的檔案；任何一步不對就停，不發布。
// 最後一行固定是「結果：…」：已發布／沒有新資料／還沒公布／失敗。--dry 做到提交前為止。
// 模擬新的一週：FUEL_JSON=本機檔案 node _src/publish-fuel.mjs --dry（假資料一定要 --dry；BASE=HEAD 可測還沒推送的提交）
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const REPO = fileURLToPath(new URL("..", import.meta.url)), DRY = process.argv.includes("--dry");
const FILES = ["assets/tools/fuel-data.js", "tools/oil-price/index.html", "sitemap.xml"];
const run = (cwd, cmd, ...a) => execFileSync(cmd, a, { cwd, encoding: "utf8", timeout: 120000, stdio: ["ignore", "pipe", "pipe"] }).trim();
const git = (cwd, ...a) => run(cwd, "git", ...a), node = (cwd, ...a) => run(cwd, process.execPath, ...a);
const load = f => { const m = { exports: null }; new Function("module", readFileSync(f, "utf8"))(m); return m.exports; };
// 錯誤訊息縮成一行，讓最後一行就看得到原因
const why = e => { const s = String(e.stderr || e.stdout || e.message).trim(); return (/^\w*Error: .+$/m.exec(s)?.[0] || s).replace(/\s+/g, " ").slice(0, 400); };
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const day = (s, n) => new Date(Date.parse(s + "T00:00Z") + n * 864e5).toISOString().slice(0, 10);
const today = new Date(Date.now() + 288e5).toISOString().slice(0, 10);   // 台灣日期
const NAMES = { p92: "92", p95: "95", p98: "98", diesel: "超級柴油" }, price = r => Object.entries(NAMES).map(([k, n]) => `${n} ${r[k].toFixed(1)} 元`).join("、");
const hold = join(mkdtempSync(join(tmpdir(), "fuel-")), "site");
let made = false, pushed = false, result;
try {
  need(DRY || !process.env.FUEL_JSON, "使用模擬資料時一定要加 --dry");
  git(REPO, "fetch", "-q", "origin");
  git(REPO, "worktree", "add", "-q", "--detach", hold, DRY && process.env.BASE || "origin/main"); made = true;
  const old = load(join(hold, FILES[0]));
  console.log(node(hold, "_src/update-fuel.mjs"));
  const cur = load(join(hold, FILES[0])), top = cur[0];
  if (JSON.stringify(old) === JSON.stringify(cur)) {
    const next = day(top.from, 7);
    result = next <= day(today, 1) ? `還沒公布（中油資料仍是 ${top.from} 的牌價，${next} 起的新牌價還沒出現）` : `沒有新資料（網站已是 ${top.from} 起的牌價：${price(top)}）`;
  } else {
    need(JSON.stringify(cur.slice(1)) === JSON.stringify(old.slice(0, cur.length - 1)), "舊的牌價紀錄被改動，請人工確認");
    need(process.env.FUEL_JSON || top.from <= day(today, 7), `生效日 ${top.from} 太遠，請人工確認`);
    for (const k of Object.keys(NAMES)) need(Math.abs(top[k] - old[0][k]) <= 5, `${NAMES[k]} 從 ${old[0][k]} 變成 ${top[k]} 元，變動超過 5 元，請人工確認`);
    node(hold, "_src/build-tools.mjs");
    const f = join(hold, FILES[2]), map = readFileSync(f, "utf8"), next = map.replace(/(\/tools\/oil-price\/<\/loc>\s*<lastmod>)[\d-]+/, `$1${today}`);
    need(next.includes("/tools/oil-price/</loc>"), "網站地圖裡找不到油價頁"); writeFileSync(f, next);
    const html = readFileSync(join(hold, FILES[1]), "utf8"), ver = `fuel-data.js?v=${top.from.replace(/-/g, "")}`;
    need(html.includes(ver), "重建後的頁面生效日不對");
    for (const k of Object.keys(NAMES)) need(html.includes(`<b>${top[k].toFixed(1)}</b><small>元／公升`), `重建後的頁面沒有 ${NAMES[k]} ${top[k]} 元`);
    need(!/undefined|NaN/.test(html.replace(/<script[\s\S]*?<\/script>/g, "")), "重建後的頁面有錯誤字樣");
    node(hold, "--test", "_src/daily.test.mjs");
    git(hold, "add", "--", ...FILES);
    console.log(git(hold, "diff", "--cached", "--stat"));
    if (DRY) result = `試跑成功，沒有發布（${top.from} 起：${price(top)}）`;
    else {
      git(hold, "-c", "user.name=Clerycold", "-c", "user.email=20318006+Clerycold@users.noreply.github.com", "commit", "-q",
        "-m", `油價：更新 ${top.from} 起中油牌價`, "-m", "由 _src/publish-fuel.mjs 自動發布", "-m", "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>");
      git(hold, "push", "-q", "origin", "HEAD:main"); pushed = true;
      let live = false;
      for (let i = 0; i < 24 && !live; i++) {
        await new Promise(r => setTimeout(r, 10000));
        live = await fetch(`https://fangjiatw.com/tools/oil-price/?c=${Date.now()}`, { signal: AbortSignal.timeout(15000) }).then(r => r.text()).then(t => t.includes(ver), () => false);
      }
      const diff = Object.entries(NAMES).map(([k, n]) => { const v = Math.round((top[k] - old[0][k]) * 10) / 10; return v ? `${n}${v > 0 ? "漲" : "降"} ${Math.abs(v).toFixed(1)} 元` : ""; }).filter(Boolean).join("、") || "沒有調整";
      result = `已發布 ${top.from} 起牌價：${price(top)}（和上次相比：${diff}）。${live ? "正式站已確認更新" : "已推送，但 4 分鐘內正式站還沒看到新牌價，請再確認"}`;
      // 本機的 main 沒有其他改動時一起跟上；有改動就不碰
      try { if (git(REPO, "branch", "--show-current") === "main") git(REPO, "merge", "-q", "--ff-only", "origin/main"); }
      catch { console.log("本機 site 資料夾有其他改動，沒有自動同步，之後要手動 git pull"); }
    }
  }
} catch (e) {
  result = `失敗，${pushed ? "已推送但後續檢查出錯" : "網站沒有更動"}：${why(e)}`; process.exitCode = 1;
} finally {
  if (made) try { git(REPO, "worktree", "remove", "--force", hold); } catch {}
  rmSync(join(hold, ".."), { recursive: true, force: true });
}
console.log(`結果：${result}`);
