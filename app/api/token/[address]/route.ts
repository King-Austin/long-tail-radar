import { NextRequest, NextResponse } from "next/server";
import {
  getPoolOhlcv,
  getPoolTrades,
  getToken,
  getTokenInfo,
  getTokenPools,
  getTopHolders,
  getTopTraders,
  getWalletPnl,
  type OhlcvCandle,
  type OhlcvTimeframe,
  type PoolData,
  type WalletPnlResponse,
} from "@/lib/coingecko";
import { makeDecision } from "@/lib/decision";
import { calculateRisk } from "@/lib/risk";
import { buildSafetyInput, calculateSafety } from "@/lib/safety";
import { buildSmartMoney, pickWallets } from "@/lib/smartMoney";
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
export async function GET(req: NextRequest, context: { params: Promise<{ address: string }> }) {
  const { address: rawAddress } = await context.params;
  const address = rawAddress?.trim();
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

    const buys1h = toNum(topAttr?.transactions?.h1?.buys);
    const sells1h = toNum(topAttr?.transactions?.h1?.sells);
    const spike = detectSpike({ volume1h, volume24h, buys1h, sells1h, liquidityUsd });
    const risk = calculateRisk({
      liquidityUsd,
      volume24h,
      poolCreatedAt: topAttr?.pool_created_at ?? null,
      priceChange24hPct: priceChange24h,
      fdvUsd,
      spikeRatio: spike.ratio,
      organicStatus: spike.organicStatus,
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

    const [infoResult, holdersResult, tradersResult, ohlcvResult, tradesResult] = await Promise.allSettled([
      getTokenInfo(address),
      getTopHolders(address),
      getTopTraders(address),
      topAttr?.address ? getPoolOhlcv(topAttr.address, mapTimeframe(tf).timeframe, mapTimeframe(tf).aggregate) : Promise.resolve(null),
      topAttr?.address ? getPoolTrades(topAttr.address) : Promise.resolve(null),
    ]);

    if (ohlcvResult.status === "fulfilled" && ohlcvResult.value) {
      candles = ohlcvResult.value.candles;
      anyCached = anyCached || ohlcvResult.value.cached;
    }

    if (tradesResult.status === "fulfilled" && tradesResult.value) {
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

    const tokenInfoData = infoResult.status === "fulfilled" ? infoResult.value.data : null;
    const topHoldersData = holdersResult.status === "fulfilled" ? holdersResult.value.data : null;
    const topTradersData = tradersResult.status === "fulfilled" ? tradersResult.value.data : null;
    if (infoResult.status === "fulfilled") anyCached = anyCached || infoResult.value.cached;
    if (holdersResult.status === "fulfilled") anyCached = anyCached || holdersResult.value.cached;
    if (tradersResult.status === "fulfilled") anyCached = anyCached || tradersResult.value.cached;

    const safetyInput = buildSafetyInput(tokenInfoData, topHoldersData, topAttr?.address ?? null);
    const safety = safetyInput ? calculateSafety(safetyInput) : null;

    const walletsToProfile = pickWallets(topTradersData);
    const pnls: Record<string, WalletPnlResponse | null> = {};
    if (walletsToProfile.length > 0) {
      const pnlResults = await Promise.allSettled(walletsToProfile.map((w) => getWalletPnl(w)));
      walletsToProfile.forEach((w, idx) => {
        const res = pnlResults[idx];
        pnls[w] = res.status === "fulfilled" ? res.value.data : null;
      });
    }

    const smartMoney = buildSmartMoney({
      traders: topTradersData,
      pnls,
      holders: topHoldersData?.data.attributes.holders ?? [],
      tokenAddress: address,
      symbol: tokenAttr.symbol || address.slice(0, 6),
    });

    const decision = makeDecision({
      riskScore: risk.score,
      riskLabel: risk.label,
      safety: safety ? { score: safety.score, flags: safety.flags } : null,
      smartMoneyText: smartMoney.available ? smartMoney.text : null,
      symbol: tokenAttr.symbol || undefined,
    });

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
      safety,
      smartMoney,
      decision,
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
