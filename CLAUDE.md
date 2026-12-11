# CLAUDE.md — Long Tail Radar

Read this file first before you write any code in this repo. It is the handoff from Muse (the agent that planned and scaffolded this project) to the next agent, for example Claude, who will build it to completion.

## 1. Project in one paragraph

Long Tail Radar is a live dashboard that finds Solana long-tail tokens early and flags the risky ones, using CoinGecko onchain data. It is King's entry for the Superteam Earn x CoinGecko "Long Tail" hackathon, Analytics track. One screen, three jobs: discover new and trending Solana pools, filter risk in plain language, and track a short watchlist live. No wallet connect. No trading. No login wall. A judge must be able to open the live link and test it in 30 seconds.

- Owner: King, Nworah Ebuka Augustus, Ebuka Nworah, nworahebuka.a@gmail.com, GitHub @King-Austin, X @Kingaustin360, Superteam profile https://superteam.fun/talent/king-austin/
- Repo: https://github.com/King-Austin/long-tail-radar, public, branch `main`
- Sister project (Project 2, separate repo): Spike Alerts Web App, Consumer Apps track, https://github.com/King-Austin/spike-alerts, empty until 11 Dec. Do not mix the two repos.
- Stack: Next.js 14 App Router, TypeScript, Tailwind CSS, Postgres + Prisma, Vercel. Backend logic in Next.js Route Handlers, server-side CoinGecko calls only.

## 2. Hackathon facts, verified

- Build window: 1 to 15 Dec 2026.
- Submission deadline: 15 Dec 2026, 23:59 UTC, that is 16 Dec, 00:59 WAT.
- Results: 22 Dec 2026.
- Listing: https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data, "Long Tail: Analytics, Data & Media with CoinGecko Data" by CoinGecko, $27,310 for the Analytics track (1st $10,925, 2nd $5,462, 3rd $2,731, 4th-5th $1,366 each, 6th-10th $1,092 each), 30 submissions so far as of 2 Dec 2026.
- Total hackathon: $25,000 USDC plus API plans valued at $84,240, 20 winners, 4 tracks (Analytics, AI Agents, Trading, Consumer Apps), each track $27,310.
- Submission requires: public GitHub repo, demo video max 3 minutes, live URL, project name, role of CoinGecko API, how the project uses Solana, team names on X.
- API key: free CoinGecko Analyst plan until 31 Dec 2026, normally $129/month. Claim cutoff 12 Dec 2026. Already claimed 2 Dec, key arrived by email 2 Dec 17:56 WAT from Brian Lee, brian.lee@coingecko.com. Analyst plan, REST and WebSocket included, webhooks NOT included. Do not ask for a new key. Do not email support unless the key returns 401/403 or a rate-limit problem cannot be fixed with caching.

## 3. Status as of 2 Dec 2026, 19:34 WAT

Done:
- Track locked: Analytics only.
- Superteam Earn registration done, signed in as nworahebuka.a@gmail.com.
- CoinGecko API access form submitted for Analytics only, key arrived.
- API key tested 2 Dec: ping, trending pools, new pools, top pools, token price, token detail, and search pools on Solana all returned 200. The key works. The key value is NOT in this repo, NOT in any doc, and must never be committed, pasted in chat, or logged. King copies it himself from his inbox into an env var.
- Scaffold built and pushed to this repo, commit ed020b6404c4f5492f2ca350d48fbfdb13e96086, 26 files. See section 7 for the file map.
- Competition notes and full MVP scope are in Muse's workspace, not in this repo. The scope is the source of truth for features, risk bands, and endpoints. If you need it, ask King for `long-tail-radar-mvp-scope.md`.

Not done, this is your job:
- Core API layer is scaffolded, not yet run end to end on live data with the real key.
- Radar table UI is scaffolded, not yet tested against live CoinGecko data.
- Token detail, chart, trades, risk score display, and watchlist persistence are scaffolded, not yet verified live.
- No live deployment yet. No demo video. No submission.
- Prisma client generation failed in the scaffold VM (ECONNRESET while downloading the Prisma query-engine binary). The schema is valid Prisma 5. Run `npm install`, then `npx prisma generate` and `npx prisma db push` on a machine with a stable connection, or let Vercel run them at build time.

