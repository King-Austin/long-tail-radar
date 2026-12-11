// Volume spike detector.
// For each pool, compare volume in the last 1h to the average hourly
// volume over the last 24h. Spike if the ratio is 3x or more.

export const SPIKE_THRESHOLD = 3;

export interface SpikeInput {
  /** Volume in the last 1 hour, USD. */
  volume1h: number | null;
  /** Volume in the last 24 hours, USD. */
  volume24h: number | null;
  /** Optional 1h buy transaction count. */
  buys1h?: number | null;
  /** Optional 1h sell transaction count. */
  sells1h?: number | null;
  /** Optional pool liquidity in USD for volume-to-liquidity anomaly check. */
  liquidityUsd?: number | null;
}

export type OrganicStatus = "organic" | "wash_suspect" | "unknown";

export interface SpikeResult {
  /** 1h volume divided by the 24h average hourly volume. Null when it cannot be calculated. */
  ratio: number | null;
  isSpike: boolean;
  /** e.g. "3.4x spike", or null when there is no spike. */
  badge: string | null;
  averageHourlyVolume24h: number | null;
  /** Buy/sell transaction ratio in the last 1h, when available. */
  buySellRatio: number | null;
  /** Heuristic classification of whether volume looks organic or wash-like. */
  organicStatus: OrganicStatus;
  /** Human-readable label for the organic volume check. */
  organicLabel: string | null;
}

export function detectSpike(input: SpikeInput): SpikeResult {
  const buys = input.buys1h ?? null;
  const sells = input.sells1h ?? null;
  const buySellRatio =
    buys != null && sells != null && sells > 0 ? buys / sells : buys != null && buys > 0 ? buys : null;

  let organicStatus: OrganicStatus = "unknown";
  let organicLabel: string | null = null;

  const volToLiq1h =
    input.volume1h != null && input.liquidityUsd != null && input.liquidityUsd > 0
      ? input.volume1h / input.liquidityUsd
      : null;

  if (volToLiq1h != null && volToLiq1h > 2 && buySellRatio != null && buySellRatio >= 0.85 && buySellRatio <= 1.18) {
    organicStatus = "wash_suspect";
    organicLabel = "Wash-like spike (1h vol >2x liq, balanced buys/sells)";
  } else if (buys != null && sells != null && buys + sells >= 10) {
    organicStatus = "organic";
    organicLabel = buySellRatio != null && buySellRatio >= 1.2 ? "Organic accumulation" : "Active two-way flow";
  }

  if (input.volume1h == null || input.volume24h == null || input.volume24h <= 0) {
    return {
      ratio: null,
      isSpike: false,
      badge: null,
      averageHourlyVolume24h: null,
      buySellRatio,
      organicStatus,
      organicLabel,
    };
  }
  const averageHourlyVolume24h = input.volume24h / 24;
  if (averageHourlyVolume24h <= 0) {
    return {
      ratio: null,
      isSpike: false,
      badge: null,
      averageHourlyVolume24h,
      buySellRatio,
      organicStatus,
      organicLabel,
    };
  }
  const ratio = input.volume1h / averageHourlyVolume24h;
  const isSpike = ratio >= SPIKE_THRESHOLD;
  return {
    ratio,
    isSpike,
    badge: isSpike ? `${ratio.toFixed(1)}x spike` : null,
    averageHourlyVolume24h,
    buySellRatio,
    organicStatus,
    organicLabel,
  };
}
