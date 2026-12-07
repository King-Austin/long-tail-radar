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

function sinceAddedDelta(currentPrice: string | null, addedPrice: string | null | undefined): number | null {
  if (!currentPrice || !addedPrice) return null;
  const cur = Number(currentPrice);
  const add = Number(addedPrice);
  if (!Number.isFinite(cur) || !Number.isFinite(add) || add <= 0) return null;
  return ((cur - add) / add) * 100;
}

function compactFlagLabel(flag: string): string {
  if (flag === "FDV is more than 20x liquidity") return "FDV >20x liq";
  if (flag === "Volume spike over 3x hourly average") return "3x+ spike";
  if (flag === "Volume looks inflated vs liquidity") return "Vol >10x liq";
  if (flag === "New pool under 1h") return "New <1h";
  return flag;
}

export default function RadarTable({
  rows,
  addedPrices,
}: {
  rows: RadarRow[];
  addedPrices?: Record<string, string | null>;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-sand bg-cream shadow-sm">
      <table className="w-full min-w-[1040px] text-sm">
        <thead>
          <tr className="border-b border-sand bg-paper/60 text-left text-xs font-semibold uppercase tracking-wide text-taupe">
            <th className="px-4 py-3">Token</th>
            <th className="px-4 py-3">Price USD</th>
            <th className="px-4 py-3">Change 1h / 24h</th>
            <th className="px-4 py-3">Liquidity</th>
            <th className="px-4 py-3">Market cap / FDV</th>
            <th className="px-4 py-3">Volume 24h</th>
            <th className="px-4 py-3">Buy / Sell 24h</th>
            <th className="px-4 py-3">Spike</th>
            <th className="px-4 py-3">Age / DEX</th>
            <th className="px-4 py-3">Risk &amp; Flags</th>
            <th className="px-4 py-3">Watch</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const delta = addedPrices ? sinceAddedDelta(row.priceUsd, addedPrices[row.tokenAddress]) : null;
            const flags = row.risk.flags ?? [];
            const visibleFlags = flags.slice(0, 2);
            const extraFlagCount = Math.max(0, flags.length - visibleFlags.length);
            const buyPct = row.buyRatioPct;

            return (
              <tr key={row.poolAddress} className="border-b border-sand/70 transition-colors hover:bg-paper/70">
                <td className="px-4 py-3">
                  <Link href={`/token/${row.tokenAddress}`} className="font-semibold text-forest hover:underline">
                    {row.symbol || row.name || row.tokenAddress.slice(0, 8)}
                  </Link>
                  <div className="max-w-[160px] truncate text-xs text-taupe">{row.name}</div>
                </td>
                <td className="px-4 py-3 font-mono tabular-nums text-ink">
                  <div>{fmtPrice(row.priceUsd)}</div>
                  {delta != null && (
                    <div className={`text-[11px] font-medium ${delta >= 0 ? "text-forest" : "text-red-700"}`}>
                      {delta >= 0 ? "+" : ""}
                      {delta.toFixed(1)}% added
                    </div>
                  )}
                </td>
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
                  {buyPct != null ? (
                    <div className="w-28">
                      <div className="flex justify-between font-mono text-[11px] tabular-nums">
                        <span className="font-medium text-forest">{buyPct}% buys</span>
                        <span className="text-taupe">Avg {fmtUsd(row.avgTradeUsd)}</span>
                      </div>
                      <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-red-700/25">
                        <div className="h-full bg-forest" style={{ width: `${buyPct}%` }} />
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-taupe">n/a</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {row.spikeBadge ? (
                    <span className="rounded-full border border-ember/25 bg-ember/10 px-2 py-0.5 text-xs font-medium text-ember">
                      {row.spikeBadge}
                    </span>
                  ) : (
                    <span className="text-taupe">-</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="font-mono text-xs tabular-nums text-ink">{poolAgeLabel(row.poolCreatedAt)}</div>
                  <div className="text-xs capitalize text-taupe">{row.dex || "-"}</div>
                </td>
                <td className="px-4 py-3">
                  <RiskBadge score={row.risk.score} label={row.risk.label} />
                  {visibleFlags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {visibleFlags.map((flag) => (
                        <span
                          key={flag}
                          title={flag}
                          className="rounded border border-sand bg-paper px-1.5 py-0.5 text-[10px] font-medium text-taupe"
                        >
                          {compactFlagLabel(flag)}
                        </span>
                      ))}
                      {extraFlagCount > 0 && (
                        <span
                          title={flags.slice(2).join(", ")}
                          className="rounded border border-sand bg-paper px-1.5 py-0.5 text-[10px] font-medium text-taupe"
                        >
                          +{extraFlagCount}
                        </span>
                      )}
                    </div>
                  )}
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
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
