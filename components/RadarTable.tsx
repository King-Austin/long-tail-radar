"use client";

import Link from "next/link";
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
  spikeRatio: number | null;
  spikeBadge: string | null;
  poolCreatedAt: string | null;
  dex: string;
  risk: { score: number; label: string };
}

function fmtUsd(value: number | null): string {
  if (value == null) return "n/a";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}k`;
  return `$${value.toFixed(2)}`;
}

function fmtPrice(value: string | null): string {
  if (!value) return "n/a";
  const n = Number(value);
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1) return `$${n.toFixed(4)}`;
  if (n >= 0.0001) return `$${n.toFixed(6)}`;
  return `$${n.toExponential(2)}`;
}

function poolAgeLabel(createdAt: string | null): string {
  if (!createdAt) return "n/a";
  const ageMs = Date.now() - new Date(createdAt).getTime();
  const minutes = Math.floor(ageMs / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function changeClass(value: string | null): string {
  if (!value) return "text-taupe";
  return Number(value) >= 0 ? "text-forest font-medium" : "text-red-700 font-medium";
}

export default function RadarTable({ rows }: { rows: RadarRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-sand bg-cream shadow-sm">
      <table className="w-full min-w-[900px] text-sm">
        <thead>
          <tr className="border-b border-sand bg-paper/60 text-left text-xs font-semibold uppercase tracking-wide text-taupe">
            <th className="px-4 py-3">Token</th>
            <th className="px-4 py-3">Price USD</th>
            <th className="px-4 py-3">Change 1h / 24h</th>
            <th className="px-4 py-3">Liquidity</th>
            <th className="px-4 py-3">Market cap / FDV</th>
            <th className="px-4 py-3">Volume 24h</th>
            <th className="px-4 py-3">Spike</th>
            <th className="px-4 py-3">Pool age</th>
            <th className="px-4 py-3">DEX</th>
            <th className="px-4 py-3">Risk</th>
            <th className="px-4 py-3">Watch</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.poolAddress} className="border-b border-sand/70 transition-colors hover:bg-paper/70">
              <td className="px-4 py-3">
                <Link href={`/token/${row.tokenAddress}`} className="font-semibold text-forest hover:underline">
                  {row.symbol || row.name || row.tokenAddress.slice(0, 8)}
                </Link>
                <div className="text-xs text-taupe">{row.name}</div>
              </td>
              <td className="px-4 py-3 font-mono tabular-nums text-ink">{fmtPrice(row.priceUsd)}</td>
              <td className="px-4 py-3 font-mono tabular-nums">
                <span className={changeClass(row.priceChange1h)}>
                  {row.priceChange1h ? `${Number(row.priceChange1h).toFixed(1)}%` : "n/a"}
                </span>
                <span className="text-taupe"> / </span>
                <span className={changeClass(row.priceChange24h)}>
                  {row.priceChange24h ? `${Number(row.priceChange24h).toFixed(1)}%` : "n/a"}
                </span>
              </td>
              <td className="px-4 py-3 font-mono tabular-nums text-ink">{fmtUsd(row.liquidityUsd)}</td>
              <td className="px-4 py-3 font-mono tabular-nums text-ink">
                {fmtUsd(row.marketCapUsd)} / {fmtUsd(row.fdvUsd)}
              </td>
              <td className="px-4 py-3 font-mono tabular-nums text-ink">{fmtUsd(row.volume24h)}</td>
              <td className="px-4 py-3">
                {row.spikeBadge ? (
                  <span className="rounded-full border border-ember/25 bg-ember/10 px-2 py-0.5 text-xs font-medium text-ember">
                    {row.spikeBadge}
                  </span>
                ) : (
                  <span className="text-taupe">-</span>
                )}
              </td>
              <td className="px-4 py-3 font-mono tabular-nums text-taupe">{poolAgeLabel(row.poolCreatedAt)}</td>
              <td className="px-4 py-3 capitalize text-ink">{row.dex || "-"}</td>
              <td className="px-4 py-3">
                <RiskBadge score={row.risk.score} label={row.risk.label} />
              </td>
              <td className="px-4 py-3">
                <WatchlistButton
                  tokenAddress={row.tokenAddress}
                  poolAddress={row.poolAddress}
                  addedPriceUsd={row.priceUsd}
                  compact
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
