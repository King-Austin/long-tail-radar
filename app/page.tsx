"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RadarTable, { type RadarRow } from "@/components/RadarTable";

type Tab = "trending" | "new" | "top" | "watchlist";

const TABS: { id: Tab; label: string }[] = [
  { id: "trending", label: "Trending pools" },
  { id: "new", label: "New pools" },
  { id: "top", label: "Top pools" },
  { id: "watchlist", label: "Watchlist" },
];

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("trending");
  const [rows, setRows] = useState<RadarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [secondsAgo, setSecondsAgo] = useState(0);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("volume24h");
  const [minLiquidity, setMinLiquidity] = useState("5000");
  const [minVolume, setMinVolume] = useState("0");
  const [poolAge, setPoolAge] = useState("any");
  const [dex, setDex] = useState("all");
  const [hideLowLiquidity, setHideLowLiquidity] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        tab,
        sort,
        minLiquidity,
        minVolume,
        poolAge,
        dex,
        hideLowLiquidity: String(hideLowLiquidity),
        q: query,
      });
      const res = await fetch(`/api/radar?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load radar data.");
      const json = await res.json();
      setRows(json.rows ?? []);
      setCached(Boolean(json.cached));
      setUpdatedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load radar data.");
    } finally {
      setLoading(false);
    }
  }, [tab, sort, minLiquidity, minVolume, poolAge, dex, hideLowLiquidity, query]);

  // Initial load and 60-second polling.
  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, [load]);

  // "Updated X seconds ago" ticker.
  useEffect(() => {
    const timer = setInterval(() => {
      if (updatedAt) setSecondsAgo(Math.floor((Date.now() - updatedAt.getTime()) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [updatedAt]);

  const visibleRows = useMemo(() => rows.slice(0, 50), [rows]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold">Long Tail Radar</h1>
        <p className="mt-2 text-slate-400">
          Find Solana long-tail tokens early and flag the risky ones, using CoinGecko onchain data.
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {updatedAt ? `Updated ${secondsAgo} seconds ago` : "Loading..."}
          {cached ? " - Showing cached data" : ""} - Data by CoinGecko
        </p>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              tab === t.id ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg bg-slate-900 p-4">
        <label className="flex flex-col text-sm">
          Search
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Symbol, name, or token address"
            className="mt-1 rounded border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
          />
        </label>
        <label className="flex flex-col text-sm">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-800 px-3 py-2">
            <option value="volume24h">Volume 24h</option>
            <option value="liquidity">Liquidity</option>
            <option value="priceChange24h">Price change 24h</option>
            <option value="poolAge">Pool age</option>
            <option value="spiking">Spiking now</option>
          </select>
        </label>
        <label className="flex flex-col text-sm">
          Min liquidity
          <select value={minLiquidity} onChange={(e) => setMinLiquidity(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-800 px-3 py-2">
            <option value="0">Any</option>
            <option value="5000">$5k</option>
            <option value="10000">$10k</option>
            <option value="50000">$50k</option>
            <option value="100000">$100k</option>
          </select>
        </label>
        <label className="flex flex-col text-sm">
          Min volume 24h
          <select value={minVolume} onChange={(e) => setMinVolume(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-800 px-3 py-2">
            <option value="0">Any</option>
            <option value="10000">$10k</option>
            <option value="50000">$50k</option>
            <option value="100000">$100k</option>
          </select>
        </label>
        <label className="flex flex-col text-sm">
          Pool age
          <select value={poolAge} onChange={(e) => setPoolAge(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-800 px-3 py-2">
            <option value="any">Any age</option>
            <option value="1h">Under 1h</option>
            <option value="24h">Under 24h</option>
            <option value="7d">Under 7 days</option>
          </select>
        </label>
        <label className="flex flex-col text-sm">
          DEX
          <select value={dex} onChange={(e) => setDex(e.target.value)} className="mt-1 rounded border border-slate-700 bg-slate-800 px-3 py-2">
            <option value="all">All</option>
            <option value="Raydium">Raydium</option>
            <option value="Orca">Orca</option>
            <option value="PumpSwap">PumpSwap</option>
            <option value="Meteora">Meteora</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hideLowLiquidity} onChange={(e) => setHideLowLiquidity(e.target.checked)} />
          Hide low liquidity
        </label>
        <button onClick={load} className="rounded bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950">
          Refresh
        </button>
      </div>

      {loading && <p className="py-8 text-center text-slate-400">Loading live Solana pools...</p>}
      {error && !loading && <p className="rounded bg-red-900/40 px-4 py-3 text-red-200">{error}</p>}
      {!loading && !error && visibleRows.length === 0 && (
        <p className="py-8 text-center text-slate-400">No pools match these filters. Try lowering the minimums.</p>
      )}
      {!loading && !error && visibleRows.length > 0 && <RadarTable rows={visibleRows} />}

      <footer className="mt-8 text-sm text-slate-500">
        <p>Data by CoinGecko. Research tool, not financial advice.</p>
        <p className="mt-1">
          Built on Solana. See a token in detail: open it from the table.{" "}
          <Link href="/token/So11111111111111111111111111111111111111112" className="text-emerald-400 underline">
            Example: SOL
          </Link>
        </p>
      </footer>
    </main>
  );
}
