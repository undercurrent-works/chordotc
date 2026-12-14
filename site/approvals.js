/* Your approvals (Chord OTC, Arc): lists token allowances a wallet has left open to any Chord OTC contract
 * (v2.1 today, plus the retired v2 and v1) and revokes any of them with approve(spender, 0).
 * Same idea as the "Your approvals" panel on Reef, Nodal and Handshake. Read-only until you press Revoke;
 * nothing here ever approves anything.
 *
 * window.ChordApprovals.mount(el, { ethers, getReadProvider, getSigner, getAccount, tokens, spenders })
 *   tokens:   [{ address, symbol }]  (USDC plus the listed tokens)
 *   spenders: [{ address, label, note? }]
 */
(function () {
  "use strict";
  var CHUNK = 20, UNLIMITED = 1n << 200n;
  var ERC20 = ["function allowance(address,address) view returns (uint256)", "function approve(address,uint256) returns (bool)",
    "function decimals() view returns (uint8)"];
  var CSS = ".cha{margin:14px 18px 18px;border:1px solid var(--line-2);border-radius:12px;padding:14px 16px;font-size:13.5px}" +
    ".cha summary{cursor:pointer;font-weight:600;list-style:none;display:flex;align-items:center;gap:8px}.cha summary::-webkit-details-marker{display:none}" +
    ".cha summary::after{content:'\\25BE';margin-left:auto;opacity:.6}.cha[open] summary::after{transform:rotate(180deg)}" +
    ".cha p{margin:8px 0;color:var(--muted);line-height:1.5}" +
    ".cha .cha-go{margin-top:4px;padding:8px 14px;border-radius:999px;border:1px solid color-mix(in srgb,var(--gold) 55%,transparent);background:transparent;color:var(--gold);font:inherit;font-weight:600;cursor:pointer}" +
    ".cha .cha-go:disabled{opacity:.55;cursor:default}" +
    ".cha ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}" +
    ".cha li{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:10px 12px;border-radius:10px;background:var(--panel-2)}" +
    ".cha li b{font-weight:600}.cha li small{grid-column:1/-1;color:var(--gold-2);line-height:1.45}" +
    ".cha li .amt{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}.cha li .unl{color:var(--gold-2)}" +
    ".cha li button{padding:7px 12px;border-radius:999px;border:1px solid var(--line-2);background:transparent;color:var(--text);font:inherit;font-weight:600;cursor:pointer}" +
    ".cha li button:hover{border-color:var(--gold)}.cha li button:disabled{opacity:.6;cursor:default}" +
    ".cha .ok{color:var(--ok)}.cha .err{color:var(--bad)}";

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  async function inChunks(items, fn) {
    var out = [];
    for (var i = 0; i < items.length; i += CHUNK) out = out.concat(await Promise.all(items.slice(i, i + CHUNK).map(fn)));
    return out;
  }

  function mount(el, cfg) {
    if (!el || el.dataset.cha) return;
    el.dataset.cha = "1";
    if (!document.getElementById("cha-css")) { var st = document.createElement("style"); st.id = "cha-css"; st.textContent = CSS; document.head.appendChild(st); }
    el.innerHTML = '<details class="cha"><summary>Your approvals</summary>' +
      '<p>An approval can stay open after an offer is filled or cancelled, or from an older version of Chord. Check what is still open and revoke anything you don\'t need.</p>' +
      '<button type="button" class="cha-go">Check my approvals</button><div class="cha-out" aria-live="polite"></div></details>';
    var btn = el.querySelector(".cha-go"), out = el.querySelector(".cha-out");

    async function check() {
      var E = cfg.ethers || window.ethers, account = cfg.getAccount();
      if (!E) { out.innerHTML = '<p class="err">The page is still loading. Try again in a moment.</p>'; return; }
      if (!account) { out.innerHTML = '<p>Connect your wallet first, then check again.</p>'; return; }
      var ro = await Promise.resolve(cfg.getReadProvider()).catch(function () { return null; });
      if (!ro) { out.innerHTML = '<p class="err">Couldn\'t reach Arc. Try again in a moment.</p>'; return; }
      btn.disabled = true; btn.textContent = "Checking…"; out.innerHTML = "<p>Reading your allowances from Arc…</p>";
      try {
        var tokens = cfg.tokens, spenders = cfg.spenders, jobs = [];
        tokens.forEach(function (t) { spenders.forEach(function (s) { jobs.push({ t: t, s: s }); }); });
        var vals = await inChunks(jobs, function (j) {
          return new E.Contract(j.t.address, ERC20, ro).allowance(account, j.s.address).catch(function () { return 0n; });
        });
        var open = jobs.map(function (j, i) { return { t: j.t, s: j.s, v: vals[i] }; }).filter(function (r) { return r.v > 0n; });
        if (!open.length) { out.innerHTML = '<p class="ok">✓ No approvals left open to Chord. Checked ' + tokens.length + ' tokens against ' + spenders.length + ' Chord contracts.</p>'; return; }
        var decs = await inChunks(open, function (r) { return new E.Contract(r.t.address, ERC20, ro).decimals().then(Number).catch(function () { return 18; }); });
        out.innerHTML = '<ul>' + open.map(function (r, i) {
          var unl = r.v >= UNLIMITED;
          var amt = unl ? '<span class="amt unl">Unlimited</span>' : '<span class="amt">' + esc(Number(E.formatUnits(r.v, decs[i])).toLocaleString("en-US", { maximumFractionDigits: 6 })) + ' ' + esc(r.t.symbol) + '</span>';
          return '<li data-i="' + i + '"><div><b>' + esc(r.t.symbol) + '</b> → ' + esc(r.s.label) + amt + '</div><button type="button">Revoke</button>' +
            (r.s.note ? '<small>' + esc(r.s.note) + '</small>' : '') + '</li>';
        }).join("") + '</ul><p>Revoking sets the allowance to 0. It costs a little gas (paid in USDC on Arc) and never moves your tokens.</p>';
        out.querySelectorAll("li button").forEach(function (b) {
          b.onclick = async function () {
            var E = cfg.ethers || window.ethers, r = open[Number(b.parentNode.dataset.i)], signer = await Promise.resolve(cfg.getSigner()).catch(function () { return null; });
            if (!signer) { b.textContent = "Connect wallet"; return; }
            b.disabled = true; b.textContent = "Confirm in wallet…";
            try {
              var tx = await new E.Contract(r.t.address, ERC20, signer).approve(r.s.address, 0);
              b.textContent = "Revoking…"; await tx.wait();
              b.textContent = "Revoked ✓"; b.style.borderColor = "var(--ok)";
            } catch (e) { b.disabled = false; b.textContent = "Revoke"; }
          };
        });
      } catch (e) {
        out.innerHTML = '<p class="err">Couldn\'t finish the check (' + esc((e && (e.shortMessage || e.message)) || "network error").slice(0, 120) + '). Try again in a moment.</p>';
      } finally { btn.disabled = false; btn.textContent = "Check again"; }
    }
    btn.onclick = check;
  }
  window.ChordApprovals = { mount: mount };
})();
