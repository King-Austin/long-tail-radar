# Long Tail Radar

A live dashboard that finds Solana long-tail tokens early and flags the risky ones, using CoinGecko onchain data.

Built for the CoinGecko x Superteam **Long Tail** hackathon, Analytics track. Submission deadline: 15 Dec 2026, 23:59 UTC. Results: 22 Dec 2026.

Live link: https://long-tail-radar-seven.vercel.app

## What it does

1. **Discover** new, trending, and top Solana pools in one table, with a live **Market Pulse** strip and 1-click analytical lenses (`Safe spikes`, `Fresh & liquid`, `Thin-market alerts`).
2. **Filter risk in plain language** with a transparent 0-100 score. Liquidity 40, volume consistency 30, pool age 15, price stability 15. The math and triggered flags are shown on the page, not hidden.
3. **Track a short watchlist** with no login, no wallet, and no email. Add up to 20 tokens and see `% change since added`, stored in Postgres by an anonymous device id (with `localStorage` fallback).
4. **Spot volume spikes & order flow**: 1h volume vs the 24h average hourly volume (flagged at 3x+), 24h buy/sell pressure bar, average trade size, and one-click CSV export.

No wallet connect. No trading. No AI chat. No holder analysis. A judge can open the link and test it in 30 seconds.

## Tech stack

- Next.js 14 App Router, TypeScript, Tailwind CSS
- Postgres + Prisma (Neon or Supabase free tier, or Railway Postgres)
- Vercel for hosting
- lightweight-charts for OHLCV candles
- CoinGecko Onchain API, server-side only

## Role of the CoinGecko API

All market, pool, price, OHLCV, and trade data comes from the CoinGecko Onchain API (Pro / Analyst base: `https://pro-api.coingecko.com/api/v3/onchain`).

Endpoints used:

- `GET /networks/solana/trending_pools`
- `GET /networks/solana/new_pools`
- `GET /networks/solana/pools`
- `GET /simple/networks/solana/token_price/{addresses}`
- `GET /networks/solana/tokens/{address}`
- `GET /networks/solana/tokens/{token_address}/pools`
- `GET /networks/solana/pools/{address}`
- `GET /networks/solana/pools/{pool_address}/ohlcv/{timeframe}`
- `GET /networks/solana/pools/{pool_address}/trades`
- `GET /onchain/search/pools?query={symbol}&network=solana`

Caching: trending / new / top pools 60s, token detail 30s, OHLCV 5 min, trades 30s. On a 429 the API serves stale cache and shows "Showing cached data" instead of crashing.

## How it uses Solana

Every pool is filtered to the Solana network. DEXes are Solana DEXes (Raydium, Orca, PumpSwap, Meteora). Token addresses are Solana mint addresses.

## Setup

```bash
cp .env.example .env.local
# Fill in COINGECKO_API_KEY and DATABASE_URL in .env.local
npm install
npx prisma db push
npm run dev
```

Open http://localhost:3000

### Environment variables

| Name | Description |
| --- | --- |
| `COINGECKO_API_KEY` | CoinGecko Analyst / Pro API key. Server-side only. Never commit it. |
| `DATABASE_URL` | Postgres connection string. |
| `NEXT_PUBLIC_APP_URL` | Public URL of the deployed app. |

Never put the CoinGecko key in client code, in a public repo, or in chat. If a key leaks, rotate it in CoinGecko.

## Deploy

```bash
npx prisma db push
npm run build
```

Deploy to Vercel, set `COINGECKO_API_KEY` and `DATABASE_URL` in the Vercel dashboard, and set the live URL in this README.

## Project structure

- `app/page.tsx` - Radar table
- `app/token/[address]/page.tsx` - Token detail
- `app/api/radar/route.ts` - trending / new / top, with filters
- `app/api/token/[address]/route.ts` - token + pools + trades + OHLCV
- `app/api/watchlist/route.ts` - GET / POST / DELETE
- `lib/coingecko.ts` - CoinGecko client, headers, retry, cache
- `lib/risk.ts` - transparent risk score, pure function
- `lib/spike.ts` - volume spike detector, pure function
- `lib/db.ts` - Prisma client singleton
- `components/RadarTable.tsx`, `TokenCard.tsx`, `RiskBadge.tsx`, `PriceChart.tsx`, `WatchlistButton.tsx`
- `prisma/schema.prisma` - tokens, pools, pool_snapshots, watchlists, api_cache

## Disclaimer

Data by CoinGecko. Research tool, not financial advice.
