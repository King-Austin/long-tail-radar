import { NextRequest, NextResponse } from "next/server";
import { getPool, getTokenInfo, getTokenPools, getTopHolders, getTopTraders } from "@/lib/coingecko";
import { calculateRisk } from "@/lib/risk";
import { detectSpike } from "@/lib/spike";
import { autopsyVerdict, type AutopsyEvidence } from "@/lib/autopsy";

export const dynamic = "force-dynamic";

interface Receipt {
  label: string;
  detail: string;
  tone: "good" | "warn" | "bad";
}

function toNum(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtUsd(v: number | null): string {
  if (v == null) return "n/a";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}k`;
  return `$${v.toFixed(0)}`;
}

export async function GET(_req: NextRequest, context: { params: Promise<{ address: string }> }) {
  const { address: raw } = await context.params;
  const address = raw?.trim();
  if (!address) return NextResponse.json({ error: "Token address is required." }, { status: 400 });

  const [infoR, holdersR, tradersR, poolsR] = await Promise.allSettled([
    getTokenInfo(address),
    getTopHolders(address),
    getTopTraders(address),
    getTokenPools(address),
  ]);

  const info = infoR.status === "fulfilled" ? infoR.value.data.data?.attributes : undefined;
  const holderRows = holdersR.status === "fulfilled" ? (holdersR.value.data.data?.attributes?.holders ?? []) : [];
  const traderRows = tradersR.status === "fulfilled" ? (tradersR.value.data.data?.attributes?.traders ?? []) : [];
  const poolRows = poolsR.status === "fulfilled" ? (poolsR.value.data.data ?? []) : [];

  const sortedPools = [...poolRows].sort(
    (a, b) => Number(b.attributes.reserve_in_usd ?? 0) - Number(a.attributes.reserve_in_usd ?? 0)
  );
  const topPool = sortedPools[0];
  const topPoolAddress = topPool?.id ?? null;

  let priceUsd: number | null = null;
  let liquidityUsd = toNum(topPool?.attributes.reserve_in_usd);
  let volume1h: number | null = null;
  let volume24h: number | null = null;
  let priceChange24hPct: number | null = null;
  let poolCreatedAt: string | null = topPool?.attributes.pool_created_at ?? null;
  if (topPoolAddress) {
    try {
      const poolRes = await getPool(topPoolAddress);
      const attrs = poolRes.data.data?.attributes ?? {};
      priceUsd = toNum(attrs.base_token_price_usd) ?? priceUsd;
      liquidityUsd = toNum(attrs.reserve_in_usd) ?? liquidityUsd;
      volume1h = toNum(attrs.volume_usd?.h1);
      volume24h = toNum(attrs.volume_usd?.h24);
      priceChange24hPct = toNum(attrs.price_change_percentage?.h24);
      poolCreatedAt = attrs.pool_created_at ?? poolCreatedAt;
    } catch {
      // Pool detail is optional evidence.
    }
  }

  const spike = detectSpike({ volume1h, volume24h, liquidityUsd });
  const risk = calculateRisk({ liquidityUsd, volume24h, poolCreatedAt, priceChange24hPct, spikeRatio: spike.ratio, organicStatus: spike.organicStatus });

  const receipts: Receipt[] = [];

  const gtScore = toNum(info?.gt_score);
  const authorityActive = Boolean(info?.mint_authority || info?.freeze_authority);
  const developerPct = toNum(info?.developer_holding_percentage);
  const honeypot = String(info?.is_honeypot ?? "").toLowerCase() === "yes" || info?.is_honeypot === "true";

  const top10Raw = holderRows.length
    ? holderRows
        .filter((h) => h.address !== topPoolAddress)
        .map((h) => toNum(h.percentage) ?? 0)
        .sort((a, b) => b - a)
        .slice(0, 10)
        .reduce((acc, p) => acc + p, 0)
    : toNum(info?.holders?.distribution_percentage?.top_10);
  const top10PctExLp = top10Raw != null ? Number(top10Raw.toFixed(1)) : null;

  const traders = traderRows.filter(
    (t) => (t.total_buy_count ?? 0) + (t.total_sell_count ?? 0) > 0 && toNum(t.token_balance) != null
  );
  const outTraders = traders.filter((t) => (toNum(t.token_balance) ?? 0) <= 0).length;
  const netOutShare = traders.length > 0 ? outTraders / traders.length : null;

  const washSuspect = spike.organicStatus === "wash_suspect";

  const safetyParts: number[] = [];
  if (gtScore != null) safetyParts.push(gtScore);
  else safetyParts.push(50);
  let safetyScore = safetyParts.reduce((a, b) => a + b, 0) / safetyParts.length;
  if (authorityActive) safetyScore -= 25;
  if (top10PctExLp != null && top10PctExLp > 60) safetyScore -= 20;
  else if (top10PctExLp != null && top10PctExLp > 40) safetyScore -= 10;
  if (honeypot) safetyScore -= 40;
  safetyScore = Math.max(0, Math.min(100, Math.round(safetyScore)));

  const evidence: AutopsyEvidence = {
    safetyScore,
    riskScore: risk.score,
    top10PctExLp,
    authorityActive,
    developerPct,
    washSuspect,
    honeypot,
    netOutShare,
  };
  const result = autopsyVerdict(evidence);

  if (top10PctExLp != null) {
    receipts.push({
      label: "Top 10 holders, LP excluded",
      detail: `${top10PctExLp}% of supply`,
      tone: top10PctExLp > 60 ? "bad" : top10PctExLp > 40 ? "warn" : "good",
    });
  }
  if (info) {
    receipts.push({
      label: "Mint / freeze authority",
      detail: authorityActive ? "still active" : "revoked",
      tone: authorityActive ? "bad" : "good",
    });
  }
  if (developerPct != null) {
    receipts.push({
      label: "Developer holding",
      detail: `${developerPct}%`,
      tone: developerPct > 10 ? "warn" : "good",
    });
  }
  if (traders.length > 0) {
    receipts.push({
      label: "Top traders still in",
      detail: `${traders.length - outTraders} of ${traders.length} hold a position`,
      tone: netOutShare != null && netOutShare >= 0.5 ? "warn" : "good",
    });
  }
  if (spike.ratio != null) {
    receipts.push({
      label: "1h volume vs liquidity",
      detail: `${spike.ratio.toFixed(1)}x hourly average${liquidityUsd ? `, liq ${fmtUsd(liquidityUsd)}` : ""}`,
      tone: spike.isSpike ? "warn" : "good",
    });
  }
  if (washSuspect) {
    receipts.push({ label: "Wash-like volume", detail: "balanced buys/sells on 2x+ liquidity", tone: "warn" });
  }
  if (sortedPools.length > 0) {
    const topLiq = toNum(sortedPools[0].attributes.reserve_in_usd) ?? 0;
    const restLiq = sortedPools.slice(1).reduce((acc, p) => acc + (toNum(p.attributes.reserve_in_usd) ?? 0), 0);
    receipts.push({
      label: "Where the liquidity lives",
      detail: `${sortedPools.length} pool${sortedPools.length === 1 ? "" : "s"}, ${fmtUsd(topLiq)} in the top one${restLiq > 0 ? `, ${fmtUsd(restLiq)} elsewhere` : ""}`,
      tone: sortedPools.length > 3 && topLiq < restLiq ? "warn" : "good",
    });
  }
  if (info) {
    receipts.push({
      label: "Honeypot check",
      detail: honeypot ? "flagged as honeypot" : "no honeypot flag",
      tone: honeypot ? "bad" : "good",
    });
  }
  receipts.push({
    label: "Pool risk score",
    detail: `${risk.score}/100, ${risk.label.toLowerCase()}`,
    tone: risk.score >= 70 ? "good" : risk.score >= 40 ? "warn" : "bad",
  });

  return NextResponse.json({
    address,
    symbol: info?.symbol ?? topPool?.attributes.name?.split("/")[0]?.trim() ?? address.slice(0, 6),
    priceUsd,
    verdict: result.verdict,
    confidence: result.confidence,
    receipts,
    generatedAt: new Date().toISOString(),
  });
}
