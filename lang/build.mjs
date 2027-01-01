// desk.txt -> site/desk/lang/es.json, pt.json, zh-hans.json and zh-hant.json (Traditional, made from the Chinese column).
// Run: cd lang && npm install && node build.mjs
import fs from "node:fs";
import * as OpenCC from "opencc-js";
const dir = new URL(".", import.meta.url).pathname, LANGS = ["es", "pt", "zh-hans"], out = LANGS.map(() => ({})), bad = [];
const convert = (OpenCC.Converter || OpenCC.default.Converter)({ from: "cn", to: "twp" });
// Words the converter gets wrong, or that differ from Chord's Traditional home page.
const FIX = [["賬", "帳"], ["許可權", "權限"], ["臺", "台"], ["公佈", "公布"], ["釋出", "發布"], ["檢視", "查看"], ["連線", "連接"], ["擴充套件程式", "擴充功能"], ["鏈接", "連結"], ["點選", "點按"], ["創建", "建立"],
  ["合作伙伴", "合作夥伴"], ["分割槽", "分區"], ["天后", "天後"], ["遮蔽", "封鎖"], ["瞭解", "了解"], ["進行復制", "進行複製"], ["通過", "透過"], ["開啟", "打開"], ["傳送", "發送"], ["“", "「"], ["”", "」"]];
const hant = (x) => FIX.reduce((y, [a, b]) => y.replaceAll(a, b), convert(x));
const marks = (s) => (s.match(/\{[a-zA-Z]\}/g) || []).sort().join();
fs.readFileSync(dir + "desk.txt", "utf8").split("\n").forEach((l, i) => {
  if (!l.trim() || l.startsWith("#")) return;
  const c = l.split(" | ").map((x) => x.trim());
  if (c.length !== 4 || c.some((x) => !x)) return bad.push(`line ${i + 1}: ${c.length} columns: ${l.slice(0, 70)}`);
  if (c.slice(1).some((x) => marks(x) !== marks(c[0]))) bad.push(`line ${i + 1}: the {marks} differ: ${l.slice(0, 70)}`);
  // every figure in the English has to be in the translation too
  const figures = (c[0].replace(/^\d+%? /, "").match(/\d[\d.,]*\d|\d/g) || []); c.slice(1).forEach((x, k) => figures.forEach((f) => { if (!x.includes(f)) bad.push(`line ${i + 1}: ${LANGS[k]} has no ${f}: ${l.slice(0, 70)}`); }));
  if (out[0][c[0]]) bad.push(`line ${i + 1}: twice: ${c[0]}`);
  LANGS.forEach((_, k) => { out[k][c[0]] = c[k + 1]; });
});
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
const to = dir + "../site/desk/lang/"; fs.mkdirSync(to, { recursive: true });
LANGS.forEach((g, k) => fs.writeFileSync(to + g + ".json", JSON.stringify(out[k]) + "\n"));
fs.writeFileSync(to + "zh-hant.json", JSON.stringify(Object.fromEntries(Object.entries(out[2]).map(([en, v]) => [en, hant(v)]))) + "\n");
console.log(Object.keys(out[0]).length + " phrases in " + LANGS.join(", ") + ", zh-hant");
