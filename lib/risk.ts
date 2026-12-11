// Transparent risk score, 0-100. Higher is safer. Pure function, no I/O.
// The formula is shown to the user, never hidden.
// Liquidity 40 + volume consistency 30 + pool age 15 + price stability 15.

export type RiskLabel = "Lower risk" | "Medium risk" | "High risk";

export interface RiskInput {
  /** Liquidity in USD. */
  liquidityUsd: number | null;
  /** Volume in the last 24h in USD. */
  volume24h: number | null;
  /** Pool creation time, ISO string or Date. Null when unknown. */
  poolCreatedAt: string | Date | null;
  /** Absolute price change over 24h, in percent (e.g. 45 means 45%). */
  priceChange24hPct: number | null;
  /** Market cap / FDV in USD. Used for the FDV-vs-liquidity flag. */
  fdvUsd?: number | null;
  /** Volume spike ratio, 1h volume vs 24h average hourly volume. */
  spikeRatio?: number | null;
  /** Organic vs wash-suspect classification from detectSpike. */
  organicStatus?: "organic" | "wash_suspect" | "unknown";
}

export interface RiskBreakdown {
  liquidity: number;
  volumeConsistency: number;
  poolAge: number;
  priceStability: number;
}

export interface RiskResult {
  score: number;
  label: RiskLabel;
  breakdown: RiskBreakdown;
  reasons: string[];
  flags: string[];
}

function liquidityScore(liquidityUsd: number | null): number {
  if (liquidityUsd == null || Number.isNaN(liquidityUsd)) return 0;
  if (liquidityUsd < 10_000) return 0;
  if (liquidityUsd < 50_000) return 20;
  if (liquidityUsd < 250_000) return 32;
  return 40;
}

function volumeConsistencyScore(volume24h: number | null, liquidityUsd: number | null): number {
  if (volume24h == null || liquidityUsd == null || liquidityUsd <= 0) return 5;
  const ratio = volume24h / liquidityUsd;
  if (ratio < 0.1) return 5;
  if (ratio < 1) return 18;
  if (ratio <= 5) return 30;
  if (ratio <= 10) return 15;
  return 15;
}

function poolAgeScore(poolCreatedAt: string | Date | null, now = new Date()): number {
  if (!poolCreatedAt) return 0;
  const created = new Date(poolCreatedAt);
  if (Number.isNaN(created.getTime())) return 0;
  const ageMs = now.getTime() - created.getTime();
  const oneHour = 3_600_000;
  const oneDay = 86_400_000;
  const sevenDays = 7 * oneDay;
  if (ageMs < oneHour) return 0;
  if (ageMs < oneDay) return 7;
  if (ageMs < sevenDays) return 12;
  return 15;
}

function priceStabilityScore(priceChange24hPct: number | null): number {
  if (priceChange24hPct == null || Number.isNaN(priceChange24hPct)) return 7;
  const abs = Math.abs(priceChange24hPct);
  if (abs > 80) return 0;
  if (abs >= 40) return 7;
  return 15;
}

export function riskLabelFor(score: number): RiskLabel {
  if (score >= 70) return "Lower risk";
  if (score >= 40) return "Medium risk";
  return "High risk";
}

export function calculateRisk(input: RiskInput, now = new Date()): RiskResult {
  const breakdown: RiskBreakdown = {
    liquidity: liquidityScore(input.liquidityUsd),
    volumeConsistency: volumeConsistencyScore(input.volume24h, input.liquidityUsd),
    poolAge: poolAgeScore(input.poolCreatedAt, now),
    priceStability: priceStabilityScore(input.priceChange24hPct),
  };

  const score = breakdown.liquidity + breakdown.volumeConsistency + breakdown.poolAge + breakdown.priceStability;
  const flags: string[] = [];
  const reasons: string[] = [];

  if (input.liquidityUsd != null && input.liquidityUsd < 10_000) {
    flags.push("Low liquidity");
    reasons.push("Liquidity is under $10,000, so it may be hard to sell without moving the price.");
  }
  if (input.poolCreatedAt) {
    const ageMs = now.getTime() - new Date(input.poolCreatedAt).getTime();
    if (ageMs < 3_600_000) {
      flags.push("New pool under 1h");
      reasons.push("This pool was created less than 1 hour ago.");
    }
  }
  if (input.fdvUsd != null && input.liquidityUsd != null && input.liquidityUsd > 0 && input.fdvUsd > 20 * input.liquidityUsd) {
    flags.push("FDV is more than 20x liquidity");
    reasons.push("The fully diluted value is more than 20 times the liquidity, which is a thin-market warning.");
  }
  if (input.spikeRatio != null && input.spikeRatio >= 3) {
    flags.push("Volume spike over 3x hourly average");
    reasons.push(`Volume in the last hour is ${input.spikeRatio.toFixed(1)}x the 24h hourly average.`);
  }
  if (input.organicStatus === "wash_suspect") {
    flags.push("Wash-like volume anomaly");
    reasons.push("1h volume exceeds 2x pool liquidity with near-1:1 buy/sell counts, suggesting possible wash trading.");
  }
  if (
    input.volume24h != null &&
    input.liquidityUsd != null &&
    input.liquidityUsd > 0 &&
    input.volume24h / input.liquidityUsd > 10
  ) {
    flags.push("Volume looks inflated vs liquidity");
    reasons.push("24h volume is more than 10x liquidity, which can mean wash trading or a short burst.");
  }

  if (reasons.length === 0) {
    reasons.push("No major warning flags from liquidity, age, volume, or price stability.");
  }

  return { score, label: riskLabelFor(score), breakdown, reasons, flags };
}
