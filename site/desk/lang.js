"use strict";
/* The desk in Spanish, Portuguese and Chinese (1 Jan 2027). The same way as on Reef: the page is written in English and stays
   that way. This swaps the text people see, phrase by phrase, as it appears. The phrases are in /desk/lang/*.json, made from
   lang/desk.txt in the repo. What isn't in the list stays in English. Only text is changed, never HTML, and never anything
   that goes to a wallet or the contract. Numbers keep the English style (1,234.56), the same as in wallets, so an amount
   can't be read two ways. */
(function () {
  var NAMES = { en: "English", es: "Español", pt: "Português", "zh-hans": "简体中文", "zh-hant": "繁體中文" }, HTML = { es: "es", pt: "pt-BR", "zh-hans": "zh-Hans", "zh-hant": "zh-Hant" }, KEY = "chord.lang", V = "2";
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var norm = function (x) { x = String(x || "").toLowerCase(); return /^zh/.test(x) ? (/hant|tw|hk|mo/.test(x) ? "zh-hant" : "zh-hans") : x.slice(0, 2); };
  var asked = norm(new URLSearchParams(location.search).get("lang")), saved = get(KEY), base = norm(navigator.language);
  if (NAMES[asked]) { set(KEY, asked); saved = asked; }
  var lang = NAMES[saved] ? saved : NAMES[base] ? base : "en";
  if (lang !== "en") document.documentElement.lang = HTML[lang]; // now, so that /install.js picks the same language

  // ------------------------------------------------------------------ the menu
  function choose(l) { set(KEY, l); set("chord.lang.hello", "done"); var u = new URL(location.href); u.searchParams.delete("lang"); if (u.href === location.href) location.reload(); else location.replace(u.href); }
  function picker() {
    var m = document.getElementById("suiteMenu"); if (!m) return;
    var g = document.createElement("div"), h = document.createElement("b"), row = document.createElement("div"); g.className = "smgrp lang-pick"; g.setAttribute("data-no-lang", "");
    h.textContent = { es: "Idioma", pt: "Idioma", "zh-hans": "语言", "zh-hant": "語言" }[lang] || "Language"; g.append(h, row);
    Object.keys(NAMES).forEach(function (l) {
      var a = document.createElement("a"), u = new URL(location.href); u.searchParams.set("lang", l); a.href = u.pathname + u.search + u.hash; a.dataset.keep = "1"; a.lang = HTML[l] || "en"; a.textContent = NAMES[l];
      if (l === lang) a.setAttribute("aria-current", "true");
      a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); if (l !== lang) choose(l); }); row.appendChild(a);
    });
    m.insertBefore(g, m.firstChild);
    if (lang === "en") return;
    // the pages that exist in this language
    var to = { "/": "/" + lang + "/", "/guides/otc-on-arc/": lang === "es" || lang === "pt" ? "/" + lang + "/guia/" : null };
    document.querySelectorAll("a[href]").forEach(function (a) { var t = to[a.getAttribute("href")]; if (t) a.setAttribute("href", t); });
  }
  document.addEventListener("DOMContentLoaded", picker);
  if (lang === "en") return;

  // ------------------------------------------------------------------ the phrases
  /* {n} {m} {k} a number, {s} one word (a token's symbol), {i} offer numbers, {w} a short address, {a} {b} anything within one
     sentence, {A} {B} {E} a phrase that is translated as well. */
  var NUM = "([<≈~$+\\-−]*\\d(?:[\\d.,₀-₉]*[\\d₀-₉])?[KMB]?|–)", ANY = "((?:(?![.?!]\\s+[A-Z\"]).)+?)";
  var CLASS = { n: NUM, m: NUM, k: NUM, s: "(\\S+?)", i: "(#\\d+(?:, #\\d+)*)", w: "(0x[0-9a-fA-F]+…[0-9a-fA-F]+)" };
  var exact = {}, rules = [], cache = new Map(), ready = false;
  function load(j) {
    Object.keys(j).forEach(function (en) {
      if (!/\{[a-zA-Z]\}/.test(en)) { exact[en] = j[en]; return; }
      var names = [], re = en.split(/(\{[a-zA-Z]\})/).map(function (p) { if (/^\{[a-zA-Z]\}$/.test(p)) { names.push(p); return CLASS[p[1]] || ANY; } return p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("");
      rules.push({ re: new RegExp("^" + re + "$"), names: names, to: j[en], start: en.split("{")[0], size: en.replace(/\{[a-zA-Z]\}/g, "").length });
    });
    rules.sort(function (x, y) { return y.size - x.size; }); // the fullest phrase first
  }
  function one(t, deep) { // one phrase, or null
    if (Object.prototype.hasOwnProperty.call(exact, t)) return exact[t];
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i]; if (t.indexOf(r.start) !== 0) continue;
      var g = r.re.exec(t); if (!g) continue;
      return r.to.replace(/\{[a-zA-Z]\}/g, function (k) { var v = g[r.names.indexOf(k) + 1]; return /[A-Z]/.test(k[1]) && deep < 3 ? any(v, deep + 1) || v : v; });
    }
    return null;
  }
  function any(t, deep) { // a phrase; or its parts between " · ", when at least one is known; or its sentences, when all are
    var hit = one(t, deep); if (hit !== null || deep > 3) return hit;
    if (/^• /.test(t)) { hit = any(t.slice(2), deep + 1); return hit === null ? null : "• " + hit; }
    if (t.indexOf(" · ") > 0) { var known = false, p = t.split(" · ").map(function (x) { var v = any(x, deep + 1); if (v !== null) known = true; return v === null ? x : v; }); if (known) return p.join(" · "); }
    var s = t.match(/[\s\S]+?[.?!](?=\s+["A-Z#0-9]|$)|[\s\S]+$/g) || []; if (s.length < 2) return null;
    s = s.map(function (x) { return any(x.trim(), deep + 1); });
    return s.indexOf(null) >= 0 ? null : s.join(/^zh/.test(lang) ? "" : " ");
  }
  function tr(s, lines) { // the translation, or null. lines: a text whose line breaks matter
    if (lines && s.indexOf("\n") >= 0) { var some = false, l = s.split("\n").map(function (x) { var v = tr(x); if (v !== null) some = true; return v === null ? x : v; }); return some ? l.join("\n") : null; }
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), t = m[2].replace(/\s+/g, " ");
    if (!t || !/[A-Za-z]/.test(t)) return null;
    var hit = cache.get(t);
    if (hit === undefined) {
      hit = any(t, 0);
      if (hit === null) { var d = /^(· )?([\s\S]*?)( ·)?$/.exec(t); if (d[1] || d[3]) { hit = any(d[2], 0); if (hit !== null) hit = (d[1] || "") + hit + (d[3] || ""); } } // "… · " before a link
      if (cache.size > 4000) cache.clear(); cache.set(t, hit); }
    return hit === null ? null : m[1] + hit + m[3];
  }

  // ------------------------------------------------------------------ the page
  var EN = new WeakMap(), OUT = new WeakMap(), ATTR = ["placeholder", "aria-label", "title"], attrs = new WeakMap();
  var SKIP = "script,style,noscript,code,pre,textarea,svg,[data-no-lang],#qMsg,#contactSubj", SYMBOLS = ".side b,.asset a,.unit"; // a token's own symbol is never translated
  function put(n) {
    var en = OUT.get(n) === n.nodeValue ? EN.get(n) : n.nodeValue, p = n.parentElement, v = p.closest(".db-stats") ? tr(en.trim() + "@stat") : p.id === "connectBtn" && innerWidth < 480 ? tr(en.trim() + "@small") : null;
    if (v === null) v = tr(en, p.id === "askText"); if (v === null) return;
    EN.set(n, en); OUT.set(n, v); if (n.nodeValue !== v) n.nodeValue = v;
  }
  function el(e) {
    ATTR.forEach(function (a) {
      var v = e.getAttribute(a); if (!v) return;
      var k = attrs.get(e) || {}; if (k[a] === v) return;
      var t = tr(v, true); if (t !== null) { k[a] = t; attrs.set(e, k); e.setAttribute(a, t); }
    });
    if (e.hasAttribute("data-l")) { var l = tr(e.getAttribute("data-l")); if (l !== null) e.setAttribute("data-ll", l); } // the row labels on a phone
    if (e.matches(SYMBOLS)) return;
    for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) put(c);
  }
  function walk(e) {
    if (e.nodeType !== 1 || e.closest(SKIP)) return;
    el(e); e.querySelectorAll("*").forEach(function (x) { if (!x.closest(SKIP)) el(x); });
  }
  function start() {
    if (ready) return; ready = true;
    // the statement people confirm: the English stays under it, because that is the wording they agree to
    var box = document.querySelector("label.attest span"); if (box) { var en = document.createElement("small"); en.setAttribute("data-no-lang", ""); en.lang = "en"; en.style.cssText = "display:block;margin-top:8px;color:var(--faint);font-size:12px;line-height:1.45"; en.textContent = box.textContent; box.appendChild(en); }
    walk(document.body);
    new MutationObserver(function (ms) {
      var whole = new Set(), single = new Set();
      ms.forEach(function (m) {
        if (m.type === "childList") m.addedNodes.forEach(function (n) { if (n.nodeType === 1) whole.add(n); else if (n.nodeType === 3) single.add(m.target); });
        else if (m.type === "attributes") single.add(m.target);
        else if (m.target.parentElement && OUT.get(m.target) !== m.target.nodeValue) single.add(m.target.parentElement);
      });
      whole.forEach(function (n) { if (n.isConnected) walk(n); }); single.forEach(function (n) { if (n.nodeType === 1 && n.isConnected && !n.closest(SKIP)) el(n); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    if (get("chord.lang.hello") !== "done" && !asked) hello();
  }
  function hello() { // once, when the language came from the browser: which language this is, and a way back
    var H = { es: ["La mesa está en español.", "Los números se escriben como en inglés: 1,234.56."], pt: ["A mesa está em português.", "Os números seguem o estilo inglês: 1,234.56."],
      "zh-hans": ["交易台已显示为简体中文。", "数字采用英文格式：1,234.56。"], "zh-hant": ["交易台已顯示為繁體中文。", "數字採用英文格式：1,234.56。"] }[lang];
    var d = document.createElement("div"); d.setAttribute("data-no-lang", ""); d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;z-index:46;left:12px;right:12px;bottom:calc(80px + env(safe-area-inset-bottom,0px));max-width:440px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:#151716;color:#f6f2e8;border:1px solid rgba(217,180,90,.35);box-shadow:0 12px 32px rgba(0,0,0,.5);font:400 14px/1.4 Inter,system-ui,sans-serif";
    d.innerHTML = '<span style="flex:1"><b style="display:block;font-weight:600"></b><small style="font-size:13px;color:#cfc9ba"></small></span><button type="button" style="flex:none;min-height:40px;padding:0 12px;border:1px solid rgba(217,180,90,.5);border-radius:10px;background:none;color:inherit;font:600 14px/1 Inter,system-ui;cursor:pointer">English</button><button type="button" aria-label="OK" style="flex:none;width:34px;height:40px;padding:0;border:0;background:none;color:#cfc9ba;font:400 22px/1 system-ui;cursor:pointer">&times;</button>';
    d.querySelector("b").textContent = H[0]; d.querySelector("small").textContent = H[1]; var b = d.querySelectorAll("button");
    b[0].onclick = function () { choose("en"); }; b[1].onclick = function () { d.remove(); };
    document.body.appendChild(d); set("chord.lang.hello", "done"); setTimeout(function () { d.remove(); }, 15000);
  }
  window.CHORD_LANG = { lang: lang, tr: tr, load: load };
  fetch("/desk/lang/" + lang + ".json?v=" + V).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { load(j); if (document.readyState !== "loading") start(); else document.addEventListener("DOMContentLoaded", start); }).catch(function () { document.documentElement.lang = "en"; });
})();
