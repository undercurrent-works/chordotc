/* The example on the five home pages: pick a token, set your price against the market, see what each side gets.
   It only shows numbers. Rates: Coinbase's public ticker (Binance's if that fails), the same ones the desk shows.
   The fee is read from Chord's contract. The button opens the desk with the offer typed in; nothing is signed here. */
(function () {
  var box = document.getElementById("deal"); if (!box) return;
  // symbol, picture, Coinbase, Binance, decimals shown, beta limit per offer (read again from the contract), address, decimals
  var TOK = [["EURC", "svg", "EURC-USDC", "EURUSDC", 2, 5000, "0xbef5f6d51cb62b58e6a8f77868681825c6fe21c1", 6], ["XAUm", "webp", "PAXG-USD", "PAXGUSDT", 4, 1, "0x178b01f61cbea1d2a5581fe1621be607835ec349", 18], ["WETH", "webp", "ETH-USD", "ETHUSDC", 4, 0.5, "0x128cc466b61f542da60c70e3aa11c10e19b84edb", 18], ["cirBTC", "webp", "BTC-USD", "BTCUSDC", 6, 0.02, "0x171a4217b86a807a64eb94757db6849fb4bdbaa0", 8]];
  var CHORD = "0xcDAA3E1A661B59f7eA9d8804c971C12D2A0dE5c4", MAX = 5000, RPC = "https://rpc.mainnet.arc.io", NETQ = "";
  if (/[?&]net=testnet(&|$)/.test(location.search)) { // the same example against the testnet desk: test EURC and cirBTC, the two its faucet gives
    CHORD = "0xa77752CFCdaA63Fb605E52c790fAaC2Cd4cefa02"; RPC = "https://rpc.testnet.arc.io"; NETQ = "net=testnet&";
    TOK = [TOK[0], TOK[3]]; TOK[0][6] = "0x89b50855aa3be2f677cd6303cec089b5f319d72a"; TOK[1][6] = "0xf0c4a4ce82a5746abaad9425360ab04fbba432bf";
  }
  var T = {
    en: { h: "Try it: set your price", give: "You give", get: "You get", flip: "Swap sides", price: "Your price", at: "at the market rate", below: "% below market", above: "% above market", lo: "3% lower", hi: "3% higher",
      s1: "When someone takes it, you pay {u} USDC and get exactly {t} {s}. They get {n} USDC.", s2: "When someone takes it, you give {t} {s} and get {n} USDC.", f0: "No fee on offers made now.", f: "Chord's fee: {f} USDC (0.25%).", go: "Make this offer", note: "Opens the desk with this filled in. You check it and sign there.",
      wait: "Reading the market rate…", fail: "The market rate isn't answering just now. You can still set any price on the desk.", big: "The beta limit is {x} an offer.", desk: "Open the desk", ny: "January: the first 5 trades of 1,000 USDC or more get the fee back.", nyl: "How it works" },
    es: { h: "Pruébalo: fija tu precio", give: "Das", get: "Recibes", flip: "Cambiar lados", price: "Tu precio", at: "al precio de mercado", below: "% bajo el mercado", above: "% sobre el mercado", lo: "3% menos", hi: "3% más",
      s1: "Cuando alguien la toma, pagas {u} USDC y recibes exactamente {t} {s}. La otra parte recibe {n} USDC.", s2: "Cuando alguien la toma, das {t} {s} y recibes {n} USDC.", f0: "Sin comisión en las ofertas creadas ahora.", f: "Comisión de Chord: {f} USDC (0.25%).", go: "Crear esta oferta", note: "Abre la mesa con estos datos (en inglés). Allí los revisas y firmas.",
      wait: "Leyendo el precio de mercado…", fail: "El precio de mercado no responde ahora. Puedes fijar cualquier precio en la mesa.", big: "El límite de la beta es de {x} por oferta.", desk: "Abrir la mesa", ny: "Enero: las primeras 5 operaciones de 1,000 USDC o más recuperan la comisión.", nyl: "Cómo funciona (en inglés)" },
    pt: { h: "Experimente: defina o seu preço", give: "Você dá", get: "Você recebe", flip: "Trocar os lados", price: "Seu preço", at: "ao preço de mercado", below: "% abaixo do mercado", above: "% acima do mercado", lo: "3% menos", hi: "3% mais",
      s1: "Quando alguém aceita, você paga {u} USDC e recebe exatamente {t} {s}. A outra parte recebe {n} USDC.", s2: "Quando alguém aceita, você dá {t} {s} e recebe {n} USDC.", f0: "Sem taxa nas ofertas criadas agora.", f: "Taxa da Chord: {f} USDC (0,25%).", go: "Criar esta oferta", note: "Abre a mesa com estes dados (em inglês). Lá você confere e assina.",
      wait: "Lendo o preço de mercado…", fail: "O preço de mercado não está respondendo agora. Você pode definir qualquer preço na mesa.", big: "O limite da beta é de {x} por oferta.", desk: "Abrir a mesa", ny: "Janeiro: as primeiras 5 negociações de 1.000 USDC ou mais recebem a taxa de volta.", nyl: "Como funciona (em inglês)" },
    "zh-Hans": { h: "试一试：设定你的价格", give: "你付出", get: "你得到", flip: "交换方向", price: "你的价格", at: "等于市场价", below: "% 低于市场价", above: "% 高于市场价", lo: "低 3%", hi: "高 3%",
      s1: "有人成交后，你支付 {u} USDC，得到正好 {t} {s}。对方收到 {n} USDC。", s2: "有人成交后，你付出 {t} {s}，得到 {n} USDC。", f0: "现在创建的报价不收手续费。", f: "Chord 手续费：{f} USDC（0.25%）。", go: "创建这个报价", note: "将打开已填好的交易台（英文）。你在那里核对并签名。",
      wait: "正在读取市场价…", fail: "暂时无法读取市场价。你仍可在交易台设定任何价格。", big: "测试版每个报价上限为 {x}。", desk: "打开交易台", ny: "一月：前 5 笔 1,000 USDC 或以上的交易将退还手续费。", nyl: "了解详情（英文）" },
    "zh-Hant": { h: "試一試：設定你的價格", give: "你付出", get: "你得到", flip: "交換方向", price: "你的價格", at: "等於市場價", below: "% 低於市場價", above: "% 高於市場價", lo: "低 3%", hi: "高 3%",
      s1: "有人成交後，你支付 {u} USDC，得到正好 {t} {s}。對方收到 {n} USDC。", s2: "有人成交後，你付出 {t} {s}，得到 {n} USDC。", f0: "現在建立的報價不收手續費。", f: "Chord 手續費：{f} USDC（0.25%）。", go: "建立這個報價", note: "將打開已填好的交易台（英文）。你在那裡核對並簽名。",
      wait: "正在讀取市場價…", fail: "暫時無法讀取市場價。你仍可在交易台設定任何價格。", big: "測試版每個報價上限為 {x}。", desk: "打開交易台", ny: "一月：前 5 筆 1,000 USDC 或以上的交易將退還手續費。", nyl: "了解詳情（英文）" }
  };
  var lang = document.documentElement.lang, L = T[lang] || T[lang.slice(0, 2)] || T.en, loc = lang.slice(0, 2) === "pt" ? "pt-BR" : "en-US";
  var i = 0, sell = false, usdc = 1000, typed = false, fee = null, rate = {}, at = {};
  var n = function (v, d) { return v.toLocaleString(loc, { minimumFractionDigits: 0, maximumFractionDigits: d }); };
  var fix = function (v, d) { return v.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: d }); };
  var say = function (s, o) { return s.replace(/\{(\w)\}/g, function (_, k) { return "<b>" + o[k] + "</b>"; }); };
  box.innerHTML = '<h2>' + L.h + '</h2><div class="dt" role="group">' + TOK.map(function (t, k) { return '<button type="button" data-k="' + k + '"><img src="/assets/tokens/' + t[0] + "." + t[1] + '" alt="">' + t[0] + "</button>"; }).join("") + '</div>' +
    '<div class="dr" id="dA"></div><button type="button" class="sw" id="dF">⇅ ' + L.flip + '</button><div class="dr" id="dB"></div>' +
    '<div class="dp"><div class="h"><span>' + L.price + '</span><b id="dP"></b></div><input type="range" id="dS" min="-30" max="30" step="1" value="0" aria-label="' + L.price + '"><div class="e"><span>' + L.lo + '</span><span id="dM"></span><span>' + L.hi + '</span></div></div>' +
    '<p class="ds" id="dT" aria-live="polite"></p><a class="b gold" id="dG" href="/desk/">' + L.desk + "</a><small>" + L.note + "</small>";
  var $ = function (id) { return document.getElementById(id); }, S = $("dS");
  function rows() { // the USDC box is always the one you type in
    var inU = '<label for="dU">' + (sell ? L.get : L.give) + '</label><input id="dU" inputmode="decimal" autocomplete="off" value="' + n(usdc, 2) + '"><b>USDC</b>', out = '<span class="l">' + (sell ? L.give : L.get) + '</span><output id="dO"></output><b>' + TOK[i][0] + "</b>";
    $("dA").innerHTML = sell ? out : inU; $("dB").innerHTML = sell ? inU : out;
    $("dU").addEventListener("input", function () { var s = this.value.replace(/[^\d.,]/g, ""), v = loc === "pt-BR" ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); usdc = Number(v) || 0; typed = true; paint(); });
  }
  function paint() {
    var t = TOK[i], r = rate[t[0]], m = Number(S.value) / 10;
    box.querySelectorAll(".dt button").forEach(function (b, k) { b.setAttribute("aria-pressed", String(k === i)); });
    var go = $("dG"), off = function (msg) { $("dT").innerHTML = msg; $("dO").textContent = "–"; go.href = "/desk/?" + NETQ + "token=" + t[0]; go.textContent = L.desk; };
    $("dM").textContent = m === 0 ? L.at : n(Math.abs(m), 1) + (m < 0 ? L.below : L.above);
    if (!r) { $("dP").textContent = "–"; return off(r === 0 ? L.fail : L.wait); }
    var p = r * (1 + m / 100), amt = usdc / p, dec = Math.pow(10, t[4]); amt = Math.floor(amt * dec) / dec;
    $("dP").textContent = "1 " + t[0] + " = " + fix(p, p < 10 ? 4 : 2) + " USDC";
    if (!(usdc > 0) || !(amt > 0)) return off("");
    if (usdc > MAX) return off(say(L.big, { x: n(MAX, 2) + " USDC" }));
    if (t[5] && amt > t[5]) return off(say(L.big, { x: n(t[5], 6) + " " + t[0] }));
    var bps = fee === null ? (Date.now() < Date.UTC(2027, 0, 1) ? 0 : 25) : fee, f = Math.round(usdc * bps / 100) / 100;
    $("dO").textContent = n(amt, t[4]);
    $("dT").innerHTML = say(sell ? L.s2 : L.s1, { u: fix(usdc, 2), t: n(amt, t[4]), s: t[0], n: fix(usdc - f, 2) }) + " " + (bps === 0 ? L.f0 : say(L.f, { f: fix(f, 2) }));
    go.textContent = L.go; go.href = "/desk/?" + NETQ + "token=" + t[0] + "&give=" + (sell ? "token" : "usdc") + "&usdc=" + (Math.round(usdc * 100) / 100) + "&tokens=" + amt.toFixed(t[4]).replace(/\.?0+$/, "") + "#create";
  }
  function get(u) { return fetch(u, { signal: AbortSignal.timeout(6000) }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  var mid = function (a, b) { var v = (Number(a) + Number(b)) / 2; if (!(v > 0)) throw 0; return v; };
  function read(k) {
    var t = TOK[k]; if (rate[t[0]] && Date.now() - at[t[0]] < 60000) return;
    get("https://api.exchange.coinbase.com/products/" + t[2] + "/ticker").then(function (j) { return mid(j.bid, j.ask); })
      .catch(function () { return get("https://data-api.binance.vision/api/v3/ticker/bookTicker?symbol=" + t[3]).then(function (j) { return mid(j.bidPrice, j.askPrice); }); })
      .then(function (v) { rate[t[0]] = v; at[t[0]] = Date.now(); }).catch(function () { if (!rate[t[0]]) rate[t[0]] = 0; }).then(function () { if (!typed && k === i) fit(); paint(); });
  }
  // A token with a small limit starts with an amount that fits at any price on the slider.
  function fit() { var t = TOK[i], r = rate[t[0]], top = t[5] * r * 0.97; if (r && t[5] && usdc > top) { usdc = top >= 100 ? Math.floor(top / 100) * 100 : Math.floor(top); rows(); } }
  function arc(to, data) { return fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: to, data: data }, "latest"] }) }).then(function (r) { return r.json(); }).then(function (j) { if (!/^0x[0-9a-f]{64}$/i.test(j.result || "")) throw 0; return j.result; }); }
  function limit(k) { var t = TOK[k]; if (t.live) return; t.live = true; arc(CHORD, "0x8848bfa6" + t[6].slice(2).padStart(64, "0")).then(function (x) { t[5] = Number(BigInt(x)) / Math.pow(10, t[7]); paint(); }).catch(function () { t.live = false; }); }
  box.querySelector(".dt").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; i = Number(b.dataset.k); S.value = 0; typed = false; rows(); fit(); paint(); read(i); limit(i); });
  S.addEventListener("input", paint);
  $("dF").addEventListener("click", function () { sell = !sell; rows(); paint(); });
  rows(); paint(); read(0); limit(0);
  setInterval(function () { if (!document.hidden) read(i); }, 60000);
  arc(CHORD, "0x24a9d853").then(function (x) { var v = parseInt(x, 16); if (v >= 0 && v <= 1000) { fee = v; paint(); } }).catch(function () {});
  /* New year offer, 1 to 31 January 2027 (UTC). Take this out when all five refunds have been paid. */
  var d = Date.now(), note = document.getElementById("feeNote");
  if (note && d >= Date.UTC(2027, 0, 1) && d < Date.UTC(2027, 1, 1)) note.insertAdjacentHTML("afterend", '<span class="ny">' + L.ny + ' <a href="/how-it-works/#new-year">' + L.nyl + "</a></span>");
})();