King's other deadlines, do not ignore them:
- micro1 Sr. Full-Stack AI interview, desktop only, expires about 01:46 WAT Fri 4 Dec 2026. King does this on his laptop first.
- MTN Leaply screening, nominally due before Thu 3 Dec 2026, but King does not have NYSC yet, so it is likely ineligible this cycle. Do not spend build time on it.
- Cybersecurity sprint, daily 09:00 to 12:00 WAT Mon to Sat, 2 Dec 2026 to 9 Feb 2027. Build in afternoons and evenings.

## 4. Rules, do not break them

- Tailor nothing from invented experience. Use only King's real experience if you touch a CV or bio. Never claim CUDA, Triton, SIEM, or pentest hands-on experience he does not have.
- Never commit the CoinGecko API key, a Telegram bot token, a database password, or any `.env` file. Use `.env.example` with placeholders only. Server-side CoinGecko calls only, header `x-cg-pro-api-key`, never from client code.
- No em dashes in user-facing copy or emails for King. Humanise copy, short plain sentences.
- No wallet connect, no swap, no trading, no paper trading, no AI chat, no email alerts, no holder analysis, no multi-chain. Those were cut on purpose. Solana only.
- Show "Data by CoinGecko" on the Radar and detail pages. Add the disclaimer "Research tool, not financial advice."
- Do not guess an HR email or a URL. Use only public links given in this file or in the scope.
- If a feature is not done by the freeze date, cut it. Do not miss 15 Dec trying to fix a nice-to-have.

## 5. How it works, the product logic

### Radar table
Tabs: Trending pools, New pools, Top pools, Watchlist.
Columns: Token (symbol, name, image), Price USD, Price change 1h / 24h, Liquidity USD, Market cap / FDV USD, Volume 24h, Volume spike, Pool age, DEX, Risk.
Sort by volume 24h, liquidity, price change, pool age. Search by symbol, name, or token address.
Filters: min liquidity $5k / $10k / $50k / $100k, min volume 24h $10k / $50k / $100k, pool age under 1h / under 24h / under 7 days, DEX All / Raydium / Orca / PumpSwap / Meteora, hide low liquidity on by default.
Pagination: 50 per page, dedupe by token address, keep only the top pool by liquidity per token.
Refresh: poll every 60 seconds, show "Updated X seconds ago".

### Token detail, route /token/[address]
Header: symbol, name, image, token address with copy button and Solscan link.
Stats: price, liquidity, market cap, FDV, volume 1h / 24h, txns buys / sells 24h, price change 1h / 6h / 24h.
Risk panel: score and plain reasons, see below.
Chart: OHLCV candles, timeframes 1m / 5m / 1h / 1d, from CoinGecko pool OHLCV. If not enough candle data, show "Not enough candle data yet", do not show an empty chart.
Recent trades: last 20 trades for the top pool, buy / sell, price, amount, time.
Top pools: list pools for this token sorted by liquidity, with DEX and liquidity.

### Risk score, transparent, 0 to 100, higher is safer
Show the math, do not hide it. Implemented in `lib/risk.ts`, pure function, unit test it if you can.
- Liquidity, 40 points: under $10k = 0, $10k to $50k = 20, $50k to $250k = 32, over $250k = 40.
- Volume consistency, 30 points: volume 24h / liquidity ratio. Under 0.1 = 5, 0.1 to 1 = 18, 1 to 5 = 30, over 10 = 15 and flag "volume looks inflated vs liquidity".
- Pool age, 15 points: under 1h = 0, 1h to 24h = 7, 1 to 7 days = 12, over 7 days = 15.
- Price stability, 15 points: absolute price change 24h. Over 80 percent = 0, 40 to 80 = 7, under 40 = 15.
- Labels: 70 to 100 = Lower risk, 40 to 69 = Medium risk, 0 to 39 = High risk.
- Flags, always shown: "Low liquidity", "New pool under 1h", "FDV is more than 20x liquidity", "Volume spike over 3x hourly average".

