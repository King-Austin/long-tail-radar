"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import RiskBadge from "@/components/RiskBadge";
import { WalletConnectButton } from "@/components/WalletConnectButton";

interface PortfolioHolding {
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  liquidityUsd: number | null;
  risk: {
    score: number;
    label: string;
    flags: string[];
  } | null;
  spike: {
    badge: string | null;
    organicLabel: string | null;
  } | null;
}

interface PortfolioResponse {
  wallet: string;
  avgRiskScore: number | null;
  highRiskCount: number;
  holdings: PortfolioHolding[];
}

export default function PortfolioPage() {
  const [wallet, setWallet] = useState<string | null>(null);
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPortfolio = useCallback(async (addr: string | null) => {
    setWallet(addr);
    if (!addr) {
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/portfolio?wallet=${encodeURIComponent(addr)}`);
      if (!res.ok) throw new Error("Failed to load portfolio");
      const json = (await res.json()) as PortfolioResponse;
      setData(json);
    } catch {
      setError("Could not analyze wallet holdings right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8">
      <header className="mb-6 border-b border-sand pb-4">
        <Link href="/radar" className="text-xs font-medium text-forest hover:underline">
          ← Back to Live Radar
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">
          Portfolio Risk Consultant
        </h1>
        <p className="mt-1 max-w-xl text-sm text-ink/70">
          Audit the Solana tokens you hold with the same 0–100 risk and wash-trade checks as the radar.
        </p>
      </header>

      {/* Wallet bar: the connect option is always in view */}
      <section className="mb-6 rounded-xl border border-sand bg-cream p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wide text-ink/60">Wallet</div>
            <p className="mt-0.5 text-sm text-ink/80">
              {wallet
                ? "Connected. Read-only scan, rescan anytime."
                : "Connect Phantom or Solflare to scan your SPL holdings. Read-only: no signing, no transactions."}
            </p>
          </div>
          <WalletConnectButton onConnect={loadPortfolio} />
        </div>
      </section>

      {!wallet && (
        <div className="rounded-xl border border-sand bg-cream p-6 shadow-sm sm:p-8">
          <div className="text-center">
            <p className="font-display text-lg font-semibold text-ink">No wallet connected yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink/70">
              Install Phantom or Solflare, then connect above. Your address is only used to read public holdings.
            </p>
          </div>
          <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
            <div className="rounded-lg border border-sand bg-paper p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/80">01 / Risk audit</div>
              <div className="mt-2 text-sm font-semibold text-ink">Every holding scored</div>
              <p className="mt-1 text-xs leading-relaxed text-taupe">
                Each token gets a 0–100 risk score with plain reasons, same math as the radar.
              </p>
            </div>
            <div className="rounded-lg border border-sand bg-paper p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/80">02 / Wash-trade check</div>
              <div className="mt-2 text-sm font-semibold text-ink">Spikes and anomalies</div>
              <p className="mt-1 text-xs leading-relaxed text-taupe">
                Flags 3x+ volume spikes and wash-like trading on the tokens you hold.
              </p>
            </div>
            <div className="rounded-lg border border-sand bg-paper p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/80">03 / Exposure</div>
              <div className="mt-2 text-sm font-semibold text-ink">Value and liquidity</div>
              <p className="mt-1 text-xs leading-relaxed text-taupe">
                Balance, USD value and pool liquidity per token, so thin positions stand out.
              </p>
            </div>
          </div>
          <p className="mt-5 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-taupe/70">
            Install extension → Connect → Scan
          </p>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-sand bg-cream p-8 text-center text-sm text-ink/70">
          Scanning Solana SPL holdings &amp; running CoinGecko risk checks...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {data && !loading && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-sand bg-cream p-4">
              <div className="text-xs uppercase tracking-wide text-ink/60">Holdings Scanned</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink">{data.holdings.length}</div>
            </div>
            <div className="rounded-xl border border-sand bg-cream p-4">
              <div className="text-xs uppercase tracking-wide text-ink/60">Avg Portfolio Risk</div>
              <div className="mt-1 font-mono text-2xl font-bold text-forest">
                {data.avgRiskScore != null ? `${data.avgRiskScore}/100` : "n/a"}
              </div>
            </div>
            <div className="rounded-xl border border-sand bg-cream p-4">
              <div className="text-xs uppercase tracking-wide text-ink/60">High-Risk Flags</div>
              <div className="mt-1 font-mono text-2xl font-bold text-rose-700">{data.highRiskCount}</div>
            </div>
          </div>

          <div className="space-y-3">
            {data.holdings.length === 0 ? (
              <p className="text-sm text-ink/70">No non-zero SPL token balances found.</p>
            ) : (
              data.holdings.map((h) => (
                <div
                  key={h.mint}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sand bg-cream p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/token/${h.mint}`}
                        className="font-display text-base font-semibold text-ink hover:text-forest hover:underline"
                      >
                        {h.symbol}
                      </Link>
                      <span className="text-xs text-ink/60">{h.name}</span>
                      {h.spike?.badge && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-800">
                          {h.spike.badge}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-xs text-ink/70">
                      Balance: {h.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      {h.valueUsd != null ? ` (~$${h.valueUsd.toFixed(2)})` : ""}
                      {h.liquidityUsd != null ? ` · Liq: $${h.liquidityUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : ""}
                    </div>
                    {h.risk?.flags && h.risk.flags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {h.risk.flags.map((f) => (
                          <span key={f} className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-800">
                            {f}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {h.risk ? (
                      <RiskBadge score={h.risk.score} label={h.risk.label} />
                    ) : (
                      <span className="text-xs text-ink/50">Unindexed</span>
                    )}
                    <a
                      href={`https://jup.ag/swap/SOL-${h.mint}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-forest px-3 py-1 text-xs font-medium text-forest hover:bg-forest hover:text-cream"
                    >
                      Trade on Jupiter ↗
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </main>
  );
}
