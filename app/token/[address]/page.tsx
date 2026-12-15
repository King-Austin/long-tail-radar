"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import PriceChart, { type Candle } from "@/components/PriceChart";
import { LiveTradeTape } from "@/components/LiveTradeTape";
import RiskBadge from "@/components/RiskBadge";
import AutopsyPanel from "@/components/AutopsyPanel";
import WatchlistButton from "@/components/WatchlistButton";

type Timeframe = "1m" | "5m" | "1h" | "1d";

interface TokenDetailResponse {
  token: {
    address: string;
    symbol: string;
    name: string;
    imageUrl: string | null;
    decimals: number | null;
    priceUsd: string | null;
    liquidityUsd: number | null;
    marketCapUsd: number | null;
    fdvUsd: number | null;
    volume1h: number | null;
    volume24h: number | null;
    priceChange1h: number | null;
    priceChange6h: number | null;
    priceChange24h: number | null;
    txns24hBuys: number | null;
    txns24hSells: number | null;
    topPoolAddress: string | null;
    topPoolCreatedAt: string | null;
    topDex: string | null;
  };
  risk: {
    score: number;
    label: string;
    breakdown: {
      liquidity: number;
      volumeConsistency: number;
      poolAge: number;
      priceStability: number;
    };
    reasons: string[];
    flags: string[];
  };
  safety: {
    score: number;
    label: string;
    breakdown: {
      gtScore: number;
      authorities: number;
      concentration: number;
      holders: number;
    };
    flags: string[];
    reasons: string[];
    facts: {
      gtScore: number | null;
      gtVerified: boolean;
      mintAuthority: string | null;
      freezeAuthority: string | null;
      isHoneypot: string | null;
      holdersCount: number | null;
      top10Pct: number | null;
      top10PctExLp: number | null;
      developerPct: number | null;
      graduationPct: number | null;
    };
  } | null;
  smartMoney: {
    available: boolean;
    verdict: string;
    text: string;
    score: number;
    scanned: number;
    realTraders: number;
    stillHolding: number;
    likelyBots: number;
    neverBought: number;
    wallets: {
      address: string;
      stance: string | null;
      realizedUsd: number;
      profile: {
        available: boolean;
        label?: string;
        winRate?: number | null;
        realizedUsd?: number | null;
      };
    }[];
    reasons: string[];
  };
  decision: {
    decision: "Buy" | "Watch" | "Avoid";
    reasons: string[];
  };
  spike: {
    ratio: number | null;
    isSpike: boolean;
    badge: string | null;
  };
  candles: Candle[];
  trades: {
    id: string;
    kind: string;
    priceUsd: number | null;
    volumeUsd: number | null;
    fromAmount: number | null;
    toAmount: number | null;
    timestamp: string | null;
    txHash: string | null;
  }[];
  pools: {
    address: string;
    name: string;
    dex: string;
    liquidityUsd: number | null;
    volume24h: number | null;
    priceUsd: string | null;
    createdAt: string | null;
  }[];
  timeframe: Timeframe;
  cached: boolean;
}

const TIMEFRAMES: Timeframe[] = ["1m", "5m", "1h", "1d"];

function fmtUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}k`;
  return `$${value.toFixed(2)}`;
}

function fmtPrice(value: string | number | null | undefined): string {
  if (value == null || value === "") return "n/a";
  const n = Number(value);
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1) return `$${n.toFixed(4)}`;
  if (n >= 0.0001) return `$${n.toFixed(6)}`;
  return `$${n.toExponential(3)}`;
}

function fmtPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function pctClass(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "text-taupe";
  return value >= 0 ? "text-forest font-medium" : "text-red-700 font-medium";
}

function relativeTime(iso: string | null): string {
  if (!iso) return "n/a";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function TokenDetailPage() {
  const params = useParams<{ address: string }>();
  const address = params?.address ?? "";

  const [tf, setTf] = useState<Timeframe>("1h");
  const [selectedPool, setSelectedPool] = useState<string | null>(null);
  const [data, setData] = useState<TokenDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ tf });
      if (selectedPool) qs.set("pool", selectedPool);
      const res = await fetch(`/api/token/${encodeURIComponent(address)}?${qs.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load token details.");
      }
      const json = (await res.json()) as TokenDetailResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load token details.");
    } finally {
      setLoading(false);
    }
  }, [address, tf, selectedPool]);

  useEffect(() => {
    load();
  }, [load]);

  const copyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in some environments.
    }
  };

  if (loading && !data) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Link href="/radar" className="text-sm font-medium text-forest hover:underline">
          &larr; Back to Radar
        </Link>
        <div className="mt-8 rounded-xl border border-sand bg-cream p-8 text-center text-taupe">
          Loading Solana token data from CoinGecko...
        </div>
      </main>
    );
  }

  if (error && !data) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Link href="/radar" className="text-sm font-medium text-forest hover:underline">
          &larr; Back to Radar
        </Link>
        <div className="mt-8 rounded-xl border border-red-700/25 bg-red-700/10 p-6 text-red-900">
          <p className="font-medium">{error}</p>
          <button
            onClick={load}
            className="mt-4 rounded-md bg-forest px-4 py-2 text-sm text-paper hover:bg-forest-light"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!data) return null;

  const { token, risk, safety, smartMoney, decision, spike, candles, trades, pools } = data;
  const decisionBadgeClass =
    decision.decision === "Buy"
      ? "border-forest/30 bg-forest text-paper"
      : decision.decision === "Watch"
        ? "border-gold-dark/40 bg-gold/20 text-gold-dark"
        : "border-red-700/30 bg-red-700 text-paper";
  const formulaRows = [
    { label: "Liquidity", points: risk.breakdown.liquidity, max: 40, rule: "Under $10k = 0, $10k-$50k = 20, $50k-$250k = 32, over $250k = 40" },
    { label: "Volume consistency", points: risk.breakdown.volumeConsistency, max: 30, rule: "24h vol / liquidity ratio: 1-5x = 30, 0.1-1x = 18, over 5x or under 0.1x = 5-15" },
    { label: "Pool age", points: risk.breakdown.poolAge, max: 15, rule: "Under 1h = 0, 1h-24h = 7, 1-7d = 12, over 7d = 15" },
    { label: "Price stability", points: risk.breakdown.priceStability, max: 15, rule: "24h abs change: under 40% = 15, 40-80% = 7, over 80% = 0" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/radar"
          className="text-sm font-medium text-forest hover:underline focus-visible:outline-2 focus-visible:outline-forest"
        >
          &larr; Back to Radar
        </Link>
        <div className="text-xs text-taupe">
          {data.cached ? "Showing cached data - " : ""}Data by CoinGecko
        </div>
      </div>

      {/* Header */}
      <header className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-sand bg-cream p-5 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          {token.imageUrl ? (
            <img
              src={token.imageUrl}
              alt={token.symbol || token.name}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-sand object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sand bg-paper text-sm font-bold text-forest">
              {(token.symbol || token.name || "?").slice(0, 3).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-ink">
                {token.symbol || "Unknown"}
              </h1>
              {token.name && <span className="text-base text-taupe">{token.name}</span>}
              <RiskBadge score={risk.score} label={risk.label} />
              {spike.badge && (
                <span className="rounded-full border border-ember/25 bg-ember/10 px-2.5 py-0.5 text-xs font-medium text-ember">
                  {spike.badge}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-taupe">
              <code className="break-all rounded border border-sand bg-paper px-2 py-1 text-ink">
                {token.address}
              </code>
              <button
                type="button"
                onClick={copyAddress}
                className="rounded border border-sand bg-paper px-2.5 py-1 font-medium text-ink hover:bg-sand/40 focus-visible:outline-2 focus-visible:outline-forest"
              >
                {copied ? "Copied" : "Copy address"}
              </button>
              <a
                href={`https://solscan.io/token/${encodeURIComponent(token.address)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-sand bg-paper px-2.5 py-1 font-medium text-forest hover:bg-sand/40"
              >
                Solscan &nearr;
              </a>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-taupe">Price USD</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-ink">
              {fmtPrice(token.priceUsd)}
            </div>
          </div>
          <WatchlistButton
            tokenAddress={token.address}
            poolAddress={token.topPoolAddress}
            addedPriceUsd={token.priceUsd}
          />
        </div>
      </header>

      {/* Stats Grid */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <div className="rounded-xl border border-sand bg-cream p-3.5 shadow-sm">
          <div className="text-xs text-taupe">Liquidity</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
            {fmtUsd(token.liquidityUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-sand bg-cream p-3.5 shadow-sm">
          <div className="text-xs text-taupe">Market cap / FDV</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
            {fmtUsd(token.marketCapUsd)} / {fmtUsd(token.fdvUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-sand bg-cream p-3.5 shadow-sm">
          <div className="text-xs text-taupe">Volume 1h / 24h</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
            {fmtUsd(token.volume1h)} / {fmtUsd(token.volume24h)}
          </div>
        </div>
        <div className="rounded-xl border border-sand bg-cream p-3.5 shadow-sm">
          <div className="text-xs text-taupe">Txns 24h (Buys / Sells)</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
            <span className="text-forest">{token.txns24hBuys ?? "n/a"}</span>
            <span className="text-taupe"> / </span>
            <span className="text-red-700">{token.txns24hSells ?? "n/a"}</span>
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-sand bg-cream p-3.5 shadow-sm sm:col-span-4 lg:col-span-1">
          <div className="text-xs text-taupe">Change 1h / 6h / 24h</div>
          <div className="mt-1 font-mono text-xs font-semibold tabular-nums">
            <span className={pctClass(token.priceChange1h)}>{fmtPct(token.priceChange1h)}</span>
            <span className="text-taupe"> / </span>
            <span className={pctClass(token.priceChange6h)}>{fmtPct(token.priceChange6h)}</span>
            <span className="text-taupe"> / </span>
            <span className={pctClass(token.priceChange24h)}>{fmtPct(token.priceChange24h)}</span>
          </div>
        </div>
      </section>

      <AutopsyPanel address={token.address} />

      {/* Chart + Transparent Risk Panel */}
      <section className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Price chart (OHLCV)</h2>
              <p className="text-xs text-taupe">
                Pool: {token.topDex || "Solana DEX"} {token.topPoolAddress ? `(${token.topPoolAddress.slice(0, 6)}...)` : ""}
              </p>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Chart timeframe">
              {TIMEFRAMES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTf(item)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    tf === item
                      ? "bg-forest text-paper"
                      : "border border-sand bg-paper text-ink hover:bg-sand/40"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <PriceChart candles={candles} />
          <div className="mt-4">
            <LiveTradeTape
              address={token.address}
              poolAddress={token.topPoolAddress}
              initialTrades={data.trades}
            />
          </div>
        </div>

        {/* Transparent Risk Score Panel */}
        <aside className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Transparent risk score</h2>
            <span className="font-mono text-lg font-bold tabular-nums text-forest">
              {risk.score}/100
            </span>
          </div>
          <p className="mt-1 text-xs text-taupe">
            Higher is safer. Every point comes from the formula below.
          </p>

          <div className="mt-4 space-y-3">
            {formulaRows.map((item) => {
              const pct = Math.round((item.points / item.max) * 100);
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-ink">{item.label}</span>
                    <span className="font-mono tabular-nums text-taupe">
                      {item.points} / {item.max}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-sand/60">
                    <div
                      className="h-full rounded-full bg-forest"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-taupe">{item.rule}</p>
                </div>
              );
            })}
          </div>

          {risk.flags.length > 0 && (
            <div className="mt-4 border-t border-sand pt-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-taupe">Flags</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {risk.flags.map((flag) => (
                  <span
                    key={flag}
                    className="rounded-md border border-ember/25 bg-ember/10 px-2 py-1 text-xs font-medium text-ember"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-sand pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-taupe">Plain reasons</div>
            <ul className="mt-2 space-y-1.5 text-xs text-ink">
              {risk.reasons.map((reason) => (
                <li key={reason} className="leading-relaxed">
                  &bull; {reason}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      {/* Decision + Safety + Smart Money */}
      <section className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">Decision log</h2>
            <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${decisionBadgeClass}`}>
              {decision.decision}
            </span>
          </div>
          <p className="mt-1 text-xs text-taupe">
            Combines risk score, safety hard gates, and smart money stance. Not financial advice.
          </p>
          <ul className="mt-3 space-y-1.5 text-xs text-ink">
            {decision.reasons.map((r) => (
              <li key={r} className="leading-relaxed">
                &bull; {r}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">Contract &amp; holder safety</h2>
            <span className="font-mono text-lg font-bold tabular-nums text-ink">
              {safety ? `${safety.score}/100` : "n/a"}
            </span>
          </div>
          {!safety ? (
            <p className="mt-3 text-xs text-taupe">Token safety info is unavailable for this token.</p>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-sand bg-paper px-2.5 py-2">
                  <div className="text-taupe">GT Score (35%)</div>
                  <div className="font-mono font-semibold text-ink">{safety.breakdown.gtScore}/100</div>
                </div>
                <div className="rounded-lg border border-sand bg-paper px-2.5 py-2">
                  <div className="text-taupe">Authorities (25%)</div>
                  <div className="font-mono font-semibold text-ink">{safety.breakdown.authorities}/100</div>
                </div>
                <div className="rounded-lg border border-sand bg-paper px-2.5 py-2">
                  <div className="text-taupe">Top 10 conc. (25%)</div>
                  <div className="font-mono font-semibold text-ink">{safety.breakdown.concentration}/100</div>
                </div>
                <div className="rounded-lg border border-sand bg-paper px-2.5 py-2">
                  <div className="text-taupe">Holders (15%)</div>
                  <div className="font-mono font-semibold text-ink">{safety.breakdown.holders}/100</div>
                </div>
              </div>
              {safety.flags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {safety.flags.map((f) => (
                    <span key={f} className="rounded-md border border-red-700/25 bg-red-700/10 px-2 py-0.5 text-[11px] font-medium text-red-800">
                      {f}
                    </span>
                  ))}
                </div>
              )}
              <ul className="mt-3 space-y-1 text-xs text-taupe">
                {safety.reasons.slice(0, 4).map((r) => (
                  <li key={r}>&bull; {r}</li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">Smart money</h2>
            <span className="rounded-full border border-sand bg-paper px-2.5 py-0.5 font-mono text-xs font-semibold capitalize text-ink">
              {smartMoney.verdict} · {smartMoney.score}/100
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink">{smartMoney.text}</p>
          {smartMoney.available ? (
            <>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg border border-sand bg-paper py-1.5">
                  <div className="text-taupe">Real</div>
                  <div className="font-mono font-semibold text-ink">{smartMoney.realTraders}</div>
                </div>
                <div className="rounded-lg border border-sand bg-paper py-1.5">
                  <div className="text-taupe">Holding</div>
                  <div className="font-mono font-semibold text-forest">{smartMoney.stillHolding}</div>
                </div>
                <div className="rounded-lg border border-sand bg-paper py-1.5">
                  <div className="text-taupe">Bots skipped</div>
                  <div className="font-mono font-semibold text-taupe">{smartMoney.likelyBots}</div>
                </div>
              </div>
              {smartMoney.wallets.length > 0 && (
                <div className="mt-3 space-y-1.5 text-xs">
                  {smartMoney.wallets.map((w) => (
                    <div key={w.address} className="flex items-center justify-between rounded border border-sand/70 bg-paper px-2.5 py-1.5">
                      <span className="font-mono text-[11px] text-ink">
                        {w.address.slice(0, 4)}...{w.address.slice(-4)}
                      </span>
                      <span className="capitalize text-taupe">{w.profile.label?.replace("_", " ") ?? "unknown"}</span>
                      <span className="font-medium capitalize text-forest">{w.stance ?? "-"}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="mt-2 text-xs text-taupe">
              Top trader profiling covers tokens launched after 1 Sep 2023 (excludes wrapped SOL and stablecoins).
            </p>
          )}
        </div>
      </section>

      {/* Recent Trades + Top Pools */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Recent trades (last 20)</h2>
          {trades.length === 0 ? (
            <p className="py-6 text-center text-sm text-taupe">No recent trades available for this pool.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sand text-taupe">
                    <th className="py-2 pr-3">Side</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2 pr-3">Amount USD</th>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2">Tx</th>
                  </tr>
                </thead>
                <tbody>
                  {trades.map((trade) => (
                    <tr key={trade.id} className="border-b border-sand/60">
                      <td className="py-2 pr-3 font-semibold uppercase">
                        <span className={trade.kind === "buy" ? "text-forest" : "text-red-700"}>
                          {trade.kind}
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-ink">
                        {fmtPrice(trade.priceUsd)}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-ink">
                        {fmtUsd(trade.volumeUsd)}
                      </td>
                      <td className="py-2 pr-3 text-taupe">{relativeTime(trade.timestamp)}</td>
                      <td className="py-2">
                        {trade.txHash ? (
                          <a
                            href={`https://solscan.io/tx/${encodeURIComponent(trade.txHash)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-forest hover:underline"
                          >
                            View
                          </a>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Top Solana pools for this token</h2>
          {pools.length === 0 ? (
            <p className="py-6 text-center text-sm text-taupe">No pools found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sand text-taupe">
                    <th className="py-2 pr-3">Pool</th>
                    <th className="py-2 pr-3">DEX</th>
                    <th className="py-2 pr-3">Liquidity</th>
                    <th className="py-2 pr-3">Volume 24h</th>
                    <th className="py-2">Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {pools.map((pool) => {
                    const active = pool.address === token.topPoolAddress;
                    return (
                      <tr key={pool.address} className="border-b border-sand/60">
                        <td className="py-2 pr-3 font-medium text-ink">{pool.name}</td>
                        <td className="py-2 pr-3 capitalize text-taupe">{pool.dex}</td>
                        <td className="py-2 pr-3 font-mono tabular-nums text-ink">
                          {fmtUsd(pool.liquidityUsd)}
                        </td>
                        <td className="py-2 pr-3 font-mono tabular-nums text-ink">
                          {fmtUsd(pool.volume24h)}
                        </td>
                        <td className="py-2">
                          {active ? (
                            <span className="rounded-full bg-forest/15 px-2 py-0.5 font-medium text-forest">
                              Active
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedPool(pool.address)}
                              className="font-medium text-forest hover:underline"
                            >
                              Load chart
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <footer className="mt-8 border-t border-sand pt-4 text-xs text-taupe">
        Data by CoinGecko. Research tool, not financial advice. Built on Solana.
      </footer>
    </main>
  );
}
