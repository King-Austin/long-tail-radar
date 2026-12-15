"use client";

import { useCallback, useEffect, useState } from "react";

interface Receipt {
  label: string;
  detail: string;
  tone: "good" | "warn" | "bad";
}

interface AutopsyResponse {
  address: string;
  symbol: string;
  verdict: "SURVIVES" | "SUSPECT" | "RUGGED";
  confidence: number;
  receipts: Receipt[];
  generatedAt: string;
}

const VERDICT_STYLE: Record<AutopsyResponse["verdict"], { chip: string; bar: string; line: string }> = {
  SURVIVES: { chip: "border-forest/30 bg-forest text-paper", bar: "bg-forest", line: "border-forest/25 bg-forest/[0.06]" },
  SUSPECT: { chip: "border-gold-dark/40 bg-gold/20 text-gold-dark", bar: "bg-gold", line: "border-gold-dark/30 bg-gold/[0.08]" },
  RUGGED: { chip: "border-red-700/30 bg-red-700 text-paper", bar: "bg-red-700", line: "border-red-700/25 bg-red-700/[0.06]" },
};

const TONE_DOT: Record<Receipt["tone"], string> = {
  good: "bg-forest",
  warn: "bg-gold",
  bad: "bg-ember",
};

const TONE_TEXT: Record<Receipt["tone"], string> = {
  good: "text-forest",
  warn: "text-gold-dark",
  bad: "text-ember",
};

export default function AutopsyPanel({ address }: { address: string }) {
  const [data, setData] = useState<AutopsyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/autopsy/${encodeURIComponent(address)}`);
      if (!res.ok) throw new Error("Autopsy could not read this token.");
      setData((await res.json()) as AutopsyResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autopsy could not read this token.");
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    load();
  }, [load]);

  const style = data ? VERDICT_STYLE[data.verdict] : null;

  return (
    <section
      aria-label="Pool autopsy"
      className={`mb-6 overflow-hidden rounded-xl border shadow-sm ${style ? style.line : "border-sand bg-cream"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/70 px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Pool autopsy</h2>
          <p className="text-xs text-taupe">Every onchain signal on this token, with the receipts.</p>
        </div>
        {data && (
          <div className="flex items-center gap-2">
            <span className={`rounded-full border px-3 py-1 font-mono text-xs font-bold uppercase tracking-[0.08em] ${style?.chip}`}>
              {data.verdict}
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-ink">{data.confidence}%</span>
          </div>
        )}
      </div>

      {loading && (
        <div className="space-y-2 p-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-6 animate-pulse rounded bg-sand/40" />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <p className="text-sm text-ember">{error}</p>
          <button
            type="button"
            onClick={load}
            className="rounded-md border border-sand bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand/40"
          >
            Retry
          </button>
        </div>
      )}

      {data && !loading && (
        <ul className="divide-y divide-sand/60">
          {data.receipts.map((r) => (
            <li key={r.label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
              <span className="flex items-center gap-2 text-xs font-medium text-ink">
                <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[r.tone]}`} aria-hidden="true" />
                {r.label}
              </span>
              <span className={`font-mono text-xs tabular-nums ${TONE_TEXT[r.tone]}`}>{r.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
