"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import RiskBadge from "./RiskBadge";
import WatchlistButton from "./WatchlistButton";

export interface RadarRow {
  poolAddress: string;
  tokenAddress: string;
  name: string;
  symbol: string;
  priceUsd: string | null;
  priceChange1h: string | null;
  priceChange24h: string | null;
  liquidityUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24h: number | null;
  volume1h: number | null;
  txns24hBuys?: number | null;
  txns24hSells?: number | null;
  buyRatioPct?: number | null;
  avgTradeUsd?: number | null;
  spikeRatio: number | null;
  spikeBadge: string | null;
  poolCreatedAt: string | null;
  dex: string;
  risk: {
    score: number;
    label: string;
    flags?: string[];
    breakdown?: {
      liquidity: number;
      volumeConsistency: number;
      poolAge: number;
      priceStability: number;
    };
  };
}

function fmtUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}k`;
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

function changeClass(value: string | null): string {
  if (!value) return "text-taupe";
  return Number(value) >= 0 ? "text-forest font-medium" : "text-red-700 font-medium";
}

function sinceAddedDelta(currentPrice: string | null, addedPrice: string | null | undefined): number | null {
  if (!currentPrice || !addedPrice) return null;
  const cur = Number(currentPrice);
  const add = Number(addedPrice);
  if (!Number.isFinite(cur) || !Number.isFinite(add) || add <= 0) return null;
  return ((cur - add) / add) * 100;
}

export default function RadarTable({
  rows,
  addedPrices,
}: {
  rows: RadarRow[];
  addedPrices?: Record<string, string | null>;
}) {
  const router = useRouter();

  return (
    <div className="overflow-x-auto rounded-xl border border-sand bg-cream shadow-sm">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-sand bg-paper/60 text-left text-xs font-semibold uppercase tracking-wide text-taupe">
            <th className="px-3 py-2.5">Token</th>
            <th className="px-3 py-2.5">Price USD</th>
            <th className="px-3 py-2.5">Liquidity</th>
            <th className="px-3 py-2.5">Volume 24h</th>
            <th className="px-3 py-2.5">Risk</th>
            <th className="px-3 py-2.5 text-right">Watch</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const delta = addedPrices ? sinceAddedDelta(row.priceUsd, addedPrices[row.tokenAddress]) : null;
            const href = `/token/${row.tokenAddress}`;

            return (
              <tr
                key={row.poolAddress}
                onClick={() => router.push(href)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(href);
                  }
                }}
                tabIndex={0}
                role="link"
                aria-label={`Open ${row.symbol || row.name || row.tokenAddress}`}
                className="cursor-pointer border-b border-sand/70 transition-colors last:border-b-0 hover:bg-paper/70 focus-visible:bg-paper/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-forest"
              >
                <td className="px-3 py-2.5">
                  <Link
                    href={href}
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-forest hover:underline"
                  >
                    {row.symbol || row.name || row.tokenAddress.slice(0, 8)}
                  </Link>
                  <div className="max-w-[180px] truncate text-xs text-taupe">{row.name}</div>
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-ink">
                  <div>{fmtPrice(row.priceUsd)}</div>
                  {delta != null ? (
                    <div className={`text-[11px] font-medium ${delta >= 0 ? "text-forest" : "text-red-700"}`}>
                      {delta >= 0 ? "+" : ""}
                      {delta.toFixed(1)}% added
                    </div>
                  ) : (
                    <div className={`text-[11px] ${changeClass(row.priceChange24h)}`}>
                      {row.priceChange24h ? `${Number(row.priceChange24h).toFixed(1)}% 24h` : "n/a"}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-ink">{fmtUsd(row.liquidityUsd)}</td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-ink">{fmtUsd(row.volume24h)}</td>
                <td className="px-3 py-2.5">
                  <RiskBadge score={row.risk.score} label={row.risk.label} />
                </td>
                <td className="px-3 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                  <WatchlistButton
                    tokenAddress={row.tokenAddress}
                    poolAddress={row.poolAddress}
                    addedPriceUsd={row.priceUsd}
                    compact
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
