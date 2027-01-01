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
