# Long Tail Radar

Live dashboard that surfaces early Solana long-tail pools and scores their risk using CoinGecko Onchain data.

- **Live app**: https://long-tail-radar-seven.vercel.app
- **Track**: CoinGecko x Superteam Long Tail Hackathon (Analytics)
- **Attribution**: Data by CoinGecko. Research tool, not financial advice.

## What it does

Long Tail Radar pulls live Solana pool feeds from CoinGecko, deduplicates by base token (keeping the highest-liquidity pool), and scores each pool from 0 to 100 using four public rules:

- Liquidity (40 pts): under $10k = 0, $10k to $50k = 20, $50k to $250k = 32, over $250k = 40.
- Volume consistency (30 pts): 24h volume divided by liquidity. 1x to 5x = 30, 0.1x to 1x = 18, over 10x = 15 with an inflated-volume flag.
- Pool age (15 pts): under 1h = 0, 1h to 24h = 7, 1 to 7 days = 12, over 7 days = 15.
- Price stability (15 pts): 24h absolute price change under 40% = 15, 40% to 80% = 7, over 80% = 0.

Key views and capabilities:

- **Overview (`/`)**: Explains the scoring formula and renders a live 5-pool Solana snapshot.
- **Live Radar (`/radar`)**: Trending, New, Top, and Watchlist tabs with a Market Pulse summary strip, one-click lenses (`Safe spikes`, `Fresh & liquid`, `Thin-market alerts`), 24h buy/sell pressure bars, average trade size, 3x+ hourly volume spike badges, inline risk flags, 60s polling, and CSV export.
- **Token Detail (`/token/[address]`)**: OHLCV candlestick chart (`1m`, `5m`, `1h`, `1d`), transparent risk breakdown, last 20 trades with Solscan links, and all active Solana pools sorted by liquidity.
- **Watchlist (`/api/watchlist`)**: Tracks up to 20 tokens per anonymous device (`ltr_device_id` cookie in Postgres, with `localStorage` fallback when `DATABASE_URL` is not configured) and shows `% change since added`.

All pools are scoped to Solana DEXes (Raydium, Orca, PumpSwap, Meteora) and Solana mint addresses, with no wallet connect, trading, or login wall.

## Stack

- Next.js 16 (App Router), TypeScript, Tailwind CSS
- Prisma 5 + PostgreSQL (optional at runtime; watchlist falls back to `localStorage`)
- `lightweight-charts` for OHLCV candlesticks
- CoinGecko Onchain Pro API (server-side only)

## Local setup

```bash
cp .env.example .env.local
# Set COINGECKO_API_KEY (required) and DATABASE_URL (optional for local testing)
npm install
npx prisma generate
npm run dev
```

Open http://localhost:3000 (overview) or http://localhost:3000/radar (live dashboard).

If you have a PostgreSQL database configured in `DATABASE_URL`, push the schema:

```bash
npx prisma db push
```

### Environment variables

| Name | Required | Description |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Yes | CoinGecko Analyst / Pro API key. Server-side only (`x-cg-pro-api-key`). |
| `DATABASE_URL` | Optional | Postgres connection string for server-side watchlist persistence. |
| `NEXT_PUBLIC_APP_URL` | Optional | Public URL of the deployment (e.g. `https://long-tail-radar-seven.vercel.app`). |

Keep `COINGECKO_API_KEY` and `.env.local` out of git and client components.

## Verification commands

```bash
node --test lib/__tests__/radar.test.ts   # Unit tests for risk scoring and spike detection
npm run lint                              # ESLint check
npx next build                            # Typecheck + production build
```

## API and data architecture

### Internal routes

- `GET /api/radar`: Queries `trending`, `new`, `top`, or `watchlist` (`addresses=...`), deduplicates by base token, applies filters/sorting, and computes `risk`, `spike`, `buyRatioPct`, and `avgTradeUsd`.
- `GET /api/token/[address]`: Accepts `tf=1m|5m|1h|1d` and optional `pool=...`; returns token metadata, sorted Solana pools, OHLCV candles, last 20 trades, risk breakdown, and spike status.
- `GET | POST | DELETE /api/watchlist`: Anonymous device-cookie watchlist CRUD (20-token limit).

### CoinGecko Onchain integration

Requests run exclusively in [lib/coingecko.ts](lib/coingecko.ts) against `https://pro-api.coingecko.com/api/v3/onchain` (`COINGECKO_USE_DEMO=1` switches to the demo base):

- Pools: `/networks/solana/trending_pools`, `/networks/solana/new_pools`, `/networks/solana/pools` (60s TTL)
- Token & pools: `/networks/solana/tokens/{address}`, `/networks/solana/tokens/{address}/pools`, `/simple/networks/solana/token_price/{addresses}` (30s TTL)
- Pool detail & trades: `/networks/solana/pools/{address}`, `/networks/solana/pools/{pool}/trades` (30s TTL)
- OHLCV: `/networks/solana/pools/{pool}/ohlcv/{timeframe}` with optional `?aggregate=5` (5m TTL; sorted ascending for `lightweight-charts`)
- Search: `/search/pools?query={symbol}&network=solana` (60s TTL)

On HTTP `429` or upstream errors, `fetchJson` serves the most recent cached payload and flags `cached: true` so the UI displays `"Showing cached data"`.

## Repository map

- `app/page.tsx` - Overview landing page with live 5-pool preview
- `app/radar/page.tsx` - Full Radar dashboard (tabs, Market Pulse, lenses, filters, CSV export)
- `app/token/[address]/page.tsx` - Token detail page (OHLCV chart, risk breakdown, trades, pools)
- `app/api/radar/route.ts` - Radar aggregation, deduplication, filtering, and scoring
- `app/api/token/[address]/route.ts` - Token detail, OHLCV, and trades endpoint
- `app/api/watchlist/route.ts` - Device-cookie watchlist API
- `lib/coingecko.ts` - Server-side CoinGecko Onchain client and TTL cache
- `lib/risk.ts` - Pure 0-100 risk scoring function
- `lib/spike.ts` - Pure 3x+ hourly volume spike detector
- `lib/__tests__/radar.test.ts` - Unit tests for `lib/risk.ts` and `lib/spike.ts`
- `prisma/schema.prisma` - Postgres schema (`tokens`, `pools`, `pool_snapshots`, `watchlists`, `api_cache`)
- `CLAUDE.md` - Hackathon build context and submission checklist

## Spike notifications

The radar sends an email and/or Telegram message when a watched pool shows a 3x+ volume spike, at most once per token per hour.

Set in `.env.local` (or Vercel env vars):

| Name | What it is |
| --- | --- |
| `RESEND_API_KEY` | Resend key for email delivery. |
| `RESEND_FROM` | Verified sender, e.g. `Spike Alerts <alerts@dynamogroup.com.ng>`. |
| `ALERT_EMAIL_TO` | Where spike emails go. |
| `TELEGRAM_BOT_TOKEN` | Bot token from @BotFather. |
| `TELEGRAM_CHAT_ID` | Telegram chat to message (the user must message the bot once first). |

Without these, spikes are still detected and shown in the UI; delivery is skipped.

## Deploy

```bash
npm run build
```

Deploy to Vercel, set `COINGECKO_API_KEY` (and optionally `DATABASE_URL`) in Vercel environment variables, and run `npx prisma db push` if using Postgres.