### Volume spike detector & organic volume check
For each pool, compare volume in the last 1h to the average hourly volume over the last 24h. Spike if ratio is 3x or more, show badge "3.4x spike". Sort option: "Spiking now". Implemented in `lib/spike.ts`, `SPIKE_THRESHOLD = 3`.
Also classifies `organicStatus` (`organic` | `wash_suspect` | `unknown`) using 1h volume-to-liquidity (>2x) and 1h buy/sell transaction balance (`0.85–1.18`), surfacing a `"Wash-like volume anomaly"` flag in `lib/risk.ts` when detected.

### Live trade tape & Buy/Sell pressure
Server-Sent Events (SSE) endpoint at `app/api/token/[address]/stream/route.ts` polls `getPoolTrades` every 5s server-side (keeping `COINGECKO_API_KEY` private) and streams trades to `components/LiveTradeTape.tsx` on `/token/[address]`, rendering a live **Buy vs. Sell Pressure** bar and recent trade tape.

### Watchlist, no login
Add / remove from Radar table and detail page. Persist in Postgres with an anonymous device id stored in a cookie, no wallet, no email. Watchlist tab shows price, change since added, liquidity and risk. Limit to 20 tokens.

## 6. CoinGecko endpoints and caching

Base for Analyst / Pro: https://pro-api.coingecko.com/api/v3/onchain
Base for Demo: https://api.coingecko.com/api/v3/onchain
Header: `x-cg-pro-api-key` for Pro, `x-cg-demo-api-key` for Demo. Use the claimed Analyst key first.

Test in this order, all already returned 200 on 2 Dec except OHLCV and trades which are in the scope and must be verified live:
1. GET /networks/solana/trending_pools
2. GET /networks/solana/new_pools
3. GET /networks/solana/pools
4. GET /simple/networks/solana/token_price/{addresses}
5. GET /networks/solana/tokens/{address}
6. GET /networks/solana/tokens/{token_address}/pools
7. GET /networks/solana/pools/{address}
8. GET /networks/solana/pools/{pool_address}/ohlcv/{timeframe}, timeframe day, hour, minute
9. GET /networks/solana/pools/{pool_address}/trades
10. GET /onchain/search/pools?query={symbol}&network=solana

Caching:
- Trending / new / top pools: cache 60 seconds.
- Token detail: cache 30 seconds.
- OHLCV: cache 5 minutes.
- Trades: cache 30 seconds.
- If CoinGecko returns 429, serve stale cache and show "Showing cached data from X ago", do not crash.

## 7. File map, as scaffolded

