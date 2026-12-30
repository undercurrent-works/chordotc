"use strict";
// Crescent Borrow: borrow USDC on Arc with your bitcoin (cirBTC) as security, from your own wallet. NOT OPEN YET: until the
// server says so (arc-mcp/src/crescent-borrow.js, BORROW_ON) this page is a calculator and never asks a wallet for anything.
// Circle's Borrow Kit makes the loan, Morpho holds the bitcoin, the visitor signs. Crescent never holds anything.
// Before it opens, also: Morpho's official "Powered by Morpho" badge (brand.morpho.org) and a Borrow line on /privacy/.
// Rules it keeps: the cost and the price at which bitcoin gets sold are on screen before anyone signs; no loan starts with less
// than a 33% cushion; every transaction is opened and checked first (guard.js); and paying back never depends on our server.
(() => {
  const OURS = "https://mcp.chordotc.com", CIRCLE = "https://api.circle.com", LOANS = "/v1/borrowKit/loans";
  const CHAIN = 5042, RPC = "https://rpc.mainnet.arc.io", EXP = "https://explorer.arc.io";
  const WC_PROJECT = "a57d847f2fd41042d1b5f98e7c820191"; // Reown project id: a public client id, locked to chordotc.com
  const USDC = "0x3600000000000000000000000000000000000000", BTC = "0x171a4217b86a807a64eb94757db6849fb4bdbaa0";
  const MORPHO = "0x34cd04070dd72b14e241112f6d83812df5af7fcd", ORACLE = "0x2aa87ff48933ce6aba240bee916fc2e6ec1e51ab";
  const MARKET = "0xc2db905f174e5defcce01d321b09f15f78856a36a21b90cc7e1abbc29225815d", SOLD_AT = 0.86; // the loan may be 86% of the bitcoin's value, then it's sold
  const NOBODY = "0x1111111111111111111111111111111111111111"; // Circle wants an address to price a loan, connected or not
  const ROOM = [[2500, 33], [3889, 40], [6667, 50], [10000, 58]]; // Circle's setting, and how far bitcoin can fall with it
  const GAS_KEEP = 100000n; // leave 0.10 USDC, because gas on Arc is paid in USDC
  const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4), pad = (a) => a.replace(/^0x/, "").toLowerCase().padStart(64, "0");

  // ---------------------------------------------------------------- amounts (whole-number maths where it counts)
  function toBase(text, dec) {
    const s = String(text).trim().replace(",", ".");
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const [w, f = ""] = s.split(".");
    if (f.length > dec) return null;
    const n = BigInt((w || "0") + f.padEnd(dec, "0"));
    return n > 0n ? n : null;
  }
  function plain(n, dec) { const s = String(n).padStart(dec + 1, "0"); return (s.slice(0, -dec) + "." + s.slice(-dec)).replace(/\.?0+$/, ""); }
  const num = (x, d = 2) => Number(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const usd = (x) => "$" + num(x, 0), btc = (x) => Number(x).toLocaleString("en-US", { maximumFractionDigits: 8 }) + " BTC";
  const pct = (x) => (x < 0.0001 ? "under 0.01" : num(x * 100)) + "%";

  // ---------------------------------------------------------------- Arc
  async function rpc(method, params) {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(12000) });
    const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result;
  }
  const words = async (to, data) => (await rpc("eth_call", [{ to, data }, "latest"])).slice(2).match(/.{64}/g).map((x) => BigInt("0x" + x));
  const price = async () => Number((await words(ORACLE, "0xa035b1fe"))[0]) / 1e34; // the bitcoin price Morpho itself uses
  // One wallet's loan, read from Morpho directly, so it's right even when Circle's list is behind.
  async function position(me) {
    const [p, m, rate] = await Promise.all([words(MORPHO, "0x93c52062" + pad(MARKET) + pad(me)), words(MORPHO, "0x5c60e39a" + pad(MARKET)), price()]);
    const debt = p[1] ? (p[1] * (m[2] + 1n) + m[3] + 999999n) / (m[3] + 1000000n) : 0n; // shares to USDC, rounded up like Morpho
    const b = Number(p[2]) / 1e8, d = Number(debt) / 1e6;
    return { debt, held: p[2], b, d, rate, soldAt: b ? d / (b * SOLD_AT) : 0, fall: b && d ? 1 - d / (b * SOLD_AT * rate) : 1 };
  }

  // ---------------------------------------------------------------- wallets (the same as Crescent Swap)
  const wallets = new Map();
  addEventListener("eip6963:announceProvider", (e) => { const d = e.detail; if (d && d.info && d.provider) { wallets.set(d.info.uuid, { name: String(d.info.name), icon: d.info.icon, p: d.provider }); if (!W) draw(); } });
  const found = () => (wallets.size ? [...wallets.values()] : window.ethereum ? [{ name: "Browser wallet", p: window.ethereum }] : []);
  const PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let W = null; // { p, me, name, wc }
  const no = (e) => e && (e.code === 4001 || (e.data && e.data.originalError && e.data.originalError.code === 4001));
  const ask = (method, params = []) => W.p.request({ method, params });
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
  async function shared() {
    const has = (a) => (a || []).some((x) => String(x).toLowerCase() === W.me);
    if (has(await ask("eth_accounts")) || has(await ask("eth_requestAccounts"))) return;
    throw new Error(`Your wallet isn't sharing ${short(W.me)} with Crescent. Disconnect below, then connect again and pick that account.`);
  }
  let wcMod = null;
  async function connect(w) {
    s.err = "";
    try {
      let p = w.p;
      if (w.wc) {
        s.busy = "Opening WalletConnect…"; draw();
        wcMod ||= await import("/vendor/reown/1.8.24/appkit.js");
        p = await wcMod.connect({ chainId: CHAIN, name: "Arc", rpc: RPC, explorer: EXP, projectId: WC_PROJECT });
        s.busy = ""; if (!p) return draw();
      }
      const acc = await p.request({ method: "eth_requestAccounts" });
      if (!acc || !acc[0]) return draw();
      W = { p, name: w.name, me: String(acc[0]).toLowerCase(), wc: !!w.wc };
      if (p.on && !p.crescentBorrow) {
        p.crescentBorrow = true;
        p.on("accountsChanged", (a) => { if (!W || W.p !== p) return; W = a && a[0] ? { ...W, me: String(a[0]).toLowerCase() } : null; changed(); });
        p.on("disconnect", () => { if (W && W.p === p && W.wc) { W = null; changed(); } });
      }
      changed(); await rightChain();
    } catch (e) { oops(e); }
  }
  function changed() { if (!s.lock) { n++; s.firm = null; s.busy = ""; } s.own = s.pos = s.note = null; draw(); if (W) { mine(); api({ ask: "status", wallet: W.me }).then((x) => { st = x; draw(); }).catch(() => {}); } }

  // The same rules as the Chord desk: blocked places can't borrow, each wallet confirms once, and OFAC-listed wallets are refused.
  const attestKey = () => "chordAttest:" + W.me;
  const attested = () => { try { return localStorage.getItem(attestKey()) === "1"; } catch { return false; } };
  let listP = null;
  async function clean() {
    listP ||= fetch("/sanctions/evm.json", { cache: "no-cache" }).then((r) => r.json()).then((j) => new Set(j.addresses));
    let bad; try { bad = (await listP).has(W.me); } catch { listP = null; throw new Error("Couldn't load the sanctions list, so Crescent stopped. Try again."); }
    if (bad) throw new Error("This wallet is on a sanctions list, so it can't use Crescent.");
  }
  async function allowed() {
    if (attested() || s.said) return true;
    const dlg = $("attestDlg"), box = $("attestBox"); box.checked = false; $("attestOk").disabled = true; dlg.returnValue = "";
    dlg.showModal(); await new Promise((r) => dlg.addEventListener("close", r, { once: true }));
    if (dlg.returnValue !== "ok" || !box.checked) return false;
    s.said = true; try { localStorage.setItem(attestKey(), "1"); } catch { /* asked again next time */ }
    return true;
  }

  // ---------------------------------------------------------------- prices of a loan
  async function post(base, path, body) {
    let r, d;
    try { r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); d = await r.json(); }
    catch { throw new Error("Couldn't get a price. Check your connection and try again."); }
    if (r.ok) return d.data || d;
    throw new Error(d.code === 380635 ? "There isn't that much USDC to borrow right now. Try less." : d.code === 380609 ? "You don't have enough bitcoin on Arc for this loan." : String(d.message || d.error || "Circle couldn't price this just now.").slice(0, 200));
  }
  const api = (body) => post(OURS, "/crescent/borrow", body);
  const open = () => st && !st.blocked && (st.state === "yes" || (st.state === "test" && st.tester)); // may a new loan be made here, now?
  const manage = () => st && ["yes", "test", "repay"].includes(st.state);
  async function quote() {
    const usdc = toBase(s.amt, 6), [q, rate] = await Promise.all([
      post(open() && W ? OURS : CIRCLE, LOANS + "/borrow/quote", { walletAddress: W ? W.me : NOBODY, chain: "ARC", marketId: MARKET, amount: plain(usdc, 6), slippageBps: s.room }), price()]);
    const real = open() && W, fee = real ? (q.fees || []).reduce((t, f) => t + Number(f.amount.amount), 0) : Number(usdc) * st.feeBps / 1e10;
    return { usdc, amount: Number(usdc) / 1e6, btc: toBase(q.collateralAmount.amount, 8), b: Number(q.collateralAmount.amount), fee, apy: q.borrowApy, soldAt: Number(q.liquidationPrice.amount), rate, room: s.room };
  }

  // ---------------------------------------------------------------- the screen
  let n = 0, timer = 0, st = null;
  const s = { amt: "1000", room: 6667, q: null, err: "", busy: "", firm: null, own: null, pos: null, note: null, loanId: null, done: "", ok: false, said: false, lock: false, act: "" };
  const live = (k) => k === n;
  const line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  function bar(soldAt, now) { // where bitcoin is today, and where it would be sold
    const at = Math.max(3, Math.min(97, soldAt / now * 100));
    return `<div class="bar" role="img" aria-label="Bitcoin is ${usd(now)} today. Yours starts being sold at ${usd(soldAt)}."><i style="width:${at}%"></i><b style="left:${at}%"></b></div><div class="barkey"><span class="hot">Sold at ${usd(soldAt)}</span><span>Today ${usd(now)}</span></div>`;
  }
  function loan(q) {
    const fall = Math.floor((1 - q.soldAt / q.rate) * 100);
    return `<dl class="swd">${line("You receive", `<strong>${num(q.amount - q.fee)} USDC</strong>`)}${line(`Crescent fee (${st.feeBps / 100}%, once)`, `${num(q.fee, q.fee < 1 ? 3 : 2)} USDC`)}${line("Interest now", q.apy === null ? "couldn't be read" : `${pct(q.apy)} a year <span class="dimr">about ${num(q.amount * q.apy)} USDC</span>`)}${line("You pay back", `${num(q.amount)} USDC + interest`)}</dl>
      <p class="swnote">If bitcoin falls about <strong>${fall}%</strong>, yours starts being sold to pay the loan.</p>${bar(q.soldAt, q.rate)}`;
  }
  function draw() {
    const q = s.firm || s.q, owes = s.pos && s.pos.debt > 0n;
    document.querySelectorAll("[data-room]").forEach((x) => { x.setAttribute("aria-pressed", +x.dataset.room === s.room); x.disabled = s.lock; });
    $("amt").disabled = s.lock; $("notopen").hidden = !st || st.state !== "off";
    $("need").textContent = q ? q.b : s.busy === "price" ? "…" : "0.0"; $("worth").textContent = q ? "about " + usd(q.b * q.rate) : ""; $("need").classList.toggle("dim", !q);
    $("out").innerHTML = s.done || (s.err ? `<p class="err">${esc(s.err)}</p>` : "") + (q ? loan(q) : "");
    const act = $("act"), btn = (id, txt, off) => `<button type="button" class="btn primary swgo" id="${id}"${off ? " disabled" : ""}>${txt}</button>`;
    const who = W ? `<p class="swwho">${esc(W.name)} · <span class="mono">${short(W.me)}</span> <button type="button" id="off">Disconnect</button></p>` : "";
    if (!st) act.innerHTML = btn("x", "Loading…", true);
    else if (st.state === "off") act.innerHTML = btn("x", "Not open yet", true);
    else if (s.done) act.innerHTML = btn("again", "Done") + who;
    else if (s.busy && s.busy !== "price") act.innerHTML = btn("x", s.busy, true);
    else if (!W) {
      const own = found(), f = [...own, { name: "WalletConnect", wc: true }], page = location.host + location.pathname;
      act.innerHTML = (st.blocked ? `<p class="swnote">New loans aren't available in your region. If you already have one, connect to manage it.</p>` : st.state !== "yes" ? `<p class="swnote">New loans are closed just now. If you already have one, connect to manage it.</p>` : "")
        + (own.length ? "" : `<p class="swnote">${PHONE ? `Easiest on a phone: <a href="https://link.metamask.io/dapp/${encodeURI(page)}">open this page in MetaMask</a>. Or connect your wallet app:` : "No wallet extension found in this browser. You can use a phone wallet:"}</p>`)
        + f.map((w, i) => `<button type="button" class="btn ${i ? "" : "primary "}swgo" data-w="${i}">${/^data:image\//.test(w.icon || "") ? `<img src="${esc(w.icon)}" alt="" width="20" height="20">` : ""}${w.wc ? "Use" : "Connect"} ${esc(w.name)}</button>`).join("");
      act.querySelectorAll("[data-w]").forEach((x) => { x.onclick = () => connect(f[+x.dataset.w]); });
    } else if (!open()) act.innerHTML = `<p class="swnote">${st.blocked ? "New loans aren't available in your region." : "New loans are closed just now."} You can manage a loan you already have below.</p>` + who;
    else if (s.firm) act.innerHTML = `<label class="swtick"><input type="checkbox" id="ok"${s.ok ? " checked" : ""}> <span>I understand that if bitcoin reaches ${usd(s.firm.soldAt)}, mine can be sold without asking me, and that nobody will warn me. I accept <a href="/how-it-works/#regions" target="_blank">Crescent's terms</a> and <a href="https://morpho.org/disclaimers" target="_blank" rel="noopener">Morpho's disclaimer</a>.</span></label>` + btn("send", "Borrow: confirm in your wallet", !s.ok) + who;
    else {
      const a = toBase(s.amt, 6), v = a ? Number(a) / 1e6 : 0, less = q && s.own && s.own.btc < q.btc;
      act.innerHTML = btn("rev", owes ? "You already have a loan" : !v ? "Enter an amount" : v < st.min || v > st.max ? `Between ${st.min} and ${num(st.max, 0)} USDC for now` : less ? "Not enough bitcoin on Arc" : "Review loan", owes || !v || v < st.min || v > st.max || less || !q)
        + (owes ? `<p class="swnote">Pay it back first, or add bitcoin to it below.</p>` : less ? `<p class="swnote">You have ${btc(plain(s.own.btc, 8))}. You can <a href="/crescent/swap/?from=USDC&to=cirBTC">swap USDC for bitcoin</a> or borrow less.</p>` : "") + who;
    }
    if ($("rev")) $("rev").onclick = review;
    if ($("send")) $("send").onclick = () => go("borrow", s.firm);
    if ($("ok")) $("ok").onchange = (e) => { s.ok = e.target.checked; $("send").disabled = !s.ok; };
    if ($("again")) $("again").onclick = () => { s.done = ""; s.firm = null; n++; ask1(); };
    if ($("off")) $("off").onclick = () => { if (W && W.wc && W.p.disconnect) Promise.resolve(W.p.disconnect()).catch(() => {}); W = null; changed(); };
    drawMine();
  }
  function drawMine() { // the visitor's own loan
    const box = $("mine"), p = s.pos, none = !p || (!p.held && !p.debt), note = s.note ? `<p class="${s.note[0]}">${s.note[1]}</p>` : "";
    box.hidden = !W || !manage() || (none && !s.note); if (box.hidden) return;
    if (none) { $("mineBody").innerHTML = note; return; }
    const safe = p.fall >= 0.33 ? ["ok", "Plenty of room"] : p.fall >= 0.17 ? ["mid", "Keep an eye on it"] : ["bad", p.fall <= 0 ? "Can be sold now" : "Close to being sold"];
    $("mineBody").innerHTML = `<p class="mood ${safe[0]}">${safe[1]}</p><dl class="swd">${line("You owe today", `<strong>${num(p.d)} USDC</strong>`)}${line("Bitcoin locked", `${btc(p.b)} <span class="dimr">${usd(p.b * p.rate)}</span>`)}</dl>`
      + (p.debt ? `<p class="swnote">If bitcoin falls another <strong>${Math.max(0, Math.floor(p.fall * 100))}%</strong>, yours starts being sold.</p>${bar(p.soldAt, p.rate)}` : "")
      + (s.loanId ? `<div class="acts">${[["add", "Add bitcoin"], ["repay", "Pay back some"], ["close", "Pay it all, get my bitcoin"]].map(([k, t]) => `<button type="button" class="btn" data-act="${k}" aria-pressed="${s.act === k}"${s.lock ? " disabled" : ""}>${t}</button>`).join("")}</div>${form(p)}`
        : `<p class="swnote">Circle hasn't listed this loan yet. Wait a minute and open this page again, or manage it at <a href="https://app.morpho.org" target="_blank" rel="noopener">app.morpho.org</a>.</p>`)
      + note;
    $("mineBody").querySelectorAll("[data-act]").forEach((x) => { x.onclick = () => { s.act = s.act === x.dataset.act ? "" : x.dataset.act; s.note = null; draw(); }; });
    if ($("do")) $("do").onclick = manageGo;
  }
  function form(p) {
    if (!s.act) return "";
    const go1 = (t, off) => `<button type="button" class="btn primary swgo" id="do"${off || s.lock ? " disabled" : ""}>${s.lock ? s.busy : t}</button>`, u = s.own ? s.own.usdc : 0n;
    if (s.act === "close") { const need = p.debt * 103n / 100n + GAS_KEEP, short1 = u < need;
      return `<p class="swnote">Pays ${num(p.d)} USDC and sends all ${btc(p.b)} back to you.${short1 ? ` You need about ${num(Number(need) / 1e6)} USDC in your wallet and have ${num(Number(u) / 1e6)}. The little extra covers interest and gas; what isn't used stays yours.` : ""}</p>${go1("Pay it all back", short1)}`; }
    const add = s.act === "add";
    return `<label class="field"><span>${add ? `Bitcoin to add (you have ${s.own ? btc(plain(s.own.btc, 8)) : "…"})` : `USDC to pay back (you have ${num(Number(u) / 1e6)})`}</span><input id="actAmt" inputmode="decimal" autocomplete="off" placeholder="0.0"></label>${go1(add ? "Add bitcoin" : "Pay back")}`;
  }
  function ask1() { // a fresh price, a moment after the last change
    clearTimeout(timer); const k = ++n; s.q = s.firm = null; s.err = ""; s.busy = ""; s.ok = false;
    if (!toBase(s.amt, 6)) { if (s.amt.trim() && !/^0*[.,]?0*$/.test(s.amt.trim())) s.err = "Enter a number, with up to 6 decimals."; return draw(); }
    s.busy = "price"; draw();
    timer = setTimeout(async () => { try { const q = await quote(); if (!live(k)) return; s.q = q; } catch (e) { if (!live(k)) return; s.err = e.message; } s.busy = ""; draw(); }, 450);
  }
  async function mine() { // balances, and any loan this wallet has
    if (!W || !manage()) return; const me = W.me;
    try {
      const bal = (t) => words(t, "0x70a08231" + pad(me)).then((w) => w[0]);
      const [u, b, pos] = await Promise.all([bal(USDC), bal(BTC), position(me)]);
      if (!W || W.me !== me) return; s.own = { usdc: u, btc: b }; s.pos = pos; s.loanId = null; draw();
      if (pos.held || pos.debt) {
        const r = await fetch(`${CIRCLE}${LOANS}?chain=ARC&walletAddress=${me}`, { signal: AbortSignal.timeout(15000) }).then((x) => x.json());
        const l = ((r.data && r.data.loans) || []).find((x) => String(x.marketId).toLowerCase() === MARKET && x.status === "active");
        if (W && W.me === me && l) s.loanId = l.loanId;
      }
    } catch { /* tried again after the next step */ }
    draw();
  }
  function oops(e, own) {
    s.lock = false; s.busy = "";
    const t = no(e) ? "You said no in your wallet. Nothing was sent." : e && e.message ? String(e.message).slice(0, 260) : "Something went wrong. Nothing was sent.";
    if (own) s.note = ["err", esc(t)]; else { s.firm = null; s.err = t; }
    draw();
  }

  // ---------------------------------------------------------------- signing
  let kitP = null;
  const loadKit = () => (kitP ||= Promise.all([import("/vendor/circle/1.3.6/borrow-kit.js"), import("/crescent/borrow/guard.js?v=1")]).then(([k, g]) => ({ ...k, guarded: g.guarded })).catch(() => { kitP = null; throw new Error("Couldn't load Circle's kit. Check your connection and try again."); }));
  async function review() {
    const k = ++n; s.firm = null; s.err = ""; s.ok = false;
    try {
      await clean(); if (!(await allowed())) return; if (!live(k)) return;
      s.busy = "Getting your final numbers…"; draw(); await shared(); await rightChain(); loadKit().catch(() => {});
      const f = await quote(); if (!live(k)) return;
      if (f.fee > f.amount * st.feeBps / 1e4 + 0.000001) throw new Error("The fee is higher than Crescent shows, so it stopped.");
      s.busy = ""; f.for = W.me; f.id = crypto.randomUUID(); s.firm = f; draw();
      setTimeout(() => { if (live(k) && s.firm === f && !s.lock) { s.firm = null; s.err = "Those numbers are getting old. Review the loan again."; draw(); } }, 120000);
    } catch (e) { if (live(k)) oops(e); }
  }
  // Does one step through Circle's kit. The wallet only ever sees a transaction that guard.js has opened and agreed with.
  async function go(kind, x) {
    const own = kind !== "borrow", log = {};
    s.lock = true; s.busy = "Preparing…"; s.err = ""; s.note = null; draw();
    try {
      const me = W.me; if (x.for && x.for !== me) throw new Error("Your wallet changed. Review the loan again.");
      await clean(); await shared(); await rightChain();
      const code = await rpc("eth_getCode", [me, "latest"]); // Arc's one-signature batch only works for ordinary accounts
      if (code !== "0x" && !/^0xef0100/i.test(code)) throw new Error("This is a contract wallet. Crescent Borrow only works with ordinary wallets for now.");
      const kit = await loadKit(), want = { me, kind, usdc: x.usdcMax || 0n, btc: x.btcMax || 0n };
      if (kind === "borrow") Object.assign(want, { btc: x.btc * 102n / 100n, borrow: x.usdc, fee: x.usdc * BigInt(st.feeBps) / 10000n + 1n });
      const provider = kit.guarded(W.p, me, rpc, want, kit, log, () => { s.busy = "Waiting for Arc…"; draw(); });
      const adapter = await kit.createViemAdapterFromProvider({ provider, getPublicClient: ({ chain }) => kit.createPublicClient({ chain, transport: kit.http(RPC) }) });
      const bk = new kit.BorrowKit({ disableAnalytics: true, disableErrorReporting: true }), from = { adapter, chain: "Arc" }, loanId = s.loanId;
      s.busy = "Check your wallet…"; draw();
      const r = kind === "borrow" ? await bk.borrow({ from, marketId: MARKET, borrowAmount: plain(x.usdc, 6), slippageBps: x.room, idempotencyKey: x.id, config: { baseUrl: OURS } })
        : kind === "repay" ? await bk.repay({ from, loanId, repayAmount: plain(x.pay, 6) })
        : kind === "add" ? await bk.addCollateral({ from, loanId, collateralAmount: plain(x.btcMax, 8) }) : await bk.closeLoan({ from, loanId });
      const see = log.hash ? ` <a href="${EXP}/tx/${esc(log.hash)}" target="_blank" rel="noopener">See it on the explorer</a>` : "", sure = r.status !== "submitted";
      const text = !sure ? "Sent, but not confirmed yet. Don't send it again: check it first." : { borrow: `Done. ${num(x.amount - x.fee)} USDC is in your wallet, and your loan is below.`, repay: "Paid.", add: "Added. Your loan has more room now.", close: "All paid. Your bitcoin is back in your wallet." }[kind];
      s.lock = false; s.busy = ""; s.act = "";
      if (own) s.note = [sure ? "swdone" : "swnote", text + see]; else { s.done = `<p class="${sure ? "swdone" : "swnote"}">${text}${see}</p>${sure ? `<p class="swnote">Nobody will warn you if bitcoin falls. Come back to this page to check, and add bitcoin early.</p>` : ""}`; s.firm = s.q = null; }
      draw(); mine(); setTimeout(mine, 6000);
    } catch (e) {
      if (log.stopped) e = new Error(log.stopped);
      else if (log.denied) e = { code: 4001 };
      else if (log.hash) e = new Error(`It was sent, but Crescent couldn't confirm it. Check it on the explorer before you try again: ${log.hash}`);
      else if (/^Validation failed/.test((e && e.message) || "")) e = new Error("Circle's kit found something that didn't match in this loan, so it stopped. Nothing was sent.");
      oops(e, own); mine();
    }
  }
  function manageGo() {
    const p = s.pos, v = $("actAmt") && $("actAmt").value;
    if (s.act === "close") return go("close", { usdcMax: p.debt * 104n / 100n + 10n });
    const add = s.act === "add", a = toBase(v, add ? 8 : 6), have = add ? s.own.btc : s.own.usdc - GAS_KEEP;
    const bad = !a ? "Enter an amount." : a > have ? `You don't have that much ${add ? "bitcoin" : "USDC (a little stays for gas)"}.` : !add && a >= p.debt ? "That's the whole loan. Use “Pay it all” instead, so your bitcoin comes back too." : "";
    if (bad) { s.note = ["err", bad]; const keep = v; draw(); if ($("actAmt")) $("actAmt").value = keep; return; }
    go(s.act, add ? { btcMax: a } : { pay: a, usdcMax: a * 104n / 100n + 1n }); // Circle may allow a little extra for interest
  }

  // ---------------------------------------------------------------- start
  $("room").innerHTML = ROOM.map(([b, f]) => `<button type="button" data-room="${b}">${f}%</button>`).join("");
  document.querySelectorAll("[data-room]").forEach((x) => { x.onclick = () => { s.room = +x.dataset.room; ask1(); }; });
  $("amt").value = s.amt; $("amt").oninput = () => { s.amt = $("amt").value; ask1(); };
  $("attestBox").onchange = () => { $("attestOk").disabled = !$("attestBox").checked; };
  $("attestClose").onclick = () => $("attestDlg").close("");
  $("attestDlg").onclick = (e) => { if (e.target === $("attestDlg")) $("attestDlg").close(""); };
  draw(); dispatchEvent(new Event("eip6963:requestProvider"));
  // No answer, or a server that doesn't know Borrow yet, means closed.
  api({ ask: "status" }).then((x) => { st = x && x.state && x.feeBps ? x : null; }, () => {}).then(() => { st ||= { state: "off", feeBps: 15, min: 10, max: 5000 }; ask1(); });
})();
