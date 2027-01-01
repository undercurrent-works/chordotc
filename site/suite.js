// Chord suite header: logo menu (open/close) and the active tab. Shared by the desk, Crescent and Cadence.
(function () {
  var btn = document.getElementById("suiteBtn"), menu = document.getElementById("suiteMenu");
  if (btn && menu) {
    var set = function (open) { menu.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); };
    btn.addEventListener("click", function (e) { e.stopPropagation(); set(menu.hidden); });
    document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { set(false); btn.focus(); } });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
  }
  // The pages that exist in five languages get a language row on top of the menu (1 Jan 2027).
  var alts = document.querySelectorAll('link[rel="alternate"][hreflang]:not([hreflang="x-default"])');
  if (menu && alts.length) {
    var NAMES = { en: "English", es: "Español", pt: "Português", "zh-Hans": "简体中文", "zh-Hant": "繁體中文" }, mine = document.documentElement.lang.replace(/^pt-.*/, "pt");
    var g = document.createElement("div"), row = document.createElement("div"), h = document.createElement("b"); g.className = "smgrp lang-pick"; h.textContent = { es: "Idioma", pt: "Idioma", "zh-Hans": "语言", "zh-Hant": "語言" }[mine] || "Language"; g.append(h, row);
    alts.forEach(function (l) {
      var a = document.createElement("a"), c = l.getAttribute("hreflang"); a.href = new URL(l.href).pathname; a.lang = c; a.hreflang = c; a.textContent = NAMES[c] || c;
      if (c === mine) a.setAttribute("aria-current", "true"); row.appendChild(a);
    });
    // The desk opens in the language of the page someone came from, or the one they picked (/desk/lang.js).
    var keep = function (c) { try { localStorage.setItem("chord.lang", c.toLowerCase()); localStorage.setItem("chord.lang.hello", "done"); } catch (e) {} };
    if (mine !== "en") keep(mine);
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[hreflang]"); if (a) keep(a.getAttribute("hreflang")); });
    menu.insertBefore(g, menu.firstChild);
  }
  // A small picture next to every link and, on a computer, a few words on what it's for (1 Jan 2027), the same way as on Reef.
  // test on the link's address, picture, then the words in English, Spanish, Portuguese, Simplified and Traditional Chinese
  if (menu) {
    var W = [
      [/\/desk\/.*#offers$|^#offers$/, "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01", "What people are trading now", "Lo que se ofrece ahora", "O que está sendo oferecido agora", "大家现在在交易什么", "大家現在在交易什麼"],
      [/#create$/, "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", "Name your price and your amount", "Pon tu precio y tu cantidad", "Defina seu preço e sua quantidade", "设定你的价格和数量", "設定你的價格和數量"],
      [/^\/try\//, "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8", "Free test tokens, no real money", "Tokens de prueba gratis, sin dinero real", "Tokens de teste grátis, sem dinheiro real", "免费测试代币，不用真钱", "免費測試代幣，不用真錢"],
      [/\/guides\/otc-on-arc\/|\/guia\//, "M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14", "Step by step, in about 5 minutes", "Paso a paso, en unos 5 minutos", "Passo a passo, em cerca de 5 minutos", "分步指南，约 5 分钟", "分步指南，約 5 分鐘"],
      [/\/how-it-works\/#tested/, "M4 12l5 5L20 6", "The tests we run, and what they found", "Las pruebas que hacemos y lo que hallaron", "Os testes que fazemos e o que acharam", "我们做的测试及其结果", "我們做的測試及其結果"],
      [/\/how-it-works\/#faq/, "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.5 9.500a2.5 2.5 0 1 1 3.5 2.300c-.7.3-1 .8-1 1.700M12 17h.01", "Short answers for beginners", "Respuestas cortas para empezar", "Respostas curtas para iniciantes", "新手简明问答", "新手簡明問答"],
      [/\/how-it-works\//, "M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3", "A trade from start to finish", "Una operación de principio a fin", "Uma negociação do início ao fim", "一笔交易的全过程", "一筆交易的全過程"],
      [/SECURITY_REVIEW/, "M12 3l8 3v6c0 4.5-3 7.5-8 9-5-1.5-8-4.5-8-9V6zM9 12l2 2 4-4.5", "Our own checks. An audit comes next", "Nuestras revisiones. Después, la auditoría", "Nossas verificações. Depois, a auditoria", "我们自己的检查，下一步是审计", "我們自己的檢查，下一步是審計"],
      [/\/shipped\//, "M5 21V4M5 4h12l-2 4 2 4H5", "Every change, with its transaction", "Cada cambio, con su transacción", "Cada mudança, com sua transação", "每次更改及其交易记录", "每次更改及其交易記錄"],
      [/\/partners\//, "M9 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM3 19c0-3 2.5-5 6-5s6 2 6 5M16 5.500a3 3 0 0 1 0 5M18 14.500c2 .7 3 2.3 3 4.5", "Projects we work with", "Proyectos con los que trabajamos", "Projetos com que trabalhamos", "与我们合作的项目", "與我們合作的專案"],
      [/\/roadmap\//, "M5 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM19 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7 7h7a3.5 3.5 0 0 1 0 7h-4a3.5 3.5 0 0 0 0 3h7", "What's done and what's next", "Lo hecho y lo que viene", "O que foi feito e o que vem", "已完成的和接下来的", "已完成的和接下來的"],
      [/^\/v[12]\/|legacy=/, "M12 4a8 8 0 1 1-7.5 5.2M4 4v5h5M12 8v4l3 2", "Fill or cancel the offers left there", "Toma o cancela las ofertas que quedan", "Aceite ou cancele as ofertas restantes", "成交或取消剩余的报价", "成交或取消剩餘的報價"],
      [/\/crescent\/swap\//, "M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3", "One token for another, in one step", "Un token por otro, en un solo paso", "Um token por outro, em um só passo", "一步把一种代币换成另一种", "一步把一種代幣換成另一種"],
      [/\/crescent\//, "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6", "Get paid in USDC or EURC", "Cobra en USDC o EURC", "Receba em USDC ou EURC", "用 USDC 或 EURC 收款", "用 USDC 或 EURC 收款"],
      [/\/cadence\//, "M5 9h14v10H5zM12 9V5M12 4h.01M9 13v2M15 13v2M2 13v3M22 13v3", "Let Claude and others read Arc", "Deja que Claude y otros lean Arc", "Deixe o Claude e outros lerem a Arc", "让 Claude 等助手读取 Arc 数据", "讓 Claude 等助手讀取 Arc 資料"],
      [/\/riptide\//, "M3 12h4l3-7 4 14 3-7h4", "Price gaps between Arc and big exchanges", "Diferencias de precio con las grandes bolsas", "Diferenças de preço com as grandes corretoras", "Arc 与大型交易所的价差", "Arc 與大型交易所的價差"],
      [/#install$/, "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2", "Opens like an app", "Se abre como una aplicación", "Abre como um aplicativo", "像应用一样打开", "像應用程式一樣開啟"],
      [/^\/((es|pt|zh-hans|zh-hant)\/)?(\?[^#]*)?$/, "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v5M12 8h.01", "The idea in one page", "La idea en una página", "A ideia em uma página", "一页看懂它的作用", "一頁看懂它的作用"]
    ], col = { es: 3, pt: 4, "zh-Hans": 5, "zh-Hant": 6 }[document.documentElement.lang.replace(/^pt-.*/, "pt")] || 2;
    var dress = function () {
      menu.querySelectorAll(".smgrp:not(.lang-pick) a:not(.mi)").forEach(function (a) {
        var h = a.getAttribute("href") || "", x = W.filter(function (r) { return r[0].test(h); })[0]; if (!x) return;
        var t = document.createElement("span"), w = document.createElement("small"), v = document.createElementNS("http://www.w3.org/2000/svg", "svg"), d = document.createElementNS("http://www.w3.org/2000/svg", "path");
        v.setAttribute("viewBox", "0 0 24 24"); v.setAttribute("aria-hidden", "true"); d.setAttribute("d", x[1]); v.appendChild(d);
        while (a.firstChild) t.appendChild(a.firstChild); w.textContent = x[col]; w.setAttribute("data-no-lang", ""); a.classList.add("mi"); a.append(v, t, w);
      });
    };
    dress(); new MutationObserver(dress).observe(menu, { childList: true, subtree: true }); // "Chord on your phone" is added by install.js
  }
  var p = location.pathname, here = /^\/((es|pt|zh-hans|zh-hant)\/)?(index\.html)?$/.test(p) ? "home" : /\/crescent\//.test(p) ? "crescent" : /\/cadence\//.test(p) ? "cadence" : /\/partners\//.test(p) ? "partners" : /\/(how-it-works|roadmap|guia|privacy)\//.test(p) ? "" : "desk";
  document.querySelectorAll("[data-suite]").forEach(function (a) {
    var on = a.getAttribute("data-suite") === here;
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
})();

// Testnet mode (?net=testnet): Home, the desk and Crescent all have one. Links between them keep it, so a whole demo stays on
// testnet, and Home and Crescent get a strip that says so (the desk has its own).
(function () {
  if (!/[?&]net=testnet(&|$)/.test(location.search)) return;
  var KEEP = /^\/((es|pt|zh-hans|zh-hant|desk|crescent|cadence|partners)\/)?$/;
  function fix(a) {
    var h = a && a.getAttribute("href"), u; if (!h || a.dataset.keep) return;
    try { u = new URL(h, location.href); } catch (e) { return; }
    if (u.origin !== location.origin) return;
    if (u.pathname === "/v1/" || u.pathname === "/v2/") { a.setAttribute("href", "/desk/?net=testnet&legacy=v1"); return; }
    if (KEEP.test(u.pathname) && !u.searchParams.has("net")) { u.searchParams.set("net", "testnet"); a.setAttribute("href", u.pathname + u.search + u.hash); }
  }
  document.querySelectorAll("a[href]").forEach(fix);
  ["pointerdown", "focusin"].forEach(function (ev) { document.addEventListener(ev, function (e) { fix(e.target.closest && e.target.closest("a[href]")); }, true); }); // links added later
  var head = document.querySelector("header.suite"), p = location.pathname;
  if (!head || !(/\/crescent\/$/.test(p) || /^\/((es|pt|zh-hans|zh-hant)\/)?$/.test(p))) return;
  var d = document.createElement("div"); d.className = "tnet";
  // Leaving from a payment request goes to a blank page: a test request must never turn into a real one.
  d.innerHTML = "<b>Testnet.</b> Free test tokens, no real money. <a data-keep=\"1\" href=\"" + (p === "/crescent/" ? "/crescent/" : p) + "\">Leave testnet</a>";
  head.insertAdjacentElement("afterend", d);
})();

// Email icon: a computer with no mail app set up does nothing on a mailto link, so open a small chooser instead.
(function () {
  var ADDR = "hello@chordotc.com", dlg = null;
  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "smail"; dlg.setAttribute("aria-label", "Email Chord");
    dlg.innerHTML = '<div class="sbx"><button type="button" class="sx" aria-label="Close">&times;</button><h3>Email us</h3>' +
      '<div class="sad"><code>' + ADDR + '</code><button type="button" class="scp">Copy</button></div>' +
      '<a class="so main" target="_blank" rel="noopener" href="https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(ADDR) + '">Write in Gmail</a>' +
      '<a class="so" href="mailto:' + ADDR + '">Use my email app</a>' +
      '<a class="so" target="_blank" rel="noopener" href="https://t.me/undercurrentworks">Message on Telegram</a>' +
      '<p class="sh">Based in Thailand (UTC+7).</p></div>';
    document.body.appendChild(dlg);
    var cp = dlg.querySelector(".scp");
    cp.addEventListener("click", function () {
      var done = function (t) { cp.textContent = t; };
      if (navigator.clipboard) navigator.clipboard.writeText(ADDR).then(function () { done("Copied"); }, function () { sel(); });
      else sel();
      function sel() { var r = document.createRange(); r.selectNodeContents(dlg.querySelector("code")); var s = getSelection(); s.removeAllRanges(); s.addRange(r); done("Selected"); }
    });
    dlg.querySelector(".sx").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.querySelectorAll("a.so").forEach(function (a) { a.addEventListener("click", function () { setTimeout(function () { dlg.close(); }, 300); }); });
  }
  document.querySelectorAll('.smsoc a[href^="mailto:"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!window.HTMLDialogElement) return; // very old browser: let mailto try
      e.preventDefault();
      if (!dlg) build();
      dlg.querySelector(".scp").textContent = "Copy";
      dlg.showModal();
    });
  });
})();