- `package.json` — Next.js 14.2.35, TypeScript, Tailwind, Prisma 5.22, lightweight-charts, Node 18+. Scripts: `dev`, `build` (prisma generate && next build), `start`, `db:generate`, `db:migrate`, `db:push`, `db:studio`.
- `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, `postcss.config.js`
- `.gitignore` — node_modules, .next, .env, .env.local. `.env.example` — COINGECKO_API_KEY, DATABASE_URL, NEXT_PUBLIC_APP_URL, placeholders only.
- `prisma/schema.prisma` — tokens, pools, pool_snapshots, watchlists, api_cache, as in the scope.
- `lib/coingecko.ts` — server-side Pro client, all 10 endpoints, TTLs, stale-on-429, key never logged.
- `lib/risk.ts` — transparent risk score, pure function.
- `lib/spike.ts` — volume spike detector.
- `lib/db.ts` — Prisma client singleton.
- `app/layout.tsx`, `app/globals.css`, `app/page.tsx` — Radar table.
- `app/token/[address]/page.tsx` — Token detail.
- `app/api/radar/route.ts`, `app/api/token/[address]/route.ts`, `app/api/watchlist/route.ts` — Route Handlers, server-side CoinGecko only. Radar dedupes by token, top pool by liquidity. Watchlist is anonymous device-id in a cookie, max 20.
- `components/RadarTable.tsx`, `TokenCard.tsx`, `RiskBadge.tsx`, `PriceChart.tsx` (lightweight-charts candlesticks), `WatchlistButton.tsx`
- `README.md` — one-liner, setup, env vars, CoinGecko role, Solana-only, deploy steps, disclaimer.
- This file, `CLAUDE.md` — the build sequence and handoff.

## 8. Data model

tokens: address TEXT PRIMARY KEY, symbol, name, image_url, decimals, coingecko_id, first_seen_at, updated_at.
pools: address TEXT PRIMARY KEY, token_address REFERENCES tokens(address), dex, base_token, quote_token, liquidity_usd, market_cap_usd, fdv_usd, price_usd, volume_24h, volume_1h, price_change_1h, price_change_24h, txns_24h_buys, txns_24h_sells, created_at, updated_at.
pool_snapshots: id, pool_address, volume_24h, liquidity_usd, price_usd, captured_at. Used for spike detection and sparkline. Keep 48 hours, prune older rows.
watchlists: id, device_id, token_address, pool_address, added_price_usd, created_at. UNIQUE(device_id, token_address).
api_cache: cache_key TEXT PRIMARY KEY, payload JSONB, fetched_at, expires_at.

## 9. Development sequence, do it in this order

This is the order King and Muse agreed. Do not build the detail page before the API layer works. Do not add nice-to-haves before the freeze.

### Step 0 — Setup, before 4 Dec
1. Clone this repo. Run `npm install`, then `npx prisma generate`, then `npx prisma db push`.
2. Copy `.env.example` to `.env.local`. Ask King for the CoinGecko API key from his inbox (Brian Lee email, 2 Dec 17:56 WAT) and a Postgres DATABASE_URL (Neon or Supabase free tier). Put them in `.env.local` only. Never commit `.env.local`.
3. Run `npm run dev`. Verify the Radar page loads without a key error. If Prisma generate fails, retry on a stable connection, do not rewrite the schema to work around it.
4. Test the 10 endpoints in section 6 with the real key. Log which ones work, their response shape, and any rate-limit headers. Fix `lib/coingecko.ts` if a field name differs. Do not change the risk bands.

### Step 1 — Core API layer, 4 Dec
1. Finish `lib/coingecko.ts`: retry, timeout, cache, stale-on-429.
2. Finish Prisma schema and migrations. Verify watchlist insert, read, and delete work locally.
3. Finish `app/api/radar/route.ts`: trending, new, top, with filters, search, sort, pagination, dedupe.
4. Verify with curl or a browser: `/api/radar?tab=trending` returns real Solana pools in under 3 seconds.

### Step 2 — Radar table, 5 to 6 Dec
1. Finish `app/page.tsx` and `components/RadarTable.tsx`: tabs, columns, sort, search, filters, 50 per page.
2. Add the spike badge and RiskBadge to every row.
3. Add "Updated X seconds ago" and "Data by CoinGecko".
4. Test on mobile width. Loading and empty states must work, no blank screen on a slow API call.

### Step 3 — Token detail, 7 Dec
1. Finish `app/token/[address]/page.tsx` and `app/api/token/[address]/route.ts`.
2. Finish `components/PriceChart.tsx` with OHLCV, timeframes 1m / 5m / 1h / 1d.
3. Finish recent trades, top pools, risk panel with the formula shown.
4. Test with a real token address, for example SOL: So11111111111111111111111111111111111111112. Verify price, liquidity, chart, and trades match CoinGecko.

### Step 4 — Risk, spike, watchlist, 8 Dec
1. Finish `lib/risk.ts` and `lib/spike.ts` if not already done. Unit test the risk bands with known values.
2. Finish `app/api/watchlist/route.ts` and `components/WatchlistButton.tsx`. Verify a token persists after refresh, and the 20 token limit is enforced.
3. Add the "Spiking now" sort.

### Step 5 — Polish, 9 Dec
1. Polish UI, mobile, loading and empty states, copy buttons, Solscan links.
2. Add the disclaimer and CoinGecko attribution.
3. Write the README: setup, env vars, live link placeholder, screenshots if you have them.
4. No new features after this step.

### Step 6 — Deploy and freeze, 10 Dec
1. Deploy to Vercel. Set COINGECKO_API_KEY and DATABASE_URL in Vercel env vars, never in code.
2. End to end test on the live link from a fresh browser, no login. Radar must load trending Solana pools in under 3 seconds on a normal connection.
3. Fix bugs only. Freeze features. This is the Dec 10 deadline King named.
4. Confirm the Analyst key is claimed before the 12 Dec cutoff. It already is, just do not let it expire or leak.

### Step 7 — Polish and API check, 11 to 12 Dec
1. Stabilise UI, fix any live bugs found on 10 Dec.
2. Do NOT start Spike Alerts until Radar is frozen. Spike Alerts is a separate repo, https://github.com/King-Austin/spike-alerts, Consumer Apps track, build 11 to 12 Dec, web app, no Telegram. Its scope is in Muse's workspace, ask King for `spike-alerts-bot-mvp-scope.md` if you need it. It reuses `lib/coingecko.ts`, `lib/risk.ts`, and `lib/spike.ts` from this repo.
3. If Spike Alerts is not working cleanly by end of 12 Dec, its fallback is SafeScore, a single page paste-an-address risk checker. Do not miss 15 Dec for it.

### Step 8 — Demo video and repo cleanup, 13 to 14 Dec
1. Record a 2 to 3 minute demo video, Loom or YouTube. Script:
   - 0:00 to 0:30 Problem: show a Solana token pumping with no clear liquidity view, say what Long Tail Radar does in one sentence.
   - 0:30 to 1:30 Live demo: filter Radar by min liquidity $50k and volume spike, find 3 candidates, open one.
   - 1:30 to 2:15 Detail: show price, liquidity, FDV, chart, trades, and risk score with reasons, all driven by CoinGecko.
   - 2:15 to 2:45 Watchlist: add the token, show it in Watchlist, show refresh updating live.
   - 2:45 to 3:00 Close: live URL, GitHub link, "Built on Solana, powered by CoinGecko API".
2. Clean the public repo and README. Test the live link from a fresh browser.
3. Record the Spike Alerts demo video separately, same max 3 minutes.

### Step 9 — Submit, 15 Dec
Submit on Superteam Earn well before 23:59 UTC, for Radar to the Analytics listing, and for Spike Alerts to the Consumer Apps listing. Each submission needs:
- Live URL, deployed and working without login.
- Public GitHub repo, clean README with setup, env vars, live link, screenshots.
- Demo video max 3 minutes.
- Project name: Long Tail Radar.
- Role of CoinGecko API: all market, pool, price, OHLCV, and trade data comes from CoinGecko Onchain API.
- How it uses Solana: every pool is filtered to Solana network, DEXes on Solana, token addresses are Solana mint addresses.
- Team names on X: @Kingaustin360.
- Credit: "Data by CoinGecko".

## 10. Definition of done

- Live link opens without login and loads trending Solana pools in under 3 seconds.
- Filters, search, and sort all work on live data.
- One token detail page shows correct price, liquidity, chart, and trades for that token.
- Risk score shows a number and at least one plain reason for every token.
- Watchlist persists after refresh.
- README explains setup and CoinGecko role, repo is public, demo video is under 3 minutes.

## 11. Risks and how to handle them

- CoinGecko 429 rate limit: mitigate with 60s cache, stale cache fallback, batch token price calls. Do not poll faster than the plan.
- Solana token spam and duplicate pools: mitigate by dedupe per token, top pool by liquidity only.
- New pools with no market cap: show FDV as "n/a" and flag High risk, do not crash.
- Chart gaps for very new pools: show "Not enough candle data yet" instead of an empty chart.
- Time pressure from micro1 and MTN: scope is cut to Radar plus detail plus watchlist only, no trading or AI.

## 12. If you get stuck

- If an endpoint returns a different field name than the scaffold expects, read the live response, fix the client, and note the change in the README.
- If Prisma generate fails, retry on a stable connection first. Do not switch the database or the ORM without asking King.
- If the live deploy fails, check Vercel env vars first, then the build log, then the API route logs. The key must be in Vercel, not in code.
- If you are unsure about a product decision, choose the simpler, more transparent option. A judge who understands the product in 30 seconds beats a clever feature they cannot test.

Good luck. Build it clean, ship it on time, and make the demo show real data.
