import { NextRequest, NextResponse } from "next/server";
import { getNewPools, getTokenPools, getTopPools, getTrendingPools, type PoolData } from "@/lib/coingecko";
import { calculateRisk } from "@/lib/risk";
import { detectSpike } from "@/lib/spike";

// GET /api/radar?tab=trending|new|top|watchlist&sort=&minLiquidity=&minVolume=&poolAge=&dex=&hideLowLiquidity=&q=
// Server-side CoinGecko calls only. The API key never leaves the server.
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const tab = params.get("tab") ?? "trending";
  const sort = params.get("sort") ?? "volume24h";
  const minLiquidity = Number(params.get("minLiquidity") ?? "0");
  const minVolume = Number(params.get("minVolume") ?? "0");
  const poolAge = params.get("poolAge") ?? "any";
  const dex = params.get("dex") ?? "all";
  const hideLowLiquidity = params.get("hideLowLiquidity") !== "false";
  const query = (params.get("q") ?? "").toLowerCase();

  try {
    let pools: PoolData[] = [];
    let cached = false;
    let cachedAgeMs: number | null = null;

    let watchlistSet: Set<string> | null = null;
    if (tab === "watchlist") {
      const rawAddresses = params.get("addresses") ?? "";
      const addresses = rawAddresses
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      if (addresses.length === 0) {
        return NextResponse.json({ rows: [], cached: false, cachedAgeMs: null });
      }
      watchlistSet = new Set(addresses);
      const settled = await Promise.allSettled(addresses.map((addr) => getTokenPools(addr)));
      for (const item of settled) {
        if (item.status === "fulfilled") {
          cached = cached || item.value.cached;
          if (item.value.cachedAgeMs != null) cachedAgeMs = item.value.cachedAgeMs;
          const tokenPools = item.value.data.data ?? [];
          if (tokenPools.length > 0) pools.push(...tokenPools);
        }
      }
    } else {
      let result;
      if (tab === "new") result = await getNewPools();
      else if (tab === "top") result = await getTopPools();
      else result = await getTrendingPools();
      pools = result.data.data ?? [];
      cached = result.cached;
      cachedAgeMs = result.cachedAgeMs;
    }

    // Dedupe by base token address, keep only the top pool by liquidity.
    const byToken = new Map<string, PoolData>();
    for (const pool of pools) {
      const tokenId = pool.relationships?.base_token?.data?.id ?? pool.id;
      const existing = byToken.get(tokenId);
      const liquidity = Number(pool.attributes.reserve_in_usd ?? 0);
      const existingLiquidity = existing ? Number(existing.attributes.reserve_in_usd ?? 0) : -1;
      if (!existing || liquidity > existingLiquidity) byToken.set(tokenId, pool);
    }

    let rows = [...byToken.values()].map((pool) => {
      const a = pool.attributes;
      const liquidity = a.reserve_in_usd ? Number(a.reserve_in_usd) : null;
      const volume24h = a.volume_usd?.h24 ? Number(a.volume_usd.h24) : null;
      const volume1h = a.volume_usd?.h1 ? Number(a.volume_usd.h1) : null;
      const priceChange24h = a.price_change_percentage?.h24 ? Number(a.price_change_percentage.h24) : null;
      const spike = detectSpike({ volume1h, volume24h });
      const risk = calculateRisk({
        liquidityUsd: liquidity,
        volume24h,
        poolCreatedAt: a.pool_created_at ?? null,
        priceChange24hPct: priceChange24h,
        fdvUsd: a.fdv_usd ? Number(a.fdv_usd) : null,
        spikeRatio: spike.ratio,
      });
      const tokenId = pool.relationships?.base_token?.data?.id ?? "";
      const tokenAddress = tokenId.includes("_") ? tokenId.split("_").pop() ?? tokenId : tokenId;
      const txns24hBuys = a.transactions?.h24?.buys ?? null;
      const txns24hSells = a.transactions?.h24?.sells ?? null;
      const totalTxns24h = (txns24hBuys ?? 0) + (txns24hSells ?? 0);
      const buyRatioPct =
        txns24hBuys != null && totalTxns24h > 0 ? Math.round((txns24hBuys / totalTxns24h) * 100) : null;
      const avgTradeUsd = volume24h != null && totalTxns24h > 0 ? volume24h / totalTxns24h : null;
      return {
        poolAddress: a.address ?? pool.id,
        tokenAddress,
        name: a.name ?? "",
        symbol: a.name?.split(" / ")[0] ?? "",
        priceUsd: a.base_token_price_usd ?? null,
        priceChange1h: a.price_change_percentage?.h1 ?? null,
        priceChange24h: a.price_change_percentage?.h24 ?? null,
        liquidityUsd: liquidity,
        fdvUsd: a.fdv_usd ? Number(a.fdv_usd) : null,
        marketCapUsd: a.market_cap_usd ? Number(a.market_cap_usd) : null,
        volume24h,
        volume1h,
        txns24hBuys,
        txns24hSells,
        buyRatioPct,
        avgTradeUsd,
        spikeRatio: spike.ratio,
        spikeBadge: spike.badge,
        poolCreatedAt: a.pool_created_at ?? null,
        dex: pool.relationships?.dex?.data?.id ?? "",
        risk,
      };
    });

    // Filters.
    if (watchlistSet) rows = rows.filter((r) => watchlistSet.has(r.tokenAddress));
    if (tab !== "watchlist" && hideLowLiquidity) rows = rows.filter((r) => (r.liquidityUsd ?? 0) >= 5000);
    if (minLiquidity > 0) rows = rows.filter((r) => (r.liquidityUsd ?? 0) >= minLiquidity);
    if (minVolume > 0) rows = rows.filter((r) => (r.volume24h ?? 0) >= minVolume);
    if (dex !== "all") rows = rows.filter((r) => r.dex.toLowerCase().includes(dex.toLowerCase()));
    if (poolAge !== "any") {
      const now = Date.now();
      const maxAgeMs = poolAge === "1h" ? 3_600_000 : poolAge === "24h" ? 86_400_000 : 7 * 86_400_000;
      rows = rows.filter((r) => r.poolCreatedAt && now - new Date(r.poolCreatedAt).getTime() <= maxAgeMs);
    }
    if (query) {
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(query) ||
          r.symbol.toLowerCase().includes(query) ||
          r.tokenAddress.toLowerCase().includes(query)
      );
    }

    // Sort.
    const byNumber = (key: "volume24h" | "liquidityUsd" | "priceChange24h") => (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      Number(b[key] ?? 0) - Number(a[key] ?? 0);
    if (sort === "liquidity") rows.sort(byNumber("liquidityUsd"));
    else if (sort === "priceChange24h") rows.sort(byNumber("priceChange24h"));
    else if (sort === "poolAge") rows.sort((a, b) => new Date(b.poolCreatedAt ?? 0).getTime() - new Date(a.poolCreatedAt ?? 0).getTime());
    else if (sort === "spiking") rows.sort((a, b) => (b.spikeRatio ?? 0) - (a.spikeRatio ?? 0));
    else rows.sort(byNumber("volume24h"));

    return NextResponse.json({ rows: rows.slice(0, 50), cached, cachedAgeMs });
  } catch (err) {
    console.error("Radar API error", err);
    return NextResponse.json({ error: "Failed to load CoinGecko data." }, { status: 500 });
  }
}
