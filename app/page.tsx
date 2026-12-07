"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RiskBadge from "@/components/RiskBadge";
import type { RadarRow } from "@/components/RadarTable";

function fmtUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${value.toFixed(0)}`;
}

function fmtPrice(value: string | null): string {
  if (!value) return "n/a";
  const n = Number(value);
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1) return `$${n.toFixed(4)}`;
  if (n >= 0.0001) return `$${n.toFixed(6)}`;
  return `$${n.toExponential(2)}`;
}

const FORMULA_PARTS = [
  {
    name: "Liquidity",
    points: "40 pts",
    rule: "Under $10k gives 0, $10k to $50k gives 20, $50k to $250k gives 32, and over $250k gives 40.",
  },
  {
    name: "Volume consistency",
    points: "30 pts",
    rule: "24h volume divided by liquidity. Ratios between 1x and 5x score 30. Over 10x drops to 15 and raises an inflated-volume flag.",
  },
  {
    name: "Pool age",
    points: "15 pts",
    rule: "Under 1 hour scores 0, 1 to 24 hours scores 7, 1 to 7 days scores 12, and over 7 days scores 15.",
  },
  {
    name: "Price stability",
    points: "15 pts",
    rule: "24h absolute price change under 40% scores 15, 40% to 80% scores 7, and over 80% scores 0.",
  },
];

export default function LandingPage() {
  const [previewRows, setPreviewRows] = useState<RadarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/radar?tab=trending")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed"))))
      .then((json) => {
        if (!active) return;
        setPreviewRows((json.rows ?? []).slice(0, 5));
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
      {/* Asymmetric Hero + Live Preview */}
      <section className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-sand bg-cream px-3 py-1 text-xs font-medium text-forest">
            Solana pools · CoinGecko Onchain API
          </div>

          <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.12] tracking-tight text-ink sm:text-5xl">
            Spot early Solana pools before the risk catches up.
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-taupe sm:text-lg">
            Long Tail Radar scans trending, new, and top Solana pools every minute. Each pool gets a 0 to 100 score based on liquidity, volume consistency, pool age, and price stability, with the full breakdown visible on screen.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/radar"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-forest-light focus-visible:outline-2 focus-visible:outline-forest"
            >
              Open live radar
            </Link>
            <Link
              href="/token/So11111111111111111111111111111111111111112"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-sand bg-cream px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-sand/40 focus-visible:outline-2 focus-visible:outline-forest"
            >
              Inspect SOL example
            </Link>
          </div>

          <p className="mt-4 text-xs text-taupe">
            Works in your browser with no wallet connect, no login, and no email required.
          </p>
        </div>

        {/* Live Product Proof */}
        <div className="rounded-xl border border-sand bg-cream p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-sand pb-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Live Solana snapshot</h2>
              <p className="text-xs text-taupe">Top 5 trending pools, scored right now</p>
            </div>
            <Link href="/radar" className="text-xs font-medium text-forest hover:underline">
              View all pools &rarr;
            </Link>
          </div>

          {loading && (
            <p className="py-10 text-center text-sm text-taupe">Loading live pools from CoinGecko...</p>
          )}
          {error && !loading && (
            <div className="py-8 text-center text-sm text-taupe">
              Could not load preview right now.{" "}
              <Link href="/radar" className="font-medium text-forest underline">
                Open the full radar
              </Link>
              .
            </div>
          )}
          {!loading && !error && (
            <div className="divide-y divide-sand/70">
              {previewRows.map((row) => (
                <div
                  key={row.poolAddress}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-[120px]">
                    <Link
                      href={`/token/${row.tokenAddress}`}
                      className="font-semibold text-forest hover:underline"
                    >
                      {row.symbol || row.name}
                    </Link>
                    <div className="text-xs capitalize text-taupe">
                      {row.dex || "Solana"} · Liq {fmtUsd(row.liquidityUsd)}
                    </div>
                  </div>

                  <div className="font-mono text-xs tabular-nums text-ink">
                    <div>{fmtPrice(row.priceUsd)}</div>
                    <div className="text-taupe">Vol {fmtUsd(row.volume24h)}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    {row.spikeBadge && (
                      <span className="rounded-full border border-ember/25 bg-ember/10 px-2 py-0.5 text-[11px] font-medium text-ember">
                        {row.spikeBadge}
                      </span>
                    )}
                    <RiskBadge score={row.risk.score} label={row.risk.label} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Transparent Formula Section */}
      <section className="mt-14 border-t border-sand pt-10">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              Every risk score shows its math
            </h2>
            <p className="mt-3 text-base leading-relaxed text-taupe">
              Most token scanners hide behind a single number. Here, every pool is scored out of 100 using four public rules, so you can see whether a low score came from thin liquidity, a brand-new pool, or an 80% swing.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-taupe">
              Pools with 1h volume at least 3x higher than their 24h hourly average also receive a spike badge, and you can sort by spiking pools directly in the radar.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {FORMULA_PARTS.map((part) => (
              <div
                key={part.name}
                className="rounded-xl border border-sand bg-cream p-4 shadow-sm"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-ink">{part.name}</h3>
                  <span className="font-mono text-xs font-semibold text-forest">{part.points}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-taupe">{part.rule}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section className="mt-14 rounded-xl border border-sand bg-cream p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold text-ink">
              What you can check in 30 seconds
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-taupe">
              <li>
                Switch between trending, new, and top Solana pools, or apply one-click lenses like Safe spikes and Fresh &amp; liquid.
              </li>
              <li>
                Read 24h buy and sell pressure alongside average trade size to separate broad buying from a few large swaps.
              </li>
              <li>
                Open any token for OHLCV candlestick charts (1m, 5m, 1h, 1d), the last 20 trades, and all active Solana pools.
              </li>
              <li>
                Save up to 20 tokens to your watchlist to track percentage moves since you added them, or export filtered rows to CSV.
              </li>
            </ul>
          </div>

          <div className="shrink-0">
            <Link
              href="/radar"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-forest px-6 py-3 text-sm font-medium text-paper transition-colors hover:bg-forest-light focus-visible:outline-2 focus-visible:outline-forest"
            >
              Launch Solana Radar
            </Link>
          </div>
        </div>
      </section>

      <footer className="mt-12 border-t border-sand pt-5 text-xs text-taupe">
        Data by CoinGecko. Research tool, not financial advice. Built on Solana.
      </footer>
    </main>
  );
}
