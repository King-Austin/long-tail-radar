"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PriceChart, { type Candle } from "@/components/PriceChart";
import RiskBadge from "@/components/RiskBadge";
import WatchlistButton from "@/components/WatchlistButton";

interface Trade {
  id: string;
  kind?: string;
  priceUsd?: string;
  volumeUsd?: string;
  time?: string;
  txHash?: string;
}

interface TopPool {
  address: string;
  name?: string;
  dex?: string;
  liquidityUsd: number | null;
  priceUsd: string | null;
}

interface TokenDetail {
  address: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  priceUsd: string | null;
  liquidityUsd: number | null;
  marketCapUsd: string | null;
  fdvUsd: string | null;
  volume1h: string | null;
  volume24h: string | null;
  priceChange1h: string | null;
  priceChange6h: string | null;
  priceChange24h: string | null;
  txnsBuys24h: number | null;
  txnsSells24h: number | null;
  poolAddress: string | null;
  poolCreatedAt: string | null;
  dex: string | null;
  risk: {
    score: number;
    label: string;
    breakdown: { liquidity: number; volumeConsistency: number; poolAge: number; priceStability: number };
    reasons: string[];
    flags: string[];
  } | null;
  candles: Candle[];
  trades: Trade[];
  topPools: TopPool[];
  info: { websites?: string[]; socials?: string[] };
  cached: boolean;
}

