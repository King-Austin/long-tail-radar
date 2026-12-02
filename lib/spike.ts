// Volume spike detector.
// For each pool, compare volume in the last 1h to the average hourly
// volume over the last 24h. Spike if the ratio is 3x or more.

export const SPIKE_THRESHOLD = 3;

export interface SpikeInput {
  /** Volume in the last 1 hour, USD. */
  volume1h: number | null;
  /** Volume in the last 24 hours, USD. */
  volume24h: number | null;
}

export interface SpikeResult {
  /** 1h volume divided by the 24h average hourly volume. Null when it cannot be calculated. */
  ratio: number | null;
  isSpike: boolean;
  /** e.g. "3.4x spike", or null when there is no spike. */
  badge: string | null;
  averageHourlyVolume24h: number | null;
}

export function detectSpike(input: SpikeInput): SpikeResult {
  if (input.volume1h == null || input.volume24h == null || input.volume24h <= 0) {
    return { ratio: null, isSpike: false, badge: null, averageHourlyVolume24h: null };
  }
  const averageHourlyVolume24h = input.volume24h / 24;
  if (averageHourlyVolume24h <= 0) {
    return { ratio: null, isSpike: false, badge: null, averageHourlyVolume24h };
  }
  const ratio = input.volume1h / averageHourlyVolume24h;
  const isSpike = ratio >= SPIKE_THRESHOLD;
  return {
    ratio,
    isSpike,
    badge: isSpike ? `${ratio.toFixed(1)}x spike` : null,
    averageHourlyVolume24h,
  };
}
