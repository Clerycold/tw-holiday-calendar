// 開獎後一次做完：抓中獎號碼 → 重建發票頁 → 檢查 → 發布 → 確認正式站。用法：node _src/publish-invoice.mjs [--dry]
// 在暫時的 git worktree（從 origin/main 開的乾淨副本）裡做，不會動到正在編輯的檔案；任何一步不對就停，不發布。
// 最後一行固定是「結果：…」：已發布／沒有新資料／還沒公布／失敗。--dry 做到提交前為止。
// 模擬新的一期：INVOICE_XML=本機檔案 node _src/publish-invoice.mjs --dry（假資料一定要 --dry；BASE=HEAD 可測還沒推送的提交）
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const REPO = fileURLToPath(new URL("..", import.meta.url)), DRY = process.argv.includes("--dry");
const FILES = ["assets/tools/invoice-data.js", "tools/invoice/index.html", "sitemap.xml"];
const run = (cwd, cmd, ...a) => execFileSync(cmd, a, { cwd, encoding: "utf8", timeout: 120000, stdio: ["ignore", "pipe", "pipe"] }).trim();
const git = (cwd, ...a) => run(cwd, "git", ...a), node = (cwd, ...a) => run(cwd, process.execPath, ...a);
const L = createRequire(import.meta.url)("../assets/tools/life.js");
const load = f => { const m = { exports: null }; new Function("module", readFileSync(f, "utf8"))(m); return m.exports; };
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const now = new Date(), today = L.key(now), hold = join(mkdtempSync(join(tmpdir(), "invoice-")), "site");
let made = false, pushed = false, result;
try {
  need(DRY || !process.env.INVOICE_XML, "使用模擬資料時一定要加 --dry");
  git(REPO, "fetch", "-q", "origin");
  git(REPO, "worktree", "add", "-q", "--detach", hold, DRY && process.env.BASE || "origin/main"); made = true;
  const old = load(join(hold, FILES[0]));
  console.log(node(hold, "_src/update-invoice.mjs"));
  const cur = load(join(hold, FILES[0])), top = cur[0];
  if (JSON.stringify(old) === JSON.stringify(cur)) {
    const next = L.nextYm(old[0].ym), t = L.invoiceDates(next);
    result = now >= t.draw ? `還沒公布（${L.invoiceLabel(next)}應在 ${L.key(t.draw)} 開獎，財政部資料還沒出現）` : `沒有新資料（目前是 ${L.invoiceLabel(old[0].ym)}，下次開獎 ${L.key(t.draw)}）`;
  } else {
    // 新資料要合理：只能往前進、舊的期別號碼不能變、還沒到開獎日不能有號碼
    need(top.ym > old[0].ym, `財政部最新一期 ${top.ym} 沒有比網站的 ${old[0].ym} 新，但內容不同，請人工確認`);
    for (const d of cur) { const o = old.find(x => x.ym === d.ym); need(!o || JSON.stringify(o) === JSON.stringify(d), `${d.ym} 期的號碼和網站原本的不同，請人工確認`); }
    need(process.env.INVOICE_XML || now >= L.invoiceDates(top.ym).draw, `${top.ym} 期還沒到開獎日`);
    node(hold, "_src/build-tools.mjs");
    const f = join(hold, FILES[2]), map = readFileSync(f, "utf8");
    const next = map.replace(/(\/tools\/invoice\/<\/loc>\s*<lastmod>)[\d-]+/, `$1${today}`);
    need(next.includes("/tools/invoice/</loc>"), "網站地圖裡找不到發票頁"); writeFileSync(f, next);
    const html = readFileSync(join(hold, FILES[1]), "utf8");
    for (const n of [top.special, top.grand, ...top.first]) need(html.includes(n), `重建後的頁面沒有 ${n}`);
    need(html.includes(`<option value="${top.ym}">`) && html.includes(`invoice-data.js?v=${top.ym}`), "重建後的頁面期別不對");
    need(!/undefined|NaN/.test(html.replace(/<script[\s\S]*?<\/script>/g, "")), "重建後的頁面有錯誤字樣");
    node(hold, "--test", "_src/life.test.mjs");
    git(hold, "add", "--", ...FILES);
    console.log(git(hold, "diff", "--cached", "--stat"));
    if (DRY) result = `試跑成功，沒有發布（${L.invoiceLabel(top.ym)}）`;
    else {
      git(hold, "-c", "user.name=Clerycold", "-c", "user.email=20318006+Clerycold@users.noreply.github.com", "commit", "-q",
        "-m", `發票對獎：更新 ${L.invoiceLabel(top.ym)}中獎號碼`, "-m", "由 _src/publish-invoice.mjs 自動發布", "-m", "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>");
      git(hold, "push", "-q", "origin", "HEAD:main"); pushed = true;
      let live = false;
      for (let i = 0; i < 24 && !live; i++) {
        await new Promise(r => setTimeout(r, 10000));
        live = await fetch(`https://fangjiatw.com/tools/invoice/?c=${Date.now()}`, { signal: AbortSignal.timeout(15000) }).then(r => r.text()).then(t => t.includes(top.special), () => false);
      }
      result = `已發布 ${L.invoiceLabel(top.ym)}：特別獎 ${top.special}、特獎 ${top.grand}、頭獎 ${top.first.join("、")}。${live ? "正式站已確認更新" : "已推送，但 4 分鐘內正式站還沒看到新號碼，請再確認"}`;
      // 本機的 main 沒有其他改動時一起跟上；有改動就不碰
      try { if (git(REPO, "branch", "--show-current") === "main") git(REPO, "merge", "-q", "--ff-only", "origin/main"); }
      catch { console.log("本機 site 資料夾有其他改動，沒有自動同步，之後要手動 git pull"); }
    }
  }
} catch (e) {
  result = `失敗，${pushed ? "已推送但後續檢查出錯" : "網站沒有更動"}：${String(e.stderr || e.message).trim().slice(0, 600)}`; process.exitCode = 1;
} finally {
  if (made) try { git(REPO, "worktree", "remove", "--force", hold); } catch {}
  rmSync(join(hold, ".."), { recursive: true, force: true });
}
console.log(`結果：${result}`);
