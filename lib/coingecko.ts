// Server-side CoinGecko Onchain client. Never import this from client code.
// Base: https://pro-api.coingecko.com/api/v3/onchain
// Header: x-cg-pro-api-key, from COINGECKO_API_KEY in the environment.
// The key is never logged, never returned to the client, and never committed.

const PRO_BASE = "https://pro-api.coingecko.com/api/v3/onchain";
const DEMO_BASE = "https://api.coingecko.com/api/v3/onchain";

export type OhlcvTimeframe = "day" | "hour" | "minute";

export interface PoolAttributes {
  address: string;
  name?: string;
  base_token_price_usd?: string;
  quote_token_price_usd?: string;
  base_token_price_native_currency?: string;
  quote_token_price_native_currency?: string;
  pool_created_at?: string;
  fdv_usd?: string;
  market_cap_usd?: string;
  price_change_percentage?: { h1?: string; h6?: string; h24?: string };
  transactions?: {
    h1?: { buys?: number; sells?: number };
    h24?: { buys?: number; sells?: number };
  };
  volume_usd?: { h1?: string; h24?: string };
  reserve_in_usd?: string;
}

export interface PoolData {
  id: string;
  type: string;
  attributes: PoolAttributes;
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
}

export interface PoolsResponse {
  data: PoolData[];
}

export interface TokenAttributes {
  address?: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  image_url?: string;
  coingecko_coin_id?: string;
  total_supply?: string;
  price_usd?: string;
  fdv_usd?: string;
  total_reserve_in_usd?: string;
  volume_usd?: { h24?: string };
  market_cap_usd?: string;
}

export interface TokenData {
  id: string;
  type: string;
  attributes: TokenAttributes;
  relationships?: Record<string, unknown>;
}

export interface TradeAttributes {
  block_number?: number;
  block_timestamp?: string;
  kind?: string;
  volume_in_usd?: string;
  price_to_in_usd?: string;
  price_from_in_usd?: string;
  from_token_amount?: string;
  to_token_amount?: string;
  tx_hash?: string;
}

export interface OhlcvCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// --- In-memory cache with stale-on-429 fallback ---
interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

const TTL = {
  pools: 60_000, // trending / new / top pools: 60s
  token: 30_000, // token detail: 30s
  ohlcv: 300_000, // OHLCV: 5 min
  trades: 30_000, // trades: 30s
  search: 60_000,
} as const;

function getCached<T>(key: string): { data: T; ageMs: number } | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  return { data: entry.data, ageMs: Date.now() - entry.fetchedAt };
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  cache.set(key, { data, fetchedAt: Date.now(), expiresAt: Date.now() + ttlMs });
}

function isFresh(key: string): boolean {
  const entry = cache.get(key);
  return !!entry && Date.now() < entry.expiresAt;
}

function getApiKey(): string {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    throw new Error("COINGECKO_API_KEY is not set. Copy .env.example to .env.local and add the key.");
  }
  return key;
}

function baseUrl(): string {
  // Pro / Analyst key uses the Pro base. If the key looks like a demo key, the
  // caller can set COINGECKO_USE_DEMO=1 to use the Demo base instead.
  return process.env.COINGECKO_USE_DEMO === "1" ? DEMO_BASE : PRO_BASE;
}

function apiHeaderName(): string {
  return process.env.COINGECKO_USE_DEMO === "1" ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
}

async function fetchJson<T>(path: string, ttlMs: number): Promise<{ data: T; cached: boolean; cachedAgeMs: number | null }> {
  const url = `${baseUrl()}${path}`;
  const cacheKey = url;

  if (isFresh(cacheKey)) {
    const hit = getCached<T>(cacheKey);
    if (hit) return { data: hit.data, cached: true, cachedAgeMs: hit.ageMs };
  }

  const res = await fetch(url, {
    headers: { Accept: "application/json", [apiHeaderName()]: getApiKey() },
    // Do not let Next.js cache this at the framework level; we manage TTL ourselves.
    cache: "no-store",
  });

  if (res.status === 429) {
    // Rate limited: serve stale cache if we have it, never crash.
    const stale = getCached<T>(cacheKey);
    if (stale) {
      return { data: stale.data, cached: true, cachedAgeMs: stale.ageMs };
    }
    throw new Error("CoinGecko rate limit (429) and no cached data available. Try again shortly.");
  }

  if (!res.ok) {
    const stale = getCached<T>(cacheKey);
    if (stale) {
      return { data: stale.data, cached: true, cachedAgeMs: stale.ageMs };
    }
    throw new Error(`CoinGecko request failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as T;
  setCached(cacheKey, data, ttlMs);
  return { data, cached: false, cachedAgeMs: null };
}

export async function getTrendingPools() {
  return fetchJson<PoolsResponse>("/networks/solana/trending_pools", TTL.pools);
}

export async function getNewPools() {
  return fetchJson<PoolsResponse>("/networks/solana/new_pools", TTL.pools);
}

export async function getTopPools() {
  return fetchJson<PoolsResponse>("/networks/solana/pools", TTL.pools);
}

export async function getTokenPrice(addresses: string[]) {
  const joined = encodeURIComponent(addresses.join(","));
  return fetchJson<Record<string, unknown>>(
    `/simple/networks/solana/token_price/${joined}`,
    TTL.token
  );
}

export async function getToken(address: string) {
  return fetchJson<{ data: TokenData }>(`/networks/solana/tokens/${encodeURIComponent(address)}`, TTL.token);
}

export async function getTokenPools(address: string) {
  return fetchJson<PoolsResponse>(`/networks/solana/tokens/${encodeURIComponent(address)}/pools`, TTL.token);
}

export async function getPool(address: string) {
  return fetchJson<{ data: PoolData }>(`/networks/solana/pools/${encodeURIComponent(address)}`, TTL.token);
}

export async function getPoolOhlcv(poolAddress: string, timeframe: OhlcvTimeframe, aggregate = 1) {
  const aggParam = aggregate > 1 ? `?aggregate=${aggregate}` : "";
  const result = await fetchJson<{ data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } } }>(
    `/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/${timeframe}${aggParam}`,
    TTL.ohlcv
  );
  const list = result.data.data?.attributes?.ohlcv_list ?? [];
  // lightweight-charts requires strictly ascending timestamps with no duplicates.
  const seen = new Set<number>();
  const candles: OhlcvCandle[] = list
    .map(([time, open, high, low, close, volume]) => ({
      time,
      open,
      high,
      low,
      close,
      volume,
    }))
    .sort((a, b) => a.time - b.time)
    .filter((c) => {
      if (seen.has(c.time)) return false;
      seen.add(c.time);
      return true;
    });
  return { candles, cached: result.cached, cachedAgeMs: result.cachedAgeMs };
}

export async function getPoolTrades(poolAddress: string) {
  return fetchJson<{ data: { id: string; attributes: TradeAttributes }[] }>(
    `/networks/solana/pools/${encodeURIComponent(poolAddress)}/trades`,
    TTL.trades
  );
}

export async function searchPools(query: string) {
  return fetchJson<PoolsResponse>(
    `/search/pools?query=${encodeURIComponent(query)}&network=solana`,
    TTL.search
  );
}
