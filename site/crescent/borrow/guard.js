// Crescent Borrow's own check. Circle's kit builds each transaction and Circle signs the loan inside it. Before a wallet is
// ever asked, this file opens the transaction and refuses it unless it does what the page says and nothing more:
// it goes through Arc's or Circle's own contract, sends no extra USDC, approves no more than shown, touches only this person's
// loan, pays out only to this person apart from the fee shown, and takes back any permission it gives. Anything it doesn't
// know, it refuses: a loan that can't be opened is better than one that isn't what it says.

export const C = {
  batch: "0x522faf9a91c41c443c66765030741e4aace147d0",   // Arc's Multicall3From: several steps, one signature, all or nothing
  adapter: "0x7fb8c7260b63934d8da38af902f87ae6e284a845", // Circle's contract that carries out a loan step
  morpho: "0x34cd04070dd72b14e241112f6d83812df5af7fcd",  // Morpho, where the bitcoin and the loan are kept
  usdc: "0x3600000000000000000000000000000000000000",
  cirbtc: "0x171a4217b86a807a64eb94757db6849fb4bdbaa0",
  oracle: "0x2aa87ff48933ce6aba240bee916fc2e6ec1e51ab",
};
export const ABI = [
  "struct Call { address target; bool allowFailure; bytes callData; }",
  "function aggregate3(Call[] calls) payable",
  "struct Step { address target; bytes data; uint256 value; address tokenIn; uint256 amountToApprove; address tokenOut; uint256 minTokenOut; }",
  "struct Out { address token; address beneficiary; }",
  "struct Exec { Step[] instructions; Out[] tokens; uint256 execId; uint256 deadline; bytes metadata; }",
  "struct In { uint8 permitType; address token; uint256 amount; bytes permitCalldata; }",
  "function execute(Exec params, In[] tokenInputs, bytes signature) payable",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function setAuthorization(address authorized, bool newIsAuthorized)",
];
// Morpho's functions, and where in each one the amount, the loan's owner and the receiver are (counted in 32-byte words).
const M = {
  "0x50d8cd4b": { name: "borrow", who: [7, 8] },
  "0x238d6579": { name: "supply", who: [6] },
  "0x20b76e81": { name: "repay", who: [7] },
  "0x8720316d": { name: "withdraw", who: [6, 7] },
};
const ALLOWED = { borrow: ["supply", "borrow"], repay: ["repay"], add: ["supply"], close: ["repay", "withdraw"] };
const low = (x) => String(x || "").toLowerCase();

// want: { kind, me, usdc: most USDC it may take, btc: most bitcoin it may take, borrow: exact USDC borrowed, fee: most it may cost }. Returns null, or what's wrong.
export function problem(tx, want, kit) {
  const abi = kit.abi || (kit.abi = kit.parseAbi(ABI)), open = (data) => { try { return kit.decodeFunctionData({ abi, data }); } catch { return null; } };
  const me = low(want.me), most = { [C.usdc]: want.usdc || 0n, [C.cirbtc]: want.btc || 0n };
  if (!tx || low(tx.from) !== me) return "another wallet";
  let value; try { value = BigInt(tx.value ?? 0); } catch { return "unreadable amount"; }
  if (value !== 0n) return "it sends extra USDC";
  let steps;
  if (low(tx.to) === C.batch) {
    const d = open(tx.data); if (!d || d.functionName !== "aggregate3") return "unknown batch";
    if (d.args[0].some((c) => c.allowFailure)) return "a step may fail";
    steps = d.args[0].map((c) => ({ to: low(c.target), data: c.callData }));
  } else steps = [{ to: low(tx.to), data: tx.data }];

  let ran = 0, given = false;
  for (const x of steps) {
    const d = open(x.data); if (!d) return "unknown step";
    if (d.functionName === "approve") {
      if (!(x.to in most) || low(d.args[0]) !== C.adapter) return "unknown approval";
      if (d.args[1] > most[x.to]) return "it approves more than shown";
    } else if (d.functionName === "setAuthorization") {
      if (x.to !== C.morpho || low(d.args[0]) !== C.adapter) return "unknown permission";
      given = d.args[1];
    } else if (d.functionName === "execute") {
      if (x.to !== C.adapter) return "unknown contract";
      const bad = inside(d.args[0], d.args[1], want, me, most); if (bad) return bad;
      ran++;
    } else return "unknown step";
  }
  if (given) return "it leaves a permission open";
  if (ran > 1 || (!ran && steps.some((x) => x.to === C.morpho))) return "unknown steps";
  return null;
}

