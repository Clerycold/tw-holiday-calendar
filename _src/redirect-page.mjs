// 舊網址轉址頁：GitHub Pages 不能設 301，用立即 meta refresh＋canonical，Google 會當成永久轉址處理。
// 不放 noindex（和轉址衝突）、不放頁首頁尾。build-workdays-2027.mjs、build-concert.mjs 共用。
const SITE = "https://fangjiatw.com";
export function redirectPage(target, name) {
  const canonical = SITE + target.replace(/#.*$/, "");
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}已移到新頁面｜放假日曆</title>
<link rel="canonical" href="${canonical}">
<meta http-equiv="refresh" content="0; url=${target}">
</head>
<body><p>這一頁已經併入<a href="${target}">${name}</a>，正在帶你過去。</p></body>
</html>
`;
}
