"use strict";
/* Chord on the home screen (1 Jan 2027), the same way as Reef and Nodal. The installed app is this same website in its own
   window, with the same address and the same code. Nothing is kept for offline use on purpose: an old offer or an old balance
   is worse than none. window.INSTALL.open() shows how to install. A link ending in #install does the same. */
(function () {
  var C = { name: "Chord", host: "chordotc.com", icon: "/icon-192.png",
    vars: "--i-bg:#151716;--i-line:rgba(217,180,90,.3);--i-ink:#f6f2e8;--i-dim:#cfc9ba;--i-accent:#d9b45a;--i-on:#1b1406" };
  // The words, in the languages Chord's home page has. S[key], with {b} for the browser's name.
  var T = {
    en: { link: "Chord on your phone", home: "Chord on your home screen", like: "Opens like an app", how: "How", add: "Add", install: "Install", close: "Close", never: "Don't show this again",
      small: "It opens in its own window, with its own icon. It takes almost no space.", inside: "You're inside a wallet's own browser, which can't add apps. Open <b>chordotc.com</b> in {b}, then choose this again.",
      ios: ["In <b>Safari</b>, press the <b>Share</b> button (a square with an arrow pointing up).", "Choose <b>Add to Home Screen</b>. You may need to scroll down.", "Press <b>Add</b>."], android: ["Open your browser's menu (three dots or lines).", "Choose <b>Install app</b> or <b>Add to Home screen</b>."],
      pc: "On your phone, open <b>chordotc.com</b>, then choose <b>Chord on your phone</b> in the menu. On a computer, Chrome and Edge can show an install button in the address bar.",
      wallet: "<b>Your wallet stays in its own app.</b> When you connect, choose WalletConnect and approve there.", store: "<b>We're not in the App Store or on Google Play.</b> If you see a Chord app there, it isn't ours: don't use it." },
    es: { link: "Chord en tu teléfono", home: "Chord en tu pantalla de inicio", like: "Se abre como una aplicación", how: "Cómo", add: "Añadir", install: "Instalar", close: "Cerrar", never: "No volver a mostrar",
      small: "Se abre en su propia ventana, con su propio icono. Casi no ocupa espacio.", inside: "Estás en el navegador de una billetera, que no puede añadir aplicaciones. Abre <b>chordotc.com</b> en {b} y elige esto de nuevo.",
      ios: ["En <b>Safari</b>, pulsa el botón <b>Compartir</b> (un cuadrado con una flecha hacia arriba).", "Elige <b>Añadir a pantalla de inicio</b>. Puede que tengas que bajar.", "Pulsa <b>Añadir</b>."], android: ["Abre el menú de tu navegador (tres puntos o líneas).", "Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>."],
      pc: "En tu teléfono, abre <b>chordotc.com</b> y elige <b>Chord en tu teléfono</b> en el menú. En un ordenador, Chrome y Edge pueden mostrar un botón para instalar en la barra de direcciones.",
      wallet: "<b>Tu billetera sigue en su propia aplicación.</b> Al conectar, elige WalletConnect y aprueba allí.", store: "<b>No estamos en la App Store ni en Google Play.</b> Si ves allí una aplicación de Chord, no es nuestra: no la uses." },
    pt: { link: "Chord no seu celular", home: "Chord na sua tela inicial", like: "Abre como um aplicativo", how: "Como", add: "Adicionar", install: "Instalar", close: "Fechar", never: "Não mostrar de novo",
      small: "Abre em sua própria janela, com seu próprio ícone. Quase não ocupa espaço.", inside: "Você está no navegador de uma carteira, que não pode adicionar aplicativos. Abra <b>chordotc.com</b> no {b} e escolha isto de novo.",
      ios: ["No <b>Safari</b>, toque no botão <b>Compartilhar</b> (um quadrado com uma seta para cima).", "Escolha <b>Adicionar à Tela de Início</b>. Talvez seja preciso rolar para baixo.", "Toque em <b>Adicionar</b>."], android: ["Abra o menu do navegador (três pontos ou linhas).", "Escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>."],
      pc: "No celular, abra <b>chordotc.com</b> e escolha <b>Chord no seu celular</b> no menu. No computador, o Chrome e o Edge podem mostrar um botão de instalar na barra de endereço.",
      wallet: "<b>Sua carteira continua no aplicativo dela.</b> Ao conectar, escolha WalletConnect e aprove lá.", store: "<b>Não estamos na App Store nem no Google Play.</b> Se você vir um aplicativo da Chord lá, não é nosso: não use." },
    "zh-Hans": { link: "在手机上使用 Chord", home: "将 Chord 添加到主屏幕", like: "像应用一样打开", how: "如何添加", add: "添加", install: "安装", close: "关闭", never: "不再显示",
      small: "以独立窗口打开，有自己的图标，几乎不占空间。", inside: "您正在钱包自带的浏览器中，无法添加应用。请在 {b} 中打开 <b>chordotc.com</b>，然后再次选择此项。",
      ios: ["在 <b>Safari</b> 中，点按<b>分享</b>按钮（带向上箭头的方框）。", "选择<b>添加到主屏幕</b>。您可能需要向下滚动。", "点按<b>添加</b>。"], android: ["打开浏览器菜单（三个点或三条线）。", "选择<b>安装应用</b>或<b>添加到主屏幕</b>。"],
      pc: "在手机上打开 <b>chordotc.com</b>，然后在菜单中选择<b>在手机上使用 Chord</b>。在电脑上，Chrome 和 Edge 的地址栏可能会显示安装按钮。",
      wallet: "<b>您的钱包仍在它自己的应用中。</b>连接时，请选择 WalletConnect 并在钱包中批准。", store: "<b>我们不在 App Store 或 Google Play 上架。</b>如果您在那里看到 Chord 应用，那不是我们的，请勿使用。" },
    "zh-Hant": { link: "在手機上使用 Chord", home: "將 Chord 加入主畫面", like: "像應用程式一樣開啟", how: "如何加入", add: "加入", install: "安裝", close: "關閉", never: "不再顯示",
      small: "以獨立視窗開啟，有自己的圖示，幾乎不佔空間。", inside: "您正在錢包內建的瀏覽器中，無法加入應用程式。請在 {b} 中開啟 <b>chordotc.com</b>，然後再次選擇此項。",
      ios: ["在 <b>Safari</b> 中，點按<b>分享</b>按鈕（帶向上箭頭的方框）。", "選擇<b>加入主畫面</b>。您可能需要向下捲動。", "點按<b>加入</b>。"], android: ["開啟瀏覽器選單（三個點或三條線）。", "選擇<b>安裝應用程式</b>或<b>加入主畫面</b>。"],
      pc: "在手機上開啟 <b>chordotc.com</b>，然後在選單中選擇<b>在手機上使用 Chord</b>。在電腦上，Chrome 和 Edge 的網址列可能會顯示安裝按鈕。",
      wallet: "<b>您的錢包仍在它自己的應用程式中。</b>連接時，請選擇 WalletConnect 並在錢包中核准。", store: "<b>我們不在 App Store 或 Google Play 上架。</b>如果您在那裡看到 Chord 應用程式，那不是我們的，請勿使用。" }
  };
  var S = T[document.documentElement.lang.replace(/^pt-.*/, "pt")] || T.en; C.link = S.link;
  var ua = navigator.userAgent, IOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), PHONE = IOS || /Android/i.test(ua);
  var APP = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var root = document.documentElement, ask = null; // ask: the browser's own install question, kept until someone wants it
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  if (APP) return void (window.INSTALL = { app: true, open: function () {} });

  function css() {
    if (document.getElementById("ins-css")) return;
    var s = document.createElement("style"); s.id = "ins-css";
    s.textContent = ".ins-dlg,.ins-card{" + C.vars + ";box-sizing:border-box;font:400 15px/1.5 Inter,system-ui,sans-serif;color:var(--i-ink);background:var(--i-bg);border:1px solid var(--i-line)}" +
      ".ins-dlg *,.ins-card *{box-sizing:border-box}.ins-dlg{width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;margin:auto;padding:22px;border-radius:18px}.ins-dlg:focus{outline:none}.ins-dlg::backdrop{background:rgba(4,8,14,.62)}" +
      ".ins-head{display:flex;align-items:center;gap:12px;margin:0 40px 14px 0}.ins-head img,.ins-card img{width:48px;height:48px;border-radius:12px;flex:none}.ins-head b{font-size:18px;line-height:1.3;font-weight:600}" +
      ".ins-dlg p{margin:0 0 12px;color:var(--i-dim);font-size:15px}.ins-dlg p b,.ins-dlg li b{color:var(--i-ink);font-weight:600}.ins-dlg ol{margin:0 0 14px;padding:0 0 0 22px;color:var(--i-dim)}.ins-dlg li{margin:0 0 6px}" +
      ".ins-go{display:block;width:100%;min-height:48px;margin:4px 0 14px;border:0;border-radius:12px;background:var(--i-accent);color:var(--i-on);font:600 16px/1.2 Inter,system-ui,sans-serif;cursor:pointer}" +
      ".ins-x{position:absolute;right:10px;top:10px;width:44px;height:44px;min-height:0;margin:0;padding:0;border:0;border-radius:10px;background:none;color:var(--i-dim);font:400 24px/1 system-ui;cursor:pointer;box-shadow:none}.ins-note{border-top:1px solid var(--i-line);padding-top:12px;margin:0!important;font-size:14px!important}" +
      ".ins-card{position:fixed;z-index:45;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:12px;padding:10px 8px 10px 12px;border-radius:16px;box-shadow:0 12px 32px rgba(0,0,0,.35)}.ins-card span{flex:1;min-width:0}.ins-card b{display:block;font-weight:600}.ins-card small{display:block;color:var(--i-dim);font-size:13px;line-height:1.35}" +
      ".ins-card .go{flex:none;min-height:40px;margin:0;padding:0 14px;border:0;border-radius:10px;background:var(--i-accent);color:var(--i-on);font:600 14px/1 Inter,system-ui,sans-serif;cursor:pointer}.ins-card .ins-x{position:static;flex:none;width:36px}" +
      ".ins-dlg button:focus-visible,.ins-card button:focus-visible{outline:2px solid var(--i-accent);outline-offset:2px}";
    document.head.appendChild(s);
  }
  var img = '<img src="' + C.icon + '" alt="" width="48" height="48">';
  var ol = function (l) { return "<ol><li>" + l.join("</li><li>") + "</li></ol>"; };
  function steps() {
    if (PHONE && window.ethereum) return "<p>" + S.inside.replace("{b}", IOS ? "Safari" : "Chrome") + "</p>";
    if (ask) return "<p>" + S.small + '</p><button type="button" class="ins-go" data-go>' + S.install + "</button>";
    return IOS ? ol(S.ios) : PHONE ? ol(S.android) : "<p>" + S.pc + "</p>";
  }
  function open() {
    css(); hide();
    var d = document.createElement("dialog"); d.className = "ins-dlg"; d.tabIndex = -1; d.setAttribute("aria-label", C.link);
    d.innerHTML = '<div class="ins-head">' + img + "<b>" + S.home + '</b></div><button type="button" class="ins-x" aria-label="' + S.close + '">&times;</button>' + steps() +
      "<p>" + S.wallet + '</p><p class="ins-note">' + S.store + "</p>";
    d.addEventListener("click", function (e) {
      if (e.target.closest("[data-go]") && ask) { var a = ask; ask = null; d.close(); a.prompt(); if (a.userChoice) a.userChoice.then(function (r) { if (r && r.outcome === "accepted") set(KEY, "done"); }); }
      else if (e.target === d || e.target.closest(".ins-x")) d.close();
    });
    d.addEventListener("close", function () { d.remove(); });
    document.body.appendChild(d); d.showModal(); d.focus({ preventScroll: true });
  }

  // One small card, on a phone, from the second visit on, until it's closed. Never inside a wallet's browser.
  var KEY = "install.card", card = null, ready = false;
  function hide(forGood) { if (forGood) set(KEY, "done"); if (card) { card.remove(); card = null; } }
  function offer() {
    if (!ready || card || !PHONE || window.ethereum || get(KEY) === "done" || !(ask || IOS) || document.querySelector("dialog[open],#payView:not([hidden])")) return; // never over a payment request
    css(); card = document.createElement("div"); card.className = "ins-card"; card.setAttribute("role", "region"); card.setAttribute("aria-label", C.link);
    card.innerHTML = img + "<span><b>" + S.home + "</b><small>" + S.like + '</small></span><button type="button" class="go">' + S.how + '</button><button type="button" class="ins-x" aria-label="' + S.never + '">&times;</button>';
    if (ask) card.querySelector(".go").textContent = S.add;
    card.addEventListener("click", function (e) { if (e.target.closest(".go")) { hide(true); open(); } else if (e.target.closest(".ins-x")) hide(true); });
    document.body.appendChild(card);
  }
  var visits = Number(get("install.visits")) || 0, fresh = true;
  try { fresh = !sessionStorage.getItem("install.seen"); sessionStorage.setItem("install.seen", "1"); } catch (e) {}
  if (fresh) set("install.visits", String(++visits));
  if (visits >= 2) setTimeout(function () { ready = true; offer(); }, 6000);

  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; offer(); });
  addEventListener("appinstalled", function () { ask = null; hide(true); });
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest('a[href$="#install"]'); if (a) { e.preventDefault(); open(); } });
  function menu() {
    var g = document.querySelector('#suiteMenu .g-apps'); if (!g || g.querySelector('[href="#install"]')) return;
    var a = document.createElement("a"); a.href = "#install"; a.textContent = C.link; g.appendChild(a);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", menu); else menu();
  if (location.hash === "#install") addEventListener("load", open);
  window.INSTALL = { app: false, open: open };
})();
