import { NextRequest, NextResponse } from "next/server";
import {
  getPoolOhlcv,
  getPoolTrades,
  getToken,
  getTokenPools,
  type OhlcvTimeframe,
} from "@/lib/coingecko";
import { calculateRisk } from "@/lib/risk";
import { detectSpike } from "@/lib/spike";

// GET /api/token/[address]?timeframe=minute|hour|day
// Server-side CoinGecko calls only.
export async function GET(req: NextRequest, { params }: { params: { address: string } }) {
  const address = params.address;
  const timeframe = (req.nextUrl.searchParams.get("timeframe") ?? "hour") as OhlcvTimeframe;
  const validTimeframes: OhlcvTimeframe[] = ["day", "hour", "minute"];
  const tf = validTimeframes.includes(timeframe) ? timeframe : "hour";

  try {
    const [tokenRes, poolsRes] = await Promise.all([getToken(address), getTokenPools(address)]);
    const token = tokenRes.data.data;
    const pools = poolsRes.data.data ?? [];

    // Top pool by liquidity.
    const sortedPools = [...pools].sort(
      (a, b) => Number(b.attributes.reserve_in_usd ?? 0) - Number(a.attributes.reserve_in_usd ?? 0)
    );
    const top = sortedPools[0];
    const a = top?.attributes;

    const liquidity = a?.reserve_in_usd ? Number(a.reserve_in_usd) : null;
    const volume24h = a?.volume_usd?.h24 ? Number(a.volume_usd.h24) : null;
    const volume1h = a?.volume_usd?.h1 ? Number(a.volume_usd.h1) : null;
    const priceChange24h = a?.price_change_percentage?.h24 ? Number(a.price_change_percentage.h24) : null;
    const spike = detectSpike({ volume1h, volume24h });
    const risk = top
      ? calculateRisk({
          liquidityUsd: liquidity,
          volume24h,
          poolCreatedAt: a?.pool_created_at ?? null,
          priceChange24hPct: priceChange24h,
          fdvUsd: a?.fdv_usd ? Number(a.fdv_usd) : null,
          spikeRatio: spike.ratio,
        })
      : null;

    let candles: { time: number; open: number; high: number; low: number; close: number; volume: number }[] = [];
    let trades: { id: string; kind?: string; priceUsd?: string; volumeUsd?: string; time?: string; txHash?: string }[] = [];
    if (top && a?.address) {
      const [ohlcv, tradesRes] = await Promise.all([
        getPoolOhlcv(a.address, tf),
        getPoolTrades(a.address),
      ]);
      candles = ohlcv.candles;
      trades = (tradesRes.data.data ?? []).map((t) => ({
        id: t.id,
        kind: t.attributes.kind,
        priceUsd: t.attributes.price_to_in_usd,
        volumeUsd: t.attributes.volume_in_usd,
        time: t.attributes.block_timestamp,
        txHash: t.attributes.tx_hash,
      }));
    }

    return NextResponse.json({
      address,
      symbol: token.attributes.symbol ?? null,
      name: token.attributes.name ?? null,
      imageUrl: token.attributes.image_url ?? null,
      priceUsd: a?.base_token_price_usd ?? token.attributes.price_usd ?? null,
      liquidityUsd: liquidity,
      marketCapUsd: a?.market_cap_usd ?? token.attributes.market_cap_usd ?? null,
      fdvUsd: a?.fdv_usd ?? token.attributes.fdv_usd ?? null,
      volume1h: a?.volume_usd?.h1 ?? null,
      volume24h: a?.volume_usd?.h24 ?? null,
      priceChange1h: a?.price_change_percentage?.h1 ?? null,
      priceChange6h: a?.price_change_percentage?.h6 ?? null,
      priceChange24h: a?.price_change_percentage?.h24 ?? null,
      txnsBuys24h: a?.transactions?.h24?.buys ?? null,
      txnsSells24h: a?.transactions?.h24?.sells ?? null,
      poolAddress: a?.address ?? null,
      poolCreatedAt: a?.pool_created_at ?? null,
      dex: top?.relationships?.dex?.data?.id ?? null,
      risk,
      candles,
      trades,
      topPools: sortedPools.map((p) => ({
        address: p.attributes.address ?? p.id,
        name: p.attributes.name,
        dex: p.relationships?.dex?.data?.id,
        liquidityUsd: p.attributes.reserve_in_usd ? Number(p.attributes.reserve_in_usd) : null,
        priceUsd: p.attributes.base_token_price_usd ?? null,
      })),
      info: { websites: [], socials: [] },
      cached: tokenRes.cached || poolsRes.cached,
    });
  } catch (err) {
    console.error("Token API error", err);
    return NextResponse.json({ error: "Failed to load token detail." }, { status: 500 });
  }
}
