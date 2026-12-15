"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RadarTable, { type RadarRow } from "@/components/RadarTable";
import { readLocalWatchlist, writeLocalWatchlist } from "@/components/WatchlistButton";

type Tab = "trending" | "new" | "top" | "watchlist";
type Lens = "all" | "safe_spikes" | "fresh_liquid" | "thin_market";

const TABS: { id: Tab; label: string }[] = [
  { id: "trending", label: "Trending pools" },
  { id: "new", label: "New pools" },
  { id: "top", label: "Top pools" },
  { id: "watchlist", label: "Watchlist" },
];

const LENSES: { id: Lens; label: string; hint: string }[] = [
  { id: "all", label: "All pools", hint: "Default filters" },
  { id: "safe_spikes", label: "Safe spikes", hint: "Risk 70+ & 3x+ volume spike" },
  { id: "fresh_liquid", label: "Fresh & liquid", hint: "Under 24h & $10k+ liquidity" },
  { id: "thin_market", label: "Thin-market alerts", hint: "FDV > 20x liquidity" },
];

function fmtCompactUsd(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${value.toFixed(0)}`;
}

function csvCell(val: unknown): string {
  const s = val == null ? "" : String(val);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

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
  const [lens, setLens] = useState<Lens>("all");
  const [addedPrices, setAddedPrices] = useState<Record<string, string | null>>({});

  const applyLens = (next: Lens) => {
    setLens(next);
    if (next === "all") {
      setPoolAge("any");
      setMinLiquidity("5000");
      setSort("volume24h");
    } else if (next === "safe_spikes") {
      setPoolAge("any");
      setMinLiquidity("5000");
      setSort("spiking");
    } else if (next === "fresh_liquid") {
      setPoolAge("24h");
      setMinLiquidity("10000");
      setSort("poolAge");
    } else if (next === "thin_market") {
      setPoolAge("any");
      setMinLiquidity("0");
      setSort("volume24h");
    }
  };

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
        const localItems = readLocalWatchlist();
        const priceMap: Record<string, string | null> = {};
        for (const item of localItems) priceMap[item.tokenAddress] = item.addedPriceUsd;
        let addresses = localItems.map((i) => i.tokenAddress);
        // Also check Postgres watchlist if configured.
        const wlRes = await fetch("/api/watchlist").catch(() => null);
        if (wlRes?.ok) {
          const wlJson = await wlRes.json().catch(() => null);
          if (wlJson && !wlJson.dbUnavailable && Array.isArray(wlJson.items) && wlJson.items.length > 0) {
            const dbAddresses = wlJson.items.map((i: { tokenAddress: string }) => i.tokenAddress);
            for (const i of wlJson.items as { tokenAddress: string; addedPriceUsd?: string | null }[]) {
              if (i.addedPriceUsd != null) priceMap[i.tokenAddress] = i.addedPriceUsd;
            }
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
        setAddedPrices(priceMap);
        if (addresses.length === 0) {
          setRows([]);
          setCached(false);
          setUpdatedAt(new Date());
          setLoading(false);
          return;
        }
        params.set("addresses", addresses.join(","));
      } else {
        setAddedPrices({});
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

  const visibleRows = useMemo(() => {
    let filtered = rows;
    if (lens === "safe_spikes") {
      filtered = rows.filter((r) => r.risk.score >= 70 && (r.spikeRatio ?? 0) >= 3);
    } else if (lens === "thin_market") {
      filtered = rows.filter((r) => (r.risk.flags ?? []).includes("FDV is more than 20x liquidity"));
    }
    return filtered.slice(0, 50);
  }, [rows, lens]);

  const [spikeNote, setSpikeNote] = useState<string | null>(null);

  // Send an email/Telegram alert when a 3x+ spike shows up, at most once per token per hour.
  useEffect(() => {
    const spiking = visibleRows.filter((r) => (r.spikeRatio ?? 0) >= 3).slice(0, 2);
    if (spiking.length === 0) return;
    const KEY = "ltr_notified_v1";
    let sent: Record<string, number> = {};
    try {
      sent = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
    } catch {
      sent = {};
    }
    const now = Date.now();
    for (const r of spiking) {
      if (now - (sent[r.tokenAddress] ?? 0) < 3_600_000) continue;
      sent[r.tokenAddress] = now;
      fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokenAddress: r.tokenAddress,
          symbol: r.symbol,
          spikeRatio: r.spikeRatio,
          priceUsd: r.priceUsd,
          liquidityUsd: r.liquidityUsd,
          riskScore: r.risk.score,
        }),
      })
        .then((res) => res.json())
        .then((j: { sent?: boolean }) => {
          if (j.sent) setSpikeNote(`Spike alert sent for ${r.symbol || r.tokenAddress.slice(0, 6)}`);
        })
        .catch(() => undefined);
    }
    try {
      window.localStorage.setItem(KEY, JSON.stringify(sent));
    } catch {
      // Storage blocked: next visit may re-alert, the server cooldown still holds.
    }
  }, [visibleRows]);

  const pulse = useMemo(() => {
    const spikingCount = visibleRows.filter((r) => (r.spikeRatio ?? 0) >= 3).length;
    const lowerRiskCount = visibleRows.filter((r) => r.risk.score >= 70).length;
    const liqs = visibleRows
      .map((r) => r.liquidityUsd)
      .filter((n): n is number => n != null && Number.isFinite(n))
      .sort((a, b) => a - b);
    const medianLiq = liqs.length > 0 ? liqs[Math.floor(liqs.length / 2)] : null;
    const dexVol = new Map<string, number>();
    for (const r of visibleRows) {
      if (!r.dex) continue;
      dexVol.set(r.dex, (dexVol.get(r.dex) ?? 0) + (r.volume24h ?? 0));
    }
    let topDex = "n/a";
    let topDexVol = -1;
    for (const [d, v] of dexVol.entries()) {
      if (v > topDexVol) {
        topDex = d;
        topDexVol = v;
      }
    }
    return {
      total: visibleRows.length,
      spikingCount,
      lowerRiskCount,
      medianLiq,
      topDex,
    };
  }, [visibleRows]);

  const exportCsv = () => {
    const headers = [
      "Symbol",
      "Name",
      "TokenAddress",
      "PoolAddress",
      "DEX",
      "PriceUSD",
      "Change1hPct",
      "Change24hPct",
      "LiquidityUSD",
      "MarketCapUSD",
      "FDVUSD",
      "Volume24hUSD",
      "BuyRatioPct",
      "AvgTradeUSD",
      "SpikeRatio",
      "RiskScore",
      "RiskLabel",
      "RiskFlags",
    ];
    const lines = [
      headers.join(","),
      ...visibleRows.map((r) =>
        [
          r.symbol,
          r.name,
          r.tokenAddress,
          r.poolAddress,
          r.dex,
          r.priceUsd,
          r.priceChange1h,
          r.priceChange24h,
          r.liquidityUsd,
          r.marketCapUsd,
          r.fdvUsd,
          r.volume24h,
          r.buyRatioPct,
          r.avgTradeUsd != null ? r.avgTradeUsd.toFixed(2) : "",
          r.spikeRatio != null ? r.spikeRatio.toFixed(2) : "",
          r.risk.score,
          r.risk.label,
          (r.risk.flags ?? []).join("; "),
        ]
          .map(csvCell)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `long-tail-radar-${tab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
        {spikeNote && (
          <p className="mt-1 inline-block rounded-full border border-gold-dark/40 bg-gold/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-gold-dark">
            {spikeNote}
          </p>
        )}
      </header>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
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
        <button
          type="button"
          onClick={exportCsv}
          disabled={visibleRows.length === 0}
          className="rounded-md border border-sand bg-cream px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-sand/40 disabled:opacity-40"
        >
          Export CSV ({visibleRows.length})
        </button>
      </div>

      {/* Live Market Pulse Strip */}
      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-sand bg-cream px-4 py-3 shadow-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-taupe">Pools scanned</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-ink">{pulse.total}</div>
        </div>
        <div className="rounded-xl border border-sand bg-cream px-4 py-3 shadow-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-taupe">Spiking now (3x+)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-ember">{pulse.spikingCount}</div>
        </div>
        <div className="rounded-xl border border-sand bg-cream px-4 py-3 shadow-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-taupe">Lower risk (70+)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-forest">{pulse.lowerRiskCount}</div>
        </div>
        <div className="rounded-xl border border-sand bg-cream px-4 py-3 shadow-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-taupe">Median liq / Top DEX</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
            {fmtCompactUsd(pulse.medianLiq)}{" "}
            <span className="font-sans font-normal text-taupe">/</span>{" "}
            <span className="capitalize">{pulse.topDex}</span>
          </div>
        </div>
      </section>

      {/* 1-Click Analytical Lenses */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-taupe">Lenses:</span>
        {LENSES.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.hint}
            onClick={() => applyLens(item.id)}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              lens === item.id
                ? "border border-forest bg-forest/10 text-forest"
                : "border border-sand bg-cream text-taupe hover:text-ink"
            }`}
          >
            {item.label}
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
      {!loading && !error && visibleRows.length > 0 && (
        <RadarTable rows={visibleRows} addedPrices={tab === "watchlist" ? addedPrices : undefined} />
      )}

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
