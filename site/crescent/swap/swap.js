"use strict";
// Crescent Swap: one box to swap Chord-listed tokens on Arc from your own wallet. Prices and transactions come from
// Cadence's server (arc-mcp/src/crescent-swap.js), which gets them from 0x. Nothing here holds or moves anyone's tokens.
// Rules it keeps: the fee is on screen before anyone signs; the approval is for the exact amount; and what is signed is
// the same quote that is on screen, with the same minimum.
(() => {
  const API = "https://mcp.chordotc.com/crescent/swap", HOLDER = "0x0000000000001ff3684f28c67538d4d072c22734";
  const CHAIN = 5042, RPC = "https://rpc.mainnet.arc.io", EXP = "https://explorer.arc.io", QUOTE_LIFE = 30000;
  const GAS_KEEP = 50000n; // "Max" leaves 0.05 USDC, because gas on Arc is paid in USDC
  const WC_PROJECT = "a57d847f2fd41042d1b5f98e7c820191"; // Reown project id: a public client id, locked to chordotc.com
  const T = { // the tokens listed on Chord with real liquidity in public pools, matched by address
    USDC: { addr: "0x3600000000000000000000000000000000000000", dec: 6, name: "US dollar" },
    EURC: { addr: "0xbef5f6d51cb62b58e6a8f77868681825c6fe21c1", dec: 6, name: "Euro" },
    WETH: { addr: "0x128cc466b61f542da60c70e3aa11c10e19b84edb", dec: 18, name: "Ether" },
    cirBTC: { addr: "0x171a4217b86a807a64eb94757db6849fb4bdbaa0", dec: 8, name: "Bitcoin" },
    XAUm: { addr: "0x178b01f61cbea1d2a5581fe1621be607835ec349", dec: 18, name: "Gold" },
    VIRTUAL: { addr: "0x8c4252c87081c88c6ad57d6dd97e1cafebf842b7", dec: 18, name: "Virtuals" },
    ARGUS: { addr: "0xece5ca8bf9220718e5727754026757512212cb3c", dec: 18, name: "Argus" },
    ARCUS: { addr: "0xb7c934ff18730c24e6113bb4bc5a68feef16fd29", dec: 18, name: "Arcus" },
    GBPA: { addr: "0xbbe6aab0ed76e90aea0d1cd978ec231c8adcdf8b", dec: 6, name: "British pound" },
    ZARU: { addr: "0xe205b4e7ac03e3f7b2060c3edf2171aa7126c0d5", dec: 18, name: "South African rand" },
  };
  const CASH = ["USDC", "EURC"]; // every swap has one of these on one side, and the fee is taken in it
  const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4), pad = (a) => a.slice(2).toLowerCase().padStart(64, "0");
  const logo = (s) => `/assets/tokens/${s}.${CASH.includes(s) ? "svg" : "webp"}`;
  const Q = new URLSearchParams(location.search), TEST = Q.get("swap") === "test";
  const symOf = (x) => Object.keys(T).find((s) => s.toLowerCase() === String(x || "").toLowerCase());

  async function api(body) {
    let d;
    try {
      const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, test: TEST }), signal: AbortSignal.timeout(20000) });
      d = await r.json();
    } catch { throw new Error("Couldn't reach Crescent. Check your connection and try again."); }
    if (d.error) throw new Error(d.error);
    return d;
  }

  // ---------------------------------------------------------------- amounts (whole-number maths, never floats)
  function toBase(text, dec) {
    const s = String(text).trim().replace(",", ".");
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const [w, f = ""] = s.split(".");
    if (f.length > dec) return null;
    const n = BigInt((w || "0") + f.padEnd(dec, "0"));
    return n > 0n ? n : null;
  }
  function plain(n, dec) { const s = String(n).padStart(dec + 1, "0"); return dec ? (s.slice(0, -dec) + "." + s.slice(-dec)).replace(/\.?0+$/, "") : s; }
  // Six figures that matter, cut (not rounded up), so a minimum is never shown higher than it is.
  function show(n, dec) {
    const [w, f = ""] = plain(n, dec).split(".");
    if (w !== "0") return Number(w).toLocaleString("en-US") + (w.length < 6 && f ? ("." + f.slice(0, 6 - w.length)).replace(/\.?0+$/, "") : "");
    const lead = f.match(/^0*/)[0].length;
    return f ? ("0." + f.slice(0, lead + 6)).replace(/0+$/, "") : "0";
  }

  // ---------------------------------------------------------------- wallets
  const wallets = new Map();
  addEventListener("eip6963:announceProvider", (e) => { const d = e.detail; if (d && d.info && d.provider) { wallets.set(d.info.uuid, { name: String(d.info.name), icon: d.info.icon, p: d.provider }); if (!W) draw(); resume(); } });
  const found = () => (wallets.size ? [...wallets.values()] : window.ethereum ? [{ name: "Browser wallet", p: window.ethereum }] : []);
  // The desk and this page share one note of the wallet used last (its kind and name, in this browser only), so it stays
  // connected between Chord's pages. Coming back only asks what the wallet already shares: nothing pops up.
  const WKEY = "chord.wallet", wGet = () => { try { return localStorage.getItem(WKEY) || ""; } catch { return ""; } }, wSet = (v) => { try { v ? localStorage.setItem(WKEY, v) : localStorage.removeItem(WKEY); } catch {} };
  const PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let W = null; // { p, me, name, wc }
  const no = (e) => e && (e.code === 4001 || (e.data && e.data.originalError && e.data.originalError.code === 4001));
  const ask = (method, params = []) => W.p.request({ method, params });
  async function rpc(method, params) {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(12000) });
    const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result;
  }
  const chainOf = async () => { const c = await ask("eth_chainId"); return typeof c === "number" ? c : parseInt(c, 16); };
  async function rightChain() {
    if (await chainOf() === CHAIN) return;
    const id = "0x" + CHAIN.toString(16);
    try { await ask("wallet_switchEthereumChain", [{ chainId: id }]); } catch (e) {
      if (no(e)) throw e;
      await ask("wallet_addEthereumChain", [{ chainId: id, chainName: "Arc", nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 }, rpcUrls: [RPC], blockExplorerUrls: [EXP] }]);
    }
    if (await chainOf() !== CHAIN) throw new Error("Switch your wallet to Arc, then try again.");
  }
  // The wallet must still be sharing the account on screen. If it isn't, ask it to.
  async function shared() {
    const has = (a) => (a || []).some((x) => String(x).toLowerCase() === W.me);
    if (has(await ask("eth_accounts")) || has(await ask("eth_requestAccounts"))) return;
    throw new Error(`Your wallet isn't sharing ${short(W.me)} with Crescent. Disconnect below, then connect again and pick that account.`);
  }
  // null: still waiting after about 90 seconds.
  async function mined(hash) {
    for (let i = 0; i < 60; i++) {
      const r = await rpc("eth_getTransactionReceipt", [hash]).catch(() => null);
      if (r && r.status) return parseInt(r.status, 16) === 1;
      await sleep(1500);
    }
    return null;
  }
  let wcMod = null;
  async function connect(w) {
    s.err = "";
    try {
      let p = w.p;
      if (w.wc) {
        s.busy = "wc"; draw();
        wcMod ||= await import("/vendor/reown/1.8.24/appkit.js");
        p = await wcMod.connect({ chainId: CHAIN, name: "Arc", rpc: RPC, explorer: EXP, projectId: WC_PROJECT });
        s.busy = ""; if (!p) return draw(); // closed without connecting
      }
      const acc = await p.request({ method: "eth_requestAccounts" });
      if (!acc || !acc[0]) return draw();
      use(p, w, acc[0]); await rightChain();
    } catch (e) { oops(e); }
  }
  function use(p, w, a0) {
    W = { p, name: w.name, me: String(a0).toLowerCase(), wc: !!w.wc }; wSet(w.wc ? "wc" : "browser:" + w.name);
    if (p.on && !p.crescentSwap) {
      p.crescentSwap = true;
      p.on("accountsChanged", (a) => { if (!W || W.p !== p) return; W = a && a[0] ? { ...W, me: String(a[0]).toLowerCase() } : null; if (!W) wSet(""); changed(); });
      p.on("chainChanged", () => { if (W && W.p === p) balance(); });
      p.on("disconnect", () => { if (W && W.p === p && W.wc) { W = null; wSet(""); changed(); } });
    }
    balance();
  }
  let resuming = false;
  async function resume() {
    const was = wGet(); if (!was || W || resuming) return;
    resuming = true;
    try {
      if (was === "wc") {
        wcMod ||= await import("/vendor/reown/1.8.24/appkit.js");
        const k = wcMod.init({ chainId: CHAIN, name: "Arc", rpc: RPC, explorer: EXP, projectId: WC_PROJECT });
        for (let i = 0; i < 40 && !(k.getIsConnectedState() && k.getWalletProvider()); i++) await sleep(200);
        const p = k.getIsConnectedState() && k.getWalletProvider(); if (!p) return wSet("");
        const a = await p.request({ method: "eth_accounts" }); if (!W && a && a[0]) use(p, { name: "WalletConnect", wc: true }, a[0]);
        return;
      }
      const name = was.slice(8), f = found(), w = f.find((x) => name && x.name === name) || (name ? null : f.find((x) => x.p === window.ethereum));
      if (!w) return;
      const a = await w.p.request({ method: "eth_accounts" }); if (!W && a && a[0]) use(w.p, w, a[0]);
    } catch { /* the Connect buttons still work */ } finally { resuming = false; }
  }
  // Another account: any quote on screen was made for the old one, so drop it, unless a transaction is already on its way.
  function changed() { if (!s.done && !["wallet", "mine"].includes(s.busy)) { n++; s.firm = null; s.busy = ""; } s.bal = s.gas = null; draw(); if (W) balance(); }

  // The same rules as the Chord desk: blocked places can't swap, each wallet confirms once, and OFAC-listed wallets are refused.
  const attestKey = () => "chordAttest:" + W.me;
  const attested = () => { try { return localStorage.getItem(attestKey()) === "1"; } catch { return false; } };
  let listP = null;
  async function sanctioned(a) {
    listP ||= fetch("/sanctions/evm.json", { cache: "no-cache" }).then((r) => r.json()).then((j) => new Set(j.addresses));
    try { return (await listP).has(a); } catch { listP = null; throw new Error("Couldn't load the sanctions list, so Crescent stopped. Try again."); }
  }
  async function allowed() {
    if (await sanctioned(W.me)) throw new Error("This wallet is on a sanctions list, so it can't use Crescent Swap.");
    if (attested() || s.said) return true;
    const dlg = $("attestDlg"), box = $("attestBox"); box.checked = false; $("attestOk").disabled = true; dlg.returnValue = "";
    dlg.showModal(); await new Promise((r) => dlg.addEventListener("close", r, { once: true }));
    if (dlg.returnValue !== "ok" || !box.checked) return false;
    s.said = true; try { localStorage.setItem(attestKey(), "1"); } catch { /* asked again next time */ }
    return true;
  }

  // ---------------------------------------------------------------- the box
  let n = 0, timer = 0, st = null; // n: every change bumps it, so an old answer can never land on a newer screen
  const s = { from: "USDC", to: "WETH", amt: "", slip: 100, q: null, err: "", busy: "", firm: null, bal: null, gas: null, done: null, okImpact: false, said: false };
  const live = (k) => k === n;
  const reset = () => { n++; s.q = s.firm = s.done = null; s.err = s.busy = ""; s.okImpact = false; };
  const F = () => T[s.from], G = () => T[s.to];
  const req = (kind) => { const buy = CASH.includes(s.from); return { ask: kind, side: buy ? "buy" : "sell", pay: buy ? s.from : s.to, token: buy ? s.to : s.from, amount: String(toBase(s.amt, F().dec)), slippageBps: s.slip, taker: W ? W.me : "" }; };
  // One side is always USDC or EURC. When a choice breaks that, or both sides match, the other side moves.
  function pick(side, sym) {
    const other = side === "from" ? "to" : "from", was = s[side];
    s[side] = sym;
    if (s[other] === sym) s[other] = was;
    if (!CASH.includes(s.from) && !CASH.includes(s.to)) s[other] = "USDC";
    s.bal = null; price(); balance();
  }
  const feeText = (f) => { const k = Object.keys(T).find((x) => T[x].addr === f.token); return k ? `${show(f.amount, T[k].dec)} ${k}` : "included"; };
  const line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  function rate(q) { // price per whole token, always in the cash side
    const cashFrom = CASH.includes(s.from), [tok, amt, cash, camt] = cashFrom ? [s.to, q.buyAmount, s.from, q.sellAmount] : [s.from, q.sellAmount, s.to, q.buyAmount];
    const per = Number(plain(camt, T[cash].dec)) / Number(plain(amt, T[tok].dec));
    return `1 ${tok} = ${per.toLocaleString("en-US", { maximumSignificantDigits: 6 })} ${cash}`;
  }
  const details = (q) => `<dl class="swd">${line("Price, fees included", rate(q))}${line(`You get at least (${q.slippageBps / 100}% slippage)`, `<strong>${show(q.minBuyAmount, G().dec)} ${s.to}</strong>`)}${line(`Crescent fee (${st.feeBps / 100}%)`, q.fee ? feeText(q.fee) : "none")}${q.zeroExFee ? line("0x fee", feeText(q.zeroExFee)) : ""}${"impact" in q ? line("Price impact", q.impact === null ? "couldn't be measured" : q.impact < 0.01 ? "under 0.01%" : `<span class="${q.impact >= 5 ? "swhot" : ""}">${q.impact.toFixed(2)}%</span>`) : ""}</dl>`;
  const risky = (q) => q.impact === null || q.impact >= 5;

  function draw() {
    for (const side of ["from", "to"]) { $(side + "Sel").value = s[side]; $(side + "Img").src = logo(s[side]); $(side + "Sym").textContent = s[side]; }
    const q = s.firm || s.q, base = toBase(s.amt, F().dec), on = st && !st.blocked && (st.state === "yes" || (st.state === "test" && TEST));
    $("toAmt").textContent = q && q.route ? show(q.buyAmount, G().dec) : s.busy === "price" ? "…" : "0.0";
    $("toAmt").classList.toggle("dim", !(q && q.route));
    const m = $("max"); m.hidden = s.bal === null; if (s.bal !== null) m.textContent = `Max ${show(s.bal, F().dec)}`;
    document.querySelectorAll("[data-slip]").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.slip === s.slip));
    const lock = ["wallet", "mine", "firm"].includes(s.busy); document.querySelectorAll("#box [data-slip],#amt,#max,#fromSel,#toSel,#flip").forEach((x) => { x.disabled = lock; });
    $("out").innerHTML = s.done || (s.err ? `<p class="err">${esc(s.err)}</p>` : "") + (q ? (q.route ? details(q) : `<p class="swnote">No route for this swap on Arc right now. Try a smaller amount.</p>`) : "");
    const act = $("act"), btn = (id, txt, off) => `<button type="button" class="btn primary swgo" id="${id}"${off ? " disabled" : ""}>${txt}</button>`;
    if (!st) { act.innerHTML = btn("x", "Loading…", true); return; }
    if (!on) { act.innerHTML = `<p class="swnote">${st.blocked ? "Crescent Swap isn't available in your region." : "Swaps are switched off just now. Try again later."}</p>`; return; }
    if (s.done) { act.innerHTML = btn("again", "New swap"); $("again").onclick = () => { reset(); s.amt = $("amt").value = ""; draw(); balance(); }; return; }
    const wait = { wallet: "Check your wallet…", firm: "Getting your final price…", mine: "Waiting for Arc…", wc: "Opening WalletConnect…" }[s.busy];
    if (wait) { act.innerHTML = btn("x", wait, true); return; }
    if (!W) {
      const own = found(), f = [...own, { name: "WalletConnect", wc: true }], page = location.host + location.pathname + location.search;
      act.innerHTML = (own.length ? "" : `<p class="swnote">${PHONE ? `Easiest on a phone: <a href="https://link.metamask.io/dapp/${encodeURI(page)}">open this page in MetaMask</a>. Or connect your wallet app:` : "No wallet extension found in this browser. You can use a phone wallet:"}</p>`)
        + f.map((w, i) => `<button type="button" class="btn ${i ? "" : "primary "}swgo" data-w="${i}">${/^data:image\//.test(w.icon || "") ? `<img src="${esc(w.icon)}" alt="" width="20" height="20">` : ""}${w.wc ? "Use" : "Connect"} ${esc(w.name)}</button>`).join("");
      act.querySelectorAll("[data-w]").forEach((x) => { x.onclick = () => connect(f[+x.dataset.w]); });
      return;
    }
    const who = `<p class="swwho">${esc(W.name)} · <span class="mono">${short(W.me)}</span> <button type="button" id="off">Disconnect</button></p>`, f = s.firm;
    if (f && f.approve) act.innerHTML = btn("app", `Approve ${show(f.sellAmount, F().dec)} ${s.from}`) + `<p class="swnote">First, let 0x's contract take this exact amount, once. Then you confirm the swap itself.</p>` + who;
    else if (f && f.tx) act.innerHTML = (risky(f) ? `<label class="swtick"><input type="checkbox" id="ok"${s.okImpact ? " checked" : ""}> <span>${f.impact === null ? "The price impact couldn't be measured. " : `This swap moves the price by ${f.impact.toFixed(1)}%. A smaller one gets a better price. `}I still want to swap.</span></label>` : "") + btn("send", "Confirm in your wallet", risky(f) && !s.okImpact) + who;
    else {
      const less = s.bal !== null && base > s.bal;
      act.innerHTML = (s.gas === 0n ? `<p class="swnote">This account has no USDC on Arc, and Arc needs a little USDC for gas. Add some first.</p>` : "")
        + btn("rev", s.gas === 0n ? "Needs USDC for gas" : !base ? "Enter an amount" : less ? `Not enough ${s.from}` : "Review swap", s.gas === 0n || !base || !s.q || !s.q.route || less) + who;
    }
    if ($("rev")) $("rev").onclick = review;
    if ($("app")) $("app").onclick = approve;
    if ($("send")) $("send").onclick = send;
    if ($("ok")) $("ok").onchange = (e) => { s.okImpact = e.target.checked; $("send").disabled = !s.okImpact; };
    $("off").onclick = () => { if (W && W.wc && W.p.disconnect) Promise.resolve(W.p.disconnect()).catch(() => {}); W = null; wSet(""); s.bal = s.gas = null; s.firm = null; n++; draw(); };
  }
  function price() {
    clearTimeout(timer); reset();
    if (!toBase(s.amt, F().dec)) { if (s.amt.trim() && !/^0*[.,]?0*$/.test(s.amt.trim())) s.err = `Enter a number, with up to ${F().dec} decimals.`; draw(); return; }
    s.busy = "price"; const k = n; draw();
    timer = setTimeout(async () => {
      try { const q = await api(req("price")); if (!live(k)) return; s.q = q; } catch (e) { if (!live(k)) return; s.err = e.message; }
      s.busy = ""; draw();
    }, 450);
  }
  async function balance() {
    if (!W) return draw();
    const me = W.me, sym = s.from;
    try {
      const [own, r] = await Promise.all([rpc("eth_getBalance", [me, "latest"]), rpc("eth_call", [{ to: T[sym].addr, data: "0x70a08231" + pad(me) }, "latest"])]);
      if (!W || W.me !== me) return;
      s.gas = BigInt(own);
      if (s.from === sym) { const b = BigInt(r); s.bal = sym === "USDC" ? (b > GAS_KEEP ? b - GAS_KEEP : 0n) : b; }
    } catch { /* no balance shown; the quote still checks it */ }
    draw();
  }
  function oops(e, k) {
    if (k !== undefined && !live(k)) return;
    s.busy = ""; s.firm = null;
    s.err = no(e) ? "You said no in your wallet. Nothing was sent." : e && e.message ? String(e.message).slice(0, 180) : "Something went wrong. Nothing was sent.";
    draw();
  }
  async function review() {
    const k = ++n; s.firm = null; s.err = ""; s.okImpact = false;
    try {
      if (!(await allowed())) return; if (!live(k)) return;
      s.busy = "wallet"; draw();
      await shared(); await rightChain(); if (!live(k)) return;
      s.busy = "firm"; draw();
      const me = W.me, f = await api(req("quote")); if (!live(k)) return;
      s.busy = "";
      if (!f.route) { s.q = f; return draw(); }
      if (f.short) { s.err = `You don't have enough ${s.from}.`; return draw(); }
      if (f.sell !== F().addr || f.sellAmount !== String(toBase(s.amt, F().dec)) || (f.tx && f.tx.to.toLowerCase() !== HOLDER)) throw new Error("The transaction didn't match the swap, so Crescent stopped it.");
      s.firm = f; f.for = me; draw();
      if (f.tx) setTimeout(() => { if (live(k) && s.firm === f && !s.busy && !s.done) { s.firm = null; s.err = "That price ran out. Review the swap again for a new one."; draw(); } }, QUOTE_LIFE);
    } catch (e) { oops(e, k); }
  }
  async function approve() {
    const f = s.firm, k = n; s.busy = "wallet"; s.err = ""; draw();
    try {
      await rightChain();
      const h = await ask("eth_sendTransaction", [{ from: W.me, to: f.sell, data: "0x095ea7b3" + pad(HOLDER) + BigInt(f.sellAmount).toString(16).padStart(64, "0") }]);
      if (!live(k)) return; s.busy = "mine"; draw();
      const good = await mined(h); if (!live(k)) return;
      if (!good) throw new Error(good === null ? "The approval is taking a while. Check your wallet, then review again." : "The approval failed. Nothing was swapped.");
      review();
    } catch (e) { oops(e, k); }
  }
  async function send() {
    const f = s.firm, k = n; s.busy = "wallet"; s.err = ""; draw();
    try {
      await rightChain();
      if (!W || W.me !== f.for) throw new Error("Your wallet changed. Review the swap again.");
      const h = await ask("eth_sendTransaction", [{ from: f.for, to: f.tx.to, data: f.tx.data, value: f.tx.value }]);
      if (!live(k)) return; s.busy = "mine"; draw();
      const good = await mined(h); if (!live(k)) return;
      const see = `<a href="${EXP}/tx/${esc(h)}" target="_blank" rel="noopener">See it on the explorer</a>`;
      s.busy = ""; s.done = good ? `<p class="swdone">Swapped. You got at least ${show(f.minBuyAmount, G().dec)} ${s.to}. ${see}</p>` : good === null ? `<p class="swnote">Sent, but not confirmed yet. Don't send it again: check it first. ${see}</p>` : `<p class="err">The swap failed, so your tokens didn't move. You paid only gas. The price may have changed: try again. ${see}</p>`;
      draw(); balance(); // the old balance is out of date now
    } catch (e) { oops(e, k); }
  }

  // ---------------------------------------------------------------- start
  const opts = Object.entries(T).map(([k, t]) => `<option value="${k}">${k} (${t.name})</option>`).join("");
  $("fromSel").innerHTML = $("toSel").innerHTML = opts;
  const f0 = symOf(Q.get("from")), t0 = symOf(Q.get("to"));
  if (f0) pick("from", f0); if (t0) pick("to", t0);
  $("fromSel").onchange = (e) => pick("from", e.target.value);
  $("toSel").onchange = (e) => pick("to", e.target.value);
  $("flip").onclick = () => { const q = s.q; [s.from, s.to] = [s.to, s.from]; s.amt = $("amt").value = q && q.route ? plain(q.buyAmount, F().dec) : ""; s.bal = null; price(); balance(); };
  $("amt").oninput = () => { s.amt = $("amt").value; price(); };
  $("max").onclick = () => { s.amt = $("amt").value = plain(s.bal, F().dec); price(); };
  document.querySelectorAll("[data-slip]").forEach((x) => { x.onclick = () => { s.slip = +x.dataset.slip; price(); }; });
  $("attestBox").onchange = () => { $("attestOk").disabled = !$("attestBox").checked; };
  $("attestClose").onclick = () => $("attestDlg").close("");
  $("attestDlg").onclick = (e) => { if (e.target === $("attestDlg")) $("attestDlg").close(""); };
  draw(); dispatchEvent(new Event("eip6963:requestProvider")); setTimeout(resume, 60);
  api({ ask: "status" }).then((x) => { st = x; }, () => { st = { state: "off", feeBps: 50 }; }).then(draw);
})();