function fmtUsd(value: string | number | null | undefined): string {
  if (value == null || value === "") return "n/a";
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(2)}k`;
  return `$${n.toFixed(2)}`;
}

export default function TokenPage({ params }: { params: { address: string } }) {
  const address = params.address;
  const [detail, setDetail] = useState<TokenDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<"minute" | "hour" | "day">("hour");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/token/${encodeURIComponent(address)}?timeframe=${timeframe}`);
      if (!res.ok) throw new Error("Failed to load token detail.");
      setDetail(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load token detail.");
    } finally {
      setLoading(false);
    }
  }, [address, timeframe]);

  useEffect(() => {
    load();
  }, [load]);

  const copyAddress = async () => {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return <main className="mx-auto max-w-7xl px-4 py-8"><p className="text-slate-400">Loading token...</p></main>;
  if (error || !detail) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <p className="rounded bg-red-900/40 px-4 py-3 text-red-200">{error ?? "Token not found."}</p>
        <Link href="/" className="mt-4 inline-block text-emerald-400 underline">Back to Radar</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <Link href="/" className="text-sm text-emerald-400 underline">Back to Radar</Link>

      <header className="mt-4 flex flex-wrap items-center gap-4">
        {detail.imageUrl && <img src={detail.imageUrl} alt={detail.symbol ?? ""} className="h-12 w-12 rounded-full" />}
        <div>
          <h1 className="text-3xl font-bold">{detail.symbol ?? "Unknown"} {detail.name ? <span className="text-lg font-normal text-slate-400">/ {detail.name}</span> : null}</h1>
          <p className="text-sm text-slate-400">
            <span className="break-all">{address}</span>{" "}
            <button onClick={copyAddress} className="ml-2 rounded bg-slate-800 px-2 py-1 text-xs">{copied ? "Copied" : "Copy"}</button>{" "}
            <a href={`https://solscan.io/token/${address}`} target="_blank" rel="noreferrer" className="text-emerald-400 underline">Solscan</a>
          </p>
        </div>
        <div className="ml-auto">
          <WatchlistButton tokenAddress={address} poolAddress={detail.poolAddress} />
        </div>
      </header>

      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Price", detail.priceUsd ? `$${Number(detail.priceUsd).toFixed(8)}` : "n/a"],
          ["Liquidity", fmtUsd(detail.liquidityUsd)],
          ["Market cap", fmtUsd(detail.marketCapUsd)],
          ["FDV", fmtUsd(detail.fdvUsd)],
          ["Volume 1h", fmtUsd(detail.volume1h)],
          ["Volume 24h", fmtUsd(detail.volume24h)],
          ["Price change 1h", detail.priceChange1h ? `${Number(detail.priceChange1h).toFixed(2)}%` : "n/a"],
          ["Price change 24h", detail.priceChange24h ? `${Number(detail.priceChange24h).toFixed(2)}%` : "n/a"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-slate-900 p-4">
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-1 text-lg font-semibold">{value}</p>
          </div>
        ))}
      </section>

      <p className="mt-3 text-sm text-slate-400">
        Buys 24h: {detail.txnsBuys24h ?? "n/a"} - Sells 24h: {detail.txnsSells24h ?? "n/a"} - Price change 6h:{" "}
        {detail.priceChange6h ? `${Number(detail.priceChange6h).toFixed(2)}%` : "n/a"} - DEX: {detail.dex ?? "n/a"}
        {detail.cached ? " - Showing cached data" : ""} - Data by CoinGecko
      </p>

      {detail.risk && (
        <section className="mt-6 rounded-lg bg-slate-900 p-4">
          <h2 className="text-xl font-semibold">Risk score</h2>
          <div className="mt-3 flex items-center gap-4">
            <span className="text-4xl font-bold">{detail.risk.score}</span>
            <RiskBadge score={detail.risk.score} label={detail.risk.label} />
          </div>
          <p className="mt-3 text-sm text-slate-400">
            Liquidity {detail.risk.breakdown.liquidity}/40 - Volume consistency {detail.risk.breakdown.volumeConsistency}/30 - Pool age{" "}
            {detail.risk.breakdown.poolAge}/15 - Price stability {detail.risk.breakdown.priceStability}/15. The math is shown, not hidden.
          </p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {detail.risk.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
          {detail.risk.flags.length > 0 && (
            <p className="mt-2 text-sm text-amber-300">Flags: {detail.risk.flags.join(", ")}</p>
          )}
        </section>
      )}

      <section className="mt-6 rounded-lg bg-slate-900 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Price chart</h2>
          <div className="flex gap-2">
            {(["minute", "hour", "day"] as const).map((tf) => (
              <button key={tf} onClick={() => setTimeframe(tf)} className={`rounded px-3 py-1 text-sm ${timeframe === tf ? "bg-emerald-500 text-slate-950" : "bg-slate-800"}`}>
                {tf === "minute" ? "1m" : tf === "hour" ? "1h" : "1d"}
              </button>
            ))}
          </div>
        </div>
        <PriceChart candles={detail.candles} />
      </section>

      <section className="mt-6 rounded-lg bg-slate-900 p-4">
        <h2 className="text-xl font-semibold">Recent trades</h2>
        {detail.trades.length === 0 ? (
          <p className="mt-2 text-slate-400">No recent trades returned for this pool.</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead><tr className="text-left text-slate-400"><th>Type</th><th>Price USD</th><th>Volume USD</th><th>Time</th></tr></thead>
            <tbody>
              {detail.trades.slice(0, 20).map((t) => (
                <tr key={t.id} className="border-t border-slate-800">
                  <td className="py-2">{t.kind ?? "-"}</td>
                  <td>{t.priceUsd ? `$${Number(t.priceUsd).toFixed(6)}` : "n/a"}</td>
                  <td>{fmtUsd(t.volumeUsd)}</td>
                  <td>{t.time ? new Date(t.time).toLocaleTimeString() : "n/a"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-6 rounded-lg bg-slate-900 p-4">
        <h2 className="text-xl font-semibold">Top pools</h2>
        {detail.topPools.length === 0 ? (
          <p className="mt-2 text-slate-400">No pools returned for this token.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {detail.topPools.map((p) => (
              <li key={p.address} className="flex justify-between border-t border-slate-800 py-2">
                <span>{p.name ?? p.address} - {p.dex ?? "Unknown DEX"}</span>
                <span>{fmtUsd(p.liquidityUsd)}</span>
              </li>
            ))}
          </ul>
        )}
        {(detail.info.websites?.length || detail.info.socials?.length) ? (
          <p className="mt-3 text-sm text-slate-400">
            Websites: {detail.info.websites?.join(", ") ?? "-"} - Socials: {detail.info.socials?.join(", ") ?? "-"}
          </p>
        ) : null}
      </section>

      <footer className="mt-8 text-sm text-slate-500">Data by CoinGecko. Research tool, not financial advice.</footer>
    </main>
  );
}
