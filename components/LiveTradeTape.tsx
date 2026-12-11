"use client";

import { useEffect, useMemo, useState } from "react";

export interface TapeTrade {
  id: string;
  kind: string;
  priceUsd: number | null;
  volumeUsd: number | null;
  timestamp: string | null;
  txHash: string | null;
}

interface LiveTradeTapeProps {
  address: string;
  poolAddress?: string | null;
  initialTrades?: TapeTrade[];
}

export function LiveTradeTape({ address, poolAddress, initialTrades = [] }: LiveTradeTapeProps) {
  const [trades, setTrades] = useState<TapeTrade[]>(initialTrades);
  const [status, setStatus] = useState<"connecting" | "live" | "error">("connecting");

  useEffect(() => {
    const params = new URLSearchParams();
    if (poolAddress) params.set("pool", poolAddress);
    const url = `/api/token/${encodeURIComponent(address)}/stream?${params.toString()}`;
    const es = new EventSource(url);

    es.addEventListener("trades", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as { trades?: TapeTrade[] };
        if (Array.isArray(payload.trades)) {
          setTrades(payload.trades);
          setStatus("live");
        }
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener("error", () => {
      setStatus("error");
    });

    return () => {
      es.close();
    };
  }, [address, poolAddress]);

  const pressure = useMemo(() => {
    let buyUsd = 0;
    let sellUsd = 0;
    for (const t of trades) {
      const vol = t.volumeUsd ?? 0;
      if (t.kind === "buy") buyUsd += vol;
      else if (t.kind === "sell") sellUsd += vol;
    }
    const total = buyUsd + sellUsd;
    const buyPct = total > 0 ? Math.round((buyUsd / total) * 100) : 50;
    return { buyUsd, sellUsd, buyPct, sellPct: 100 - buyPct };
  }, [trades]);

  return (
    <div className="rounded-xl border border-sand bg-cream p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-base font-semibold text-ink">
          Live Trade Tape &amp; Buy/Sell Pressure
        </h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            status === "live"
              ? "bg-emerald-500/15 text-emerald-700"
              : status === "error"
                ? "bg-rose-500/15 text-rose-700"
                : "bg-sand/60 text-ink/70"
          }`}
        >
          {status === "live" ? "LIVE (5s SSE)" : status === "error" ? "RECONNECTING" : "CONNECTING"}
        </span>
      </div>

      {/* Buy vs Sell Pressure Bar */}
      <div className="mb-4">
        <div className="mb-1 flex justify-between text-xs font-medium">
          <span className="text-emerald-700">
            Buys {pressure.buyPct}% (${pressure.buyUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })})
          </span>
          <span className="text-rose-700">
            Sells {pressure.sellPct}% (${pressure.sellUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })})
          </span>
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-sand/60">
          <div className="bg-emerald-600 transition-all duration-300" style={{ width: `${pressure.buyPct}%` }} />
          <div className="bg-rose-600 transition-all duration-300" style={{ width: `${pressure.sellPct}%` }} />
        </div>
      </div>

      {/* Recent Trades */}
      <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-xs">
        {trades.length === 0 ? (
          <p className="text-ink/60">Waiting for trade events...</p>
        ) : (
          trades.slice(0, 15).map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-md border border-sand/70 bg-white/70 px-2.5 py-1.5">
              <span className={t.kind === "buy" ? "font-semibold text-emerald-700" : "font-semibold text-rose-700"}>
                {t.kind.toUpperCase()}
              </span>
              <span className="font-mono text-ink">
                {t.volumeUsd != null ? `$${t.volumeUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "—"}
              </span>
              <span className="font-mono text-ink/70">
                {t.priceUsd != null ? `$${t.priceUsd.toPrecision(4)}` : "—"}
              </span>
              <span className="text-ink/50">
                {t.timestamp ? new Date(t.timestamp).toLocaleTimeString() : "—"}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
