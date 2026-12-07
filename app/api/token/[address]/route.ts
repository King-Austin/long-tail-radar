import { NextRequest, NextResponse } from "next/server";
import {
  getPoolOhlcv,
  getPoolTrades,
  getToken,
  getTokenPools,
  type OhlcvCandle,
  type OhlcvTimeframe,
  type PoolData,
} from "@/lib/coingecko";
import { calculateRisk } from "@/lib/risk";
import { detectSpike } from "@/lib/spike";

export type ChartRange = "1m" | "5m" | "1h" | "1d";

function mapTimeframe(range: ChartRange): { timeframe: OhlcvTimeframe; aggregate: number } {
  switch (range) {
    case "1m":
      return { timeframe: "minute", aggregate: 1 };
    case "5m":
      return { timeframe: "minute", aggregate: 5 };
    case "1d":
      return { timeframe: "day", aggregate: 1 };
    case "1h":
    default:
      return { timeframe: "hour", aggregate: 1 };
  }
}

function toNum(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// GET /api/token/[address]?tf=1m|5m|1h|1d&pool=<optional pool address>
export async function GET(req: NextRequest, context: { params: { address: string } }) {
  const address = context.params.address?.trim();
  if (!address) {
    return NextResponse.json({ error: "Token address is required." }, { status: 400 });
  }

  const tfParam = (req.nextUrl.searchParams.get("tf") ?? "1h") as ChartRange;
  const tf: ChartRange = ["1m", "5m", "1h", "1d"].includes(tfParam) ? tfParam : "1h";
  const requestedPool = req.nextUrl.searchParams.get("pool")?.trim() || null;

  try {
    const [tokenRes, poolsRes] = await Promise.all([getToken(address), getTokenPools(address)]);
    const tokenAttr = tokenRes.data.data?.attributes ?? {};
    const rawPools: PoolData[] = poolsRes.data.data ?? [];

    // Sort pools by liquidity descending.
    const sortedPools = [...rawPools].sort(
      (a, b) => Number(b.attributes.reserve_in_usd ?? 0) - Number(a.attributes.reserve_in_usd ?? 0)
    );

    const topPool =
      (requestedPool ? sortedPools.find((p) => p.attributes.address === requestedPool) : undefined) ??
      sortedPools[0] ??
      null;

    const topAttr = topPool?.attributes;
    const liquidityUsd = toNum(topAttr?.reserve_in_usd ?? tokenAttr.total_reserve_in_usd);
    const volume24h = toNum(topAttr?.volume_usd?.h24 ?? tokenAttr.volume_usd?.h24);
    const volume1h = toNum(topAttr?.volume_usd?.h1);
    const priceChange24h = toNum(topAttr?.price_change_percentage?.h24);
    const fdvUsd = toNum(topAttr?.fdv_usd ?? tokenAttr.fdv_usd);
    const marketCapUsd = toNum(topAttr?.market_cap_usd ?? tokenAttr.market_cap_usd);

    const spike = detectSpike({ volume1h, volume24h });
    const risk = calculateRisk({
      liquidityUsd,
      volume24h,
      poolCreatedAt: topAttr?.pool_created_at ?? null,
      priceChange24hPct: priceChange24h,
      fdvUsd,
      spikeRatio: spike.ratio,
    });

    let candles: OhlcvCandle[] = [];
    let trades: {
      id: string;
      kind: string;
      priceUsd: number | null;
      volumeUsd: number | null;
      fromAmount: number | null;
      toAmount: number | null;
      timestamp: string | null;
      txHash: string | null;
    }[] = [];
    let anyCached = tokenRes.cached || poolsRes.cached;

    if (topAttr?.address) {
      const { timeframe, aggregate } = mapTimeframe(tf);
      const [ohlcvResult, tradesResult] = await Promise.allSettled([
        getPoolOhlcv(topAttr.address, timeframe, aggregate),
        getPoolTrades(topAttr.address),
      ]);

      if (ohlcvResult.status === "fulfilled") {
        candles = ohlcvResult.value.candles;
        anyCached = anyCached || ohlcvResult.value.cached;
      }

      if (tradesResult.status === "fulfilled") {
        anyCached = anyCached || tradesResult.value.cached;
        const rawTrades = tradesResult.value.data.data ?? [];
        trades = rawTrades.slice(0, 20).map((t) => {
          const a = t.attributes;
          const kind = (a.kind ?? "trade").toLowerCase();
          const priceUsd = kind === "buy" ? toNum(a.price_to_in_usd) : toNum(a.price_from_in_usd);
          return {
            id: t.id,
            kind,
            priceUsd: priceUsd ?? toNum(a.price_to_in_usd) ?? toNum(a.price_from_in_usd),
            volumeUsd: toNum(a.volume_in_usd),
            fromAmount: toNum(a.from_token_amount),
            toAmount: toNum(a.to_token_amount),
            timestamp: a.block_timestamp ?? null,
            txHash: a.tx_hash ?? null,
          };
        });
      }
    }

    const pools = sortedPools.slice(0, 10).map((p) => ({
      address: p.attributes.address,
      name: p.attributes.name ?? p.attributes.address,
      dex: p.relationships?.dex?.data?.id ?? "unknown",
      liquidityUsd: toNum(p.attributes.reserve_in_usd),
      volume24h: toNum(p.attributes.volume_usd?.h24),
      priceUsd: p.attributes.base_token_price_usd ?? null,
      createdAt: p.attributes.pool_created_at ?? null,
    }));

    return NextResponse.json({
      token: {
        address: tokenAttr.address ?? address,
        symbol: tokenAttr.symbol ?? "",
        name: tokenAttr.name ?? "",
        imageUrl: tokenAttr.image_url && tokenAttr.image_url !== "missing.png" ? tokenAttr.image_url : null,
        decimals: tokenAttr.decimals ?? null,
        priceUsd: topAttr?.base_token_price_usd ?? tokenAttr.price_usd ?? null,
        liquidityUsd,
        marketCapUsd,
        fdvUsd,
        volume1h,
        volume24h,
        priceChange1h: toNum(topAttr?.price_change_percentage?.h1),
        priceChange6h: toNum(topAttr?.price_change_percentage?.h6),
        priceChange24h,
        txns24hBuys: topAttr?.transactions?.h24?.buys ?? null,
        txns24hSells: topAttr?.transactions?.h24?.sells ?? null,
        topPoolAddress: topAttr?.address ?? null,
        topPoolCreatedAt: topAttr?.pool_created_at ?? null,
        topDex: topPool?.relationships?.dex?.data?.id ?? null,
      },
      risk,
      spike,
      candles,
      trades,
      pools,
      timeframe: tf,
      cached: anyCached,
    });
  } catch (err) {
    console.error("Token detail API error", err);
    return NextResponse.json({ error: "Failed to load token data from CoinGecko." }, { status: 500 });
  }
}
