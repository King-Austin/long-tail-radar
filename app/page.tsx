"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RadarTable, { type RadarRow } from "@/components/RadarTable";
import { readLocalWatchlist, writeLocalWatchlist } from "@/components/WatchlistButton";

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
        minLiquidity: tab === "watchlist" ? "0" : minLiquidity,
        minVolume: tab === "watchlist" ? "0" : minVolume,
        poolAge: tab === "watchlist" ? "any" : poolAge,
        dex: tab === "watchlist" ? "all" : dex,
        hideLowLiquidity: tab === "watchlist" ? "false" : String(hideLowLiquidity),
        q: query,
      });

      if (tab === "watchlist") {
        let addresses = readLocalWatchlist().map((i) => i.tokenAddress);
        // Also check Postgres watchlist if configured.
        const wlRes = await fetch("/api/watchlist").catch(() => null);
        if (wlRes?.ok) {
          const wlJson = await wlRes.json().catch(() => null);
          if (wlJson && !wlJson.dbUnavailable && Array.isArray(wlJson.items) && wlJson.items.length > 0) {
            const dbAddresses = wlJson.items.map((i: { tokenAddress: string }) => i.tokenAddress);
            addresses = Array.from(new Set([...dbAddresses, ...addresses]));
            // Keep local cache in sync with DB items.
            writeLocalWatchlist(
              wlJson.items.map((i: { tokenAddress: string; poolAddress?: string | null; addedPriceUsd?: string | null; createdAt?: string }) => ({
                tokenAddress: i.tokenAddress,
                poolAddress: i.poolAddress ?? null,
                addedPriceUsd: i.addedPriceUsd ?? null,
                createdAt: i.createdAt ?? new Date().toISOString(),
              }))
            );
          }
        }
        if (addresses.length === 0) {
          setRows([]);
          setCached(false);
          setUpdatedAt(new Date());
          setLoading(false);
          return;
        }
        params.set("addresses", addresses.join(","));
      }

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
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Solana Long-Tail Radar
        </h1>
        <p className="mt-2 max-w-2xl text-taupe">
          Find Solana long-tail tokens early and flag the risky ones, using CoinGecko onchain data.
        </p>
        <p className="mt-1.5 font-mono text-xs text-taupe">
          {updatedAt ? `Updated ${secondsAgo}s ago` : "Loading..."}
          {cached ? " - Showing cached data" : ""} - Data by CoinGecko
        </p>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest ${
              tab === t.id
                ? "bg-forest text-paper shadow-sm"
                : "border border-sand bg-cream text-ink hover:bg-sand/40"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-sand bg-cream p-4 shadow-sm">
        <label className="flex flex-col text-xs font-medium text-taupe">
          Search
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Symbol, name, or token address"
            className="mt-1 rounded-md border border-sand bg-paper px-3 py-2 text-sm text-ink placeholder:text-taupe/70 focus:border-forest focus:outline-none"
          />
        </label>
        <label className="flex flex-col text-xs font-medium text-taupe">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="mt-1 rounded-md border border-sand bg-paper px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none">
            <option value="volume24h">Volume 24h</option>
            <option value="liquidity">Liquidity</option>
            <option value="priceChange24h">Price change 24h</option>
            <option value="poolAge">Pool age</option>
            <option value="spiking">Spiking now</option>
          </select>
        </label>
        <label className="flex flex-col text-xs font-medium text-taupe">
          Min liquidity
          <select value={minLiquidity} onChange={(e) => setMinLiquidity(e.target.value)} className="mt-1 rounded-md border border-sand bg-paper px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none">
            <option value="0">Any</option>
            <option value="5000">$5k</option>
            <option value="10000">$10k</option>
            <option value="50000">$50k</option>
            <option value="100000">$100k</option>
          </select>
        </label>
        <label className="flex flex-col text-xs font-medium text-taupe">
          Min volume 24h
          <select value={minVolume} onChange={(e) => setMinVolume(e.target.value)} className="mt-1 rounded-md border border-sand bg-paper px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none">
            <option value="0">Any</option>
            <option value="10000">$10k</option>
            <option value="50000">$50k</option>
            <option value="100000">$100k</option>
          </select>
        </label>
        <label className="flex flex-col text-xs font-medium text-taupe">
          Pool age
          <select value={poolAge} onChange={(e) => setPoolAge(e.target.value)} className="mt-1 rounded-md border border-sand bg-paper px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none">
            <option value="any">Any age</option>
            <option value="1h">Under 1h</option>
            <option value="24h">Under 24h</option>
            <option value="7d">Under 7 days</option>
          </select>
        </label>
        <label className="flex flex-col text-xs font-medium text-taupe">
          DEX
          <select value={dex} onChange={(e) => setDex(e.target.value)} className="mt-1 rounded-md border border-sand bg-paper px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none">
            <option value="all">All</option>
            <option value="Raydium">Raydium</option>
            <option value="Orca">Orca</option>
            <option value="PumpSwap">PumpSwap</option>
            <option value="Meteora">Meteora</option>
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={hideLowLiquidity}
            onChange={(e) => setHideLowLiquidity(e.target.checked)}
            className="h-4 w-4 accent-forest"
          />
          Hide low liquidity
        </label>
        <button
          onClick={load}
          className="rounded-md bg-forest px-4 py-2 text-sm font-medium text-paper transition-colors hover:bg-forest-light focus-visible:outline-2 focus-visible:outline-forest"
        >
          Refresh
        </button>
      </div>

      {loading && <p className="py-10 text-center text-taupe">Loading live Solana pools...</p>}
      {error && !loading && (
        <p className="rounded-lg border border-red-700/25 bg-red-700/10 px-4 py-3 text-sm text-red-900">{error}</p>
      )}
      {!loading && !error && visibleRows.length === 0 && (
        <p className="rounded-xl border border-sand bg-cream py-10 text-center text-taupe">
          {tab === "watchlist"
            ? "Your watchlist is empty. Click + Watch on any token to track it here."
            : "No pools match these filters. Try lowering the minimums."}
        </p>
      )}
      {!loading && !error && visibleRows.length > 0 && <RadarTable rows={visibleRows} />}

      <section className="mt-6 rounded-xl border border-sand bg-cream p-4 text-xs text-taupe shadow-sm">
        <div className="font-display text-sm font-semibold text-ink">Transparent risk score (0 to 100, higher is safer)</div>
        <p className="mt-1">
          Liquidity (40 pts) + Volume consistency (30 pts) + Pool age (15 pts) + Price stability (15 pts).
          70-100 Lower risk, 40-69 Medium risk, 0-39 High risk. Volume spikes are flagged at 3x+ the 24h hourly average.
        </p>
      </section>

      <footer className="mt-8 border-t border-sand pt-4 text-xs text-taupe">
        <p>Data by CoinGecko. Research tool, not financial advice.</p>
        <p className="mt-1">
          Built on Solana. See a token in detail: open it from the table.{" "}
          <Link href="/token/So11111111111111111111111111111111111111112" className="font-medium text-forest underline">
            Example: SOL
          </Link>
        </p>
      </footer>
    </main>
  );
}
