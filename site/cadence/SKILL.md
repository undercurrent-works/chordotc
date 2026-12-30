---
name: cadence
description: Live data and safe actions on Circle's Arc mainnet through the Cadence MCP server — wallet balances, swap quotes, Riptide price gaps and rug alarms, Crescent payment links, token code checks, and Chord OTC offers with unsigned transactions for the user to sign. Use whenever the user asks about Arc tokens, wallets, prices, payments or OTC trades.
---

# Cadence: Arc mainnet for agents

Cadence is a remote MCP server at `https://mcp.chordotc.com/mcp` (streamable HTTP, no account or API key).
Every free tool only reads, builds a link, or prepares an unsigned transaction. Nothing is ever signed or sent
for the user.

## Connect

If the Cadence tools are not available yet, add the server using your client's own method, for example:

- Claude Code: `claude mcp add --transport http cadence https://mcp.chordotc.com/mcp`
- Cursor, VS Code and most MCP apps: add `{"mcpServers":{"cadence":{"url":"https://mcp.chordotc.com/mcp"}}}`
  to the MCP config
- Claude (web, desktop, phone): the user adds it under Settings → Connectors → Add custom connector

Then list the tools to confirm the connection. If you cannot add a server yourself, tell the user the step for
their app instead of guessing.

## Which tool for which question

| The user asks | Tool |
|---|---|
| What's in wallet 0x…? | `arc_balances` |
| What would N USDC of a token cost, or what would selling N tokens return? | `arc_quote` (best route across Arc's exchanges, with pool fees and slippage; may include a link where the user can do the swap from their own wallet) |
| Are Arc prices out of line with the wider market? | `riptide_latest` |
| Any rugs, crashes or pulled liquidity? | `riptide_rug_alarms` |
| Is this token safe to touch? | `chord_token_check` (upgradeable, mint, pause, blocklist, tax powers, live transfer tax) |
| I want to get paid N USDC | `crescent_payment_link`, then `crescent_check_payment` to confirm it arrived |
| What can I buy or sell OTC? | `chord_offers`, then `chord_offer` for one in detail |
| How busy is Chord OTC? | `chord_stats` |
| Make, fill or cancel an OTC offer | `chord_prepare` (see the rules below) |

## Rules

1. **Never ask for a private key, seed phrase or password.** Cadence never needs them. If the user offers one,
   tell them not to share it.
2. **Chord trades need the user's own signature.** `chord_prepare` returns unsigned transactions in order (an
   approval first when needed) with a plain-English summary. Show the summary and amounts, and tell the user to
   check them in their own wallet before signing. Do not submit transactions yourself.
3. **Ask about eligibility, never assume it.** Before `chord_prepare` with `create` or `fill`, ask the user to
   confirm they are not a US or UK person and are not in, or ordinarily resident in, the US, the UK,
   mainland China, Cuba, Iran, North Korea or Syria. Only then pass `eligibility_confirmed: true`. If they can't confirm, don't prepare the
   trade. Cancelling their own offers is always allowed.
4. **Go by address, not name.** Arc has look-alike tokens using real names. Trust the addresses Cadence returns
   for listed tokens; for anything else, run `chord_token_check` first and mention what it finds.
5. **Paid tools need a yes.** `pro_wallet_report` and `pro_token_report` cost $0.005 USDC each via x402, on Arc or Base. Use
   the free tools unless the user asks for the deeper report, and say the price before paying.
6. **Data can be stale or wrong.** Quotes move, alarms can misfire, and nothing here is financial advice. Say
   when a figure is a live quote and suggest checking before a large trade.

## Good answers

- Lead with the number or the yes/no, then one line of context (pool fee, slippage, offer expiry).
- For quotes on larger sizes, compare the Uniswap quote with open Chord offers: Chord fills at one fixed price
  with no slippage, so it can be better for size.
- Link the user to the page that shows the same thing: `https://chordotc.com/desk/` for offers,
  `https://chordotc.com/riptide/` for gaps and alarms, the Crescent link itself for payments.
