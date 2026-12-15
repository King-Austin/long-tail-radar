# Research & Hackathon Feedback: `long-tail-radar` vs. `content/`

## 1. Current State of `long-tail-radar`
- **Purpose & Track**: A Solana long-tail token discovery and risk-filtering dashboard built for the Superteam Earn x CoinGecko "Long Tail" hackathon (**Analytics, Data & Media** track), with no wallet connect, no trading, and no login wall ([CLAUDE.md](file:///c:/Users/kingaustin/Downloads/long-tail-radar/CLAUDE.md)).
- **Stack**: Next.js 14 App Router, TypeScript, Tailwind CSS, Postgres + Prisma 5 ([prisma/schema.prisma](file:///c:/Users/kingaustin/Downloads/long-tail-radar/prisma/schema.prisma)), and `lightweight-charts` ([package.json](file:///c:/Users/kingaustin/Downloads/long-tail-radar/package.json)).
- **API Key & Security**: Server-side only via `COINGECKO_API_KEY` ([.env.example](file:///c:/Users/kingaustin/Downloads/long-tail-radar/.env.example), [lib/coingecko.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/coingecko.ts)), sent in `x-cg-pro-api-key` to `https://pro-api.coingecko.com/api/v3/onchain` with TTL caching and stale-on-429 fallback.
- **Current Features**:
  - **Radar Table** ([app/radar/page.tsx](file:///c:/Users/kingaustin/Downloads/long-tail-radar/app/radar/page.tsx), [app/api/radar/route.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/app/api/radar/route.ts), [components/RadarTable.tsx](file:///c:/Users/kingaustin/Downloads/long-tail-radar/components/RadarTable.tsx)): Trending pools, New pools, Top pools, and Watchlist tabs; filters (min liquidity, volume 24h, pool age, DEX); 60s polling; deduped by token address.
  - **Token Detail** ([app/token/[address]/page.tsx](file:///c:/Users/kingaustin/Downloads/long-tail-radar/app/token/[address]/page.tsx), [app/api/token/[address]/route.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/app/api/token/[address]/route.ts)): OHLCV candles ([components/PriceChart.tsx](file:///c:/Users/kingaustin/Downloads/long-tail-radar/components/PriceChart.tsx)), recent trades, top pools, and watchlist persistence ([app/api/watchlist/route.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/app/api/watchlist/route.ts)).
  - **Scoring & Analytics**:
    - [lib/risk.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/risk.ts): Transparent 0–100 risk score (liquidity 40, volume consistency 30, pool age 15, price stability 15).
    - [lib/spike.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/spike.ts): Volume spike detector (`SPIKE_THRESHOLD = 3`, 1h vs 24h hourly average).
    - **Ported from `long-tail-builder-kit` (`trading-screener` recipe)**: [lib/safety.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/safety.ts), [lib/smartMoney.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/smartMoney.ts), and [lib/decision.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/decision.ts).

---

## 2. Key Patterns & Analysis Features in `content/`
- **Hackathon Boilerplate** (`c:\Users\kingaustin\Downloads\content\hackathon-kits\long-tail-builder-kit\`):
  - Static site + Node proxy (`dev/server.mjs`, `site/.herenow/proxy.json`) forwarding `/api/cg/<path>` with `COINGECKO_API_KEY` server-side.
  - Four reference recipes: `consumer-wallet`, `market-agent`, `trading-screener`, and `rwa-analytics`.
  - **Explicit Rule**: `long-tail-builder-kit/README.md` warns: *"Reskinned recipes won't be considered for prizes, so build your own idea."*
- **High-Value Analysis Features in `content/`**:
  1. **Live `OnchainTrade` WebSocket / 5s Trade Tape** (`rwa-analytics/README.md`, `coingecko-jev/README.md`): Real-time trade streaming (`wss://stream.coingecko.com/v1`, `OnchainTrade` channel — included in the Analyst plan) to compute live buy/sell pressure.
  2. **Megafilter Pool Discovery** (`build-honeypot-checker/README.md`): Uses CoinGecko's Megafilter endpoint to filter/sort pools across DEXes, liquidity, FDV, and honeypot/authority flags server-side in one call.
  3. **Wash-Trade / Momentum / Rug-Risk Classification** (`coingecko-jev/README.md`): Classifies trending tokens (momentum, rug risk, wash-like activity) and profiles top holders/traders.
  4. **Stablecoin / Peg Deviation Monitoring** (`stablecoin-depeg-risk-detection/README.md`): Tracks peg deviations via `/simple/price` or `CGSimplePrice` WebSocket.

---

## 3. Concrete Recommendations for `long-tail-radar`
Because `long-tail-radar` already ported `safety.ts`, `smartMoney.ts`, and `decision.ts` from `trading-screener`, **differentiation is critical** so it doesn't look like a `trading-screener` reskin:

1. **Lead with "Radar + Risk Math + Volume Spikes", not "Buy/Watch/Avoid"**: Keep `long-tail-radar`'s core identity as a **Solana Long-Tail Discovery & Risk Analytics** tool (show the transparent math in [lib/risk.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/risk.ts) + [lib/spike.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/spike.ts)), and present `safety.ts` / `smartMoney.ts` as supporting **On-Chain Due Diligence** panels on `/token/[address]`.
2. **Add Live `OnchainTrade` WebSocket Tape (Analyst Plan Advantage)** on `/token/[address]`: [CLAUDE.md](file:///c:/Users/kingaustin/Downloads/long-tail-radar/CLAUDE.md) notes your Analyst key includes WebSocket (`wss://stream.coingecko.com/v1`). Streaming live `OnchainTrade` events (with a 5s polling fallback) and a real-time **Buy vs. Sell Pressure** bar immediately sets it apart from static REST dashboards.
3. **Add Wash-Trading / Organic Volume Ratio**: Extend [lib/spike.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/spike.ts) or [lib/risk.ts](file:///c:/Users/kingaustin/Downloads/long-tail-radar/lib/risk.ts) with a **Buy/Sell Txn Imbalance & Volume-to-Liquidity Anomaly** indicator (inspired by `coingecko-jev`) to flag wash-like volume spikes vs. organic accumulation.
4. **Verify End-to-End Live**: Per [CLAUDE.md](file:///c:/Users/kingaustin/Downloads/long-tail-radar/CLAUDE.md), `long-tail-radar` still needs `npm install`, `npx prisma generate && npx prisma db push`, live API verification, and Vercel deployment before submission.