function inside(p, inputs, want, me, most) {
  const took = { [C.usdc]: 0n, [C.cirbtc]: 0n };
  for (const i of inputs) { const t = low(i.token); if (!(t in took)) return "an unknown token"; took[t] += i.amount; }
  for (const t in took) if (took[t] > most[t]) return "it takes more than shown";
  if (p.tokens.some((t) => low(t.beneficiary) !== me)) return "it pays someone else";
  const done = {}; let fee = 0n;
  for (const s of p.instructions) {
    if (s.value !== 0n) return "it sends extra USDC";
    const w = (n) => s.data.slice(10 + n * 64, 74 + n * 64).toLowerCase();
    if (low(s.target) === C.usdc && s.data.slice(0, 10).toLowerCase() === "0xa9059cbb") { // the fee, paid out of the loan
      if ("0x" + w(0).slice(24) !== me) fee += BigInt("0x" + w(1));
      if (fee > (want.fee || 0n)) return "the fee is higher than shown";
      continue;
    }
    if (low(s.target) !== C.morpho) return `a contract Crescent doesn't know (${low(s.target)})`;
    const m = M[s.data.slice(0, 10).toLowerCase()];
    if (!m || !ALLOWED[want.kind].includes(m.name) || done[m.name] !== undefined) return "a different loan step";
    if (w(0).slice(24) !== C.usdc.slice(2) || w(1).slice(24) !== C.cirbtc.slice(2) || w(2).slice(24) !== C.oracle.slice(2)) return "another market";
    // The loan's owner must be this wallet. A payout may first go to Circle's contract, which then has to hand it to this wallet.
    if ("0x" + w(m.who[0]).slice(24) !== me) return "someone else's loan";
    if (m.who[1] && ![me, C.adapter].includes("0x" + w(m.who[1]).slice(24))) return "it pays someone else";
    done[m.name] = BigInt("0x" + w(5));
  }
  if (want.kind === "borrow" && done.borrow !== want.borrow) return "a different loan amount";
  if (!ALLOWED[want.kind].every((n) => done[n] !== undefined)) return "a step is missing";
  const pays = (t) => p.tokens.some((x) => low(x.token) === t);
  if (want.kind === "borrow" && !pays(C.usdc)) return "it doesn't pay out the loan";
  if (want.kind === "close" && !pays(C.cirbtc)) return "it doesn't return the bitcoin";
  return null;
}

// A wallet wrapper for the kit. It can ask the wallet for one thing only: a transaction that passed the check above.
// Reading the chain goes to Arc directly, and every other kind of signature is refused. The kit rewords errors on the way back,
// so what really happened is kept in log: stopped (by the check), denied (by the person) or hash (sent).
export function guarded(wallet, me, rpc, want, kit, log, sent) {
  return {
    request: async ({ method, params = [] }) => {
      if (method === "eth_accounts" || method === "eth_requestAccounts") return [me];
      if (method === "eth_chainId" || method === "wallet_switchEthereumChain") return wallet.request({ method, params });
      if (method === "eth_sendTransaction") {
        const bad = problem(params[0], want, kit);
        if (bad) { log.stopped = `Crescent stopped this before your wallet saw it: ${bad}. Nothing was sent.`; throw new Error(log.stopped); }
        try { log.hash = await wallet.request({ method, params }); } catch (e) { log.denied = e && (e.code === 4001 || /reject|denied|cancel/i.test(e.message || "")); throw e; }
        sent(); return log.hash;
      }
      if (/^(eth_sign|personal_|wallet_|eth_sendRaw)/.test(method)) throw Object.assign(new Error(`The method "${method}" is not supported`), { code: -32601 });
      return rpc(method, params);
    },
    on() {}, removeListener() {},
  };
}
