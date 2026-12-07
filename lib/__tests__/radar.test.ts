import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateRisk, riskLabelFor } from "../risk.ts";
import { detectSpike, SPIKE_THRESHOLD } from "../spike.ts";

describe("calculateRisk", () => {
  const now = new Date("2026-12-07T00:00:00Z");

  it("scores a mature, liquid, stable pool as Lower risk (100/100)", () => {
    const result = calculateRisk(
      {
        liquidityUsd: 500_000,
        volume24h: 1_000_000, // ratio 2 -> 30 pts
        poolCreatedAt: "2026-11-01T00:00:00Z", // > 7 days -> 15 pts
        priceChange24hPct: 12, // < 40% -> 15 pts
        fdvUsd: 2_000_000,
        spikeRatio: 1.2,
      },
      now
    );

    assert.equal(result.score, 100);
    assert.equal(result.label, "Lower risk");
    assert.deepEqual(result.breakdown, {
      liquidity: 40,
      volumeConsistency: 30,
      poolAge: 15,
      priceStability: 15,
    });
    assert.equal(result.flags.length, 0);
  });

  it("flags low liquidity, new pool, high FDV ratio, and volume spike as High risk", () => {
    const result = calculateRisk(
      {
        liquidityUsd: 5_000, // < 10k -> 0 pts
        volume24h: 100_000, // ratio 20 (>10) -> 15 pts + inflated flag
        poolCreatedAt: "2026-12-06T23:30:00Z", // 30m old -> 0 pts
        priceChange24hPct: 120, // > 80% -> 0 pts
        fdvUsd: 500_000, // 100x liquidity -> flag
        spikeRatio: 4.5, // >= 3 -> flag
      },
      now
    );

    assert.equal(result.score, 15);
    assert.equal(result.label, "High risk");
    assert.ok(result.flags.includes("Low liquidity"));
    assert.ok(result.flags.includes("New pool under 1h"));
    assert.ok(result.flags.includes("FDV is more than 20x liquidity"));
    assert.ok(result.flags.includes("Volume spike over 3x hourly average"));
    assert.ok(result.flags.includes("Volume looks inflated vs liquidity"));
  });

  it("maps score boundaries to labels correctly", () => {
    assert.equal(riskLabelFor(70), "Lower risk");
    assert.equal(riskLabelFor(69), "Medium risk");
    assert.equal(riskLabelFor(40), "Medium risk");
    assert.equal(riskLabelFor(39), "High risk");
  });
});

describe("detectSpike", () => {
  it("flags a spike when 1h volume is >= 3x 24h average hourly volume", () => {
    const result = detectSpike({ volume1h: 36_000, volume24h: 240_000 }); // avg hourly = 10k, ratio = 3.6
    assert.equal(SPIKE_THRESHOLD, 3);
    assert.equal(result.isSpike, true);
    assert.equal(result.badge, "3.6x spike");
  });

  it("does not flag below threshold or with missing data", () => {
    const normal = detectSpike({ volume1h: 20_000, volume24h: 240_000 });
    assert.equal(normal.isSpike, false);
    assert.equal(normal.badge, null);

    const missing = detectSpike({ volume1h: null, volume24h: 240_000 });
    assert.equal(missing.isSpike, false);
    assert.equal(missing.ratio, null);
  });
});
