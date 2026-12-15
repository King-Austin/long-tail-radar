"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { RadarRow } from "@/components/RadarTable";
import { WalletConnectButton } from "@/components/WalletConnectButton";
import CubeVideo from "@/components/CubeVideo";

type ShowcaseTab = "radar" | "audit" | "sdk";

function fmtUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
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

function riskChipClass(score: number): string {
  if (score >= 70) return "border-forest/20 bg-forest/10 text-forest";
  if (score >= 40) return "border-gold-dark/30 bg-gold/15 text-gold-dark";
  return "border-ember/25 bg-ember/10 text-ember";
}

const SDK_SNIPPET = `import { calculateRisk, detectSpike } from "@long-tail-radar/core";

const spike = detectSpike({
  volume1h: 185_000,
  volume24h: 920_000,
  buys1h: 412,
  sells1h: 398,
  liquidityUsd: 64_000,
});

const risk = calculateRisk({
  liquidityUsd: 64_000,
  volume24h: 920_000,
  poolCreatedAt: "2026-12-01T00:00:00Z",
  priceChange24hPct: 24,
  spikeRatio: spike.ratio,
  organicStatus: spike.organicStatus,
});`;

const FAQS = [
  {
    q: "How does the 0 to 100 risk score work?",
    a: "Every pool is graded on four numbers: liquidity depth (40 points), 24-hour volume compared to liquidity (30 points), pool age (15 points), and 24-hour price stability (15 points). Higher means safer.",
  },
  {
    q: "How do you spot fake or wash volume?",
    a: "If a pool trades more than twice its liquidity in a single hour while buy and sell counts sit almost 1-to-1, we flag it as a wash-like spike so you can look closer before buying.",
  },
  {
    q: "Do I have to connect a wallet?",
    a: "No. You can browse the radar, inspect charts, and save a watchlist with zero login. Connecting Phantom or Solflare is only needed if you want to scan your own wallet holdings.",
  },
  {
    q: "Can developers or agents use these checks?",
    a: "Yes. Bring your own data key, install our CLI or TypeScript library, and run the same risk and spike checks from your own machine or agent.",
  },
];

const FEATURES = [
  { k: "01", label: "Risk score", title: "Open risk math", body: "Liquidity, volume consistency, pool age and price stability. Every point is shown.", tone: "forest" },
  { k: "02", label: "Volume check", title: "Wash-trade alerts", body: "Flags hourly volume far past liquidity with suspiciously even buy and sell counts.", tone: "gold" },
  { k: "03", label: "Live tape", title: "Buy vs sell pressure", body: "Recent trades roll in with a live bar showing which side leads.", tone: "ember" },
  { k: "04", label: "Wallet audit", title: "Portfolio checkup", body: "Score the tokens you already hold and spot thin liquidity early.", tone: "forest" },
  { k: "05", label: "For devs", title: "Drop-in library", body: "Run the exact same risk and spike checks inside your own app.", tone: "gold" },
  { k: "06", label: "For agents", title: "CLI & agent tools", body: "Let your coding or trading assistant scan pools before it suggests a trade.", tone: "ember" },
] as const;

const TONES = {
  forest: { card: "bg-forest/[0.045]", label: "text-forest" },
  gold: { card: "bg-gold/[0.09]", label: "text-gold-dark" },
  ember: { card: "bg-ember/[0.045]", label: "text-ember" },
} as const;

const CODE_TOKENS: { t: string; c?: string }[] = [
  { t: "import", c: "text-forest" },
  { t: " { " },
  { t: "calculateRisk", c: "font-semibold text-gold-dark" },
  { t: " } " },
  { t: "from", c: "text-forest" },
  { t: ' "@long-tail-radar/core"', c: "text-ember" },
  { t: ";\n\n" },
  { t: "const", c: "text-forest" },
  { t: " risk = " },
  { t: "calculateRisk", c: "font-semibold text-gold-dark" },
  { t: "({\n" },
  { t: "  liquidityUsd: " },
  { t: "64_000", c: "font-semibold text-ember" },
  { t: ",\n" },
  { t: "  volume24h: " },
  { t: "920_000", c: "font-semibold text-ember" },
  { t: ",\n" },
  { t: "  priceChange24hPct: " },
  { t: "24", c: "font-semibold text-ember" },
  { t: ",\n" },
  { t: "});\n\n" },
  { t: "// 82 / 100 · Lower risk", c: "text-taupe/80" },
];
const CODE_OFFSETS: number[] = [];
const CODE_LEN = CODE_TOKENS.reduce((acc, tok, i) => {
  CODE_OFFSETS[i] = acc;
  return acc + tok.t.length;
}, 0);

function TypedCode() {
  const [typed, setTyped] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reduced) {
      setTyped(CODE_LEN);
      return;
    }
    const PAUSE_TICKS = 110; // ~4.4s hold before retyping
    let n = 0;
    const timer = setInterval(() => {
      n = n >= CODE_LEN + PAUSE_TICKS ? 0 : n + 1;
      setTyped(n);
    }, 40); // 25 chars/s, readable
    return () => clearInterval(timer);
  }, [reduced]);

  return (
    <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-ink sm:text-xs">
      <code>
        {CODE_TOKENS.map((tok, i) => {
          const shown = Math.max(0, Math.min(tok.t.length, typed - CODE_OFFSETS[i]));
          if (shown <= 0) return null;
          return (
            <span key={i} className={tok.c}>
              {tok.t.slice(0, shown)}
            </span>
          );
        })}
        <span
          aria-hidden="true"
          className="code-caret ml-1 inline-block h-3 w-1.5 translate-y-0.5 bg-forest align-baseline motion-reduce:animate-none"
        />
      </code>
    </pre>
  );
}

function CountUp({ to, className }: { to: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(to);
      return;
    }
    let raf = 0;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        obs.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / 1200);
          setValue(Math.round(to * (1 - Math.pow(1 - p, 3))));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);

  return (
    <div ref={ref} className={className}>
      {value}
    </div>
  );
}

const PREVIEW_CACHE_KEY = "ltr_home_preview_v1";

export default function LandingPage() {
  const [previewRows, setPreviewRows] = useState<RadarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("radar");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    // Paint the last saved snapshot immediately, then replace it with fresh data.
    try {
      const raw = window.localStorage.getItem(PREVIEW_CACHE_KEY);
      const saved = raw ? (JSON.parse(raw) as { rows?: RadarRow[] }) : null;
      if (saved?.rows?.length) {
        setPreviewRows(saved.rows.slice(0, 6));
        setLoading(false);
      }
    } catch {
      // Corrupt snapshot: ignore and wait for fresh data.
    }
    fetch("/api/radar?tab=trending")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed"))))
      .then((json) => {
        if (!active) return;
        const rows = (json.rows ?? []).slice(0, 6) as RadarRow[];
        setPreviewRows(rows);
        setLoading(false);
        try {
          window.localStorage.setItem(PREVIEW_CACHE_KEY, JSON.stringify({ rows, savedAt: Date.now() }));
        } catch {
          // Storage full or blocked: fine, just no instant paint next time.
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(SDK_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-paper text-ink selection:bg-forest/15">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-sand">
        <div
          className="pointer-events-none absolute right-0 top-6 hidden opacity-50 mix-blend-screen [filter:brightness(3)] md:block md:w-[360px] lg:w-[520px]"
          aria-hidden="true"
        >
          <CubeVideo className="aspect-square" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pt-20">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-taupe">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-forest motion-reduce:animate-none" />
              Live Solana pool scanner
            </span>
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.18em] text-taupe sm:inline">
              Data by CoinGecko
            </span>
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <h1 className="max-w-2xl font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl sm:leading-[1.02] lg:text-7xl">
                Spot early <span className="underline decoration-gold/70 decoration-[3px] underline-offset-[10px]">Solana pools</span>
                <br />
                <span className="italic text-forest">without the guesswork.</span>
              </h1>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/radar"
                  className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-forest-light"
                >
                  Open Live Radar
                </Link>
                <WalletConnectButton />
              </div>
            </div>
            <div className="max-w-sm border-l border-sand pl-5 lg:justify-self-end">
              <p className="text-sm leading-relaxed text-taupe">
                See which new tokens have real liquidity, which ones are faking
                volume, and how your own wallet holds up. Open the radar and
                start checking in seconds.
              </p>
              <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-taupe/70">
                Built on CoinGecko onchain data
              </p>
            </div>
          </div>

          {/* Feature index */}
          <div className="mt-12 grid overflow-hidden rounded-xl border border-sand sm:grid-cols-2 lg:grid-cols-3">
            <div className="border-b border-sand bg-cream p-5 sm:border-r">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/70">00</div>
                  <div className="mt-3 text-sm font-semibold text-ink">Mini radar</div>
                  <p className="mt-1 text-xs leading-relaxed text-taupe">
                    Live pool preview, refreshed every 60 seconds.
                  </p>
                </div>
                <span className="rounded-full border border-forest/20 bg-forest/10 px-2 py-0.5 font-mono text-[10px] font-medium text-forest">
                  live
                </span>
              </div>
              <div className="mt-4 divide-y divide-sand/70 border-y border-sand/70">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <div key={i} className="h-8 animate-pulse bg-sand/30" />
                  ))
                ) : previewRows.length === 0 ? (
                  <p className="py-3 text-xs text-taupe">Open the radar to load live pools.</p>
                ) : (
                  previewRows.slice(0, 4).map((row) => (
                    <Link
                      key={row.tokenAddress}
                      href={`/token/${row.tokenAddress}`}
                      className="flex items-center justify-between gap-3 py-2 text-xs transition hover:text-forest"
                    >
                      <span className="truncate font-semibold text-ink">{row.symbol || row.name}</span>
                      <span className="flex shrink-0 items-center gap-3 font-mono text-taupe">
                        {fmtPrice(row.priceUsd)}
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${riskChipClass(row.risk.score)}`}>
                          {row.risk.score}
                        </span>
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {FEATURES.map((f) => (
              <div
                key={f.k}
                className={`border-b border-sand p-5 transition-colors last:border-b-0 sm:border-r sm:[&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(3n)]:border-r-0 ${TONES[f.tone].card}`}
              >
                <div className={`font-mono text-[10px] uppercase tracking-[0.14em] ${TONES[f.tone].label}`}>
                  {f.k} / {f.label}
                </div>
                <div className="mt-3 text-sm font-semibold text-ink">{f.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-taupe">{f.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-taupe/80">
            Use one, or all. Six checks that read the same pool the same way.
          </p>
        </div>
      </section>

      {/* Data strip */}
      <section className="border-b border-sand">
        <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
          <p className="text-center font-mono text-[11px] uppercase tracking-[0.18em] text-taupe/70">
            Powered by real onchain data
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm font-medium text-taupe">
            {["CoinGecko", "Solana", "Raydium", "Orca", "PumpSwap", "Meteora"].map((name, i) => (
              <span key={name} className="flex items-center gap-3">
                {i > 0 && <span className="text-sand" aria-hidden="true">·</span>}
                <span className={i === 0 ? "font-semibold text-forest" : undefined}>{name}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Product window */}
      <section className="border-b border-sand">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <h2 className="max-w-md font-display text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Stay productive and manage your pool list without leaving the dashboard
              </h2>
              <div className="mt-6 flex max-w-full gap-5 overflow-x-auto border-b border-sand text-xs [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {(
                  [
                    { id: "radar", label: "Live pools" },
                    { id: "audit", label: "How scoring works" },
                    { id: "sdk", label: "Library example" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`whitespace-nowrap border-b-2 pb-2 font-medium transition ${
                      activeTab === tab.id
                        ? "border-forest text-forest"
                        : "border-transparent text-taupe hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-taupe">
                One dashboard for trending, new and top pools, a market pulse
                strip, and one-click lenses. Filter, sort, export, then open any
                token for the full picture.
              </p>
              <Link href="/radar" className="mt-6 inline-block text-sm font-medium text-forest hover:underline">
                Open full radar →
              </Link>
            </div>

            <div className="overflow-hidden rounded-xl border border-sand bg-cream shadow-sm">
              <div className="flex items-center gap-2 border-b border-sand bg-sand/30 px-3 py-2">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                </span>
                <span className="mx-auto font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/80">
                  long-tail-radar / radar
                </span>
                <span className="font-mono text-[10px] text-taupe/50">zsh</span>
              </div>
              <div className="p-3">
                {activeTab === "radar" && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-sand text-taupe/80">
                          <th className="pb-2 font-medium">Token</th>
                          <th className="pb-2 font-medium">Price</th>
                          <th className="pb-2 font-medium">Liquidity</th>
                          <th className="pb-2 font-medium">24h vol</th>
                          <th className="pb-2 font-medium">Risk</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand/60">
                        {previewRows.slice(0, 5).map((row) => (
                          <tr key={row.tokenAddress} className="hover:bg-paper/70">
                            <td className="py-2.5 font-medium text-ink">
                              <Link href={`/token/${row.tokenAddress}`} className="hover:text-forest">
                                {row.symbol}
                              </Link>
                            </td>
                            <td className="py-2.5 font-mono text-taupe">{fmtPrice(row.priceUsd)}</td>
                            <td className="py-2.5 font-mono text-taupe">{fmtUsd(row.liquidityUsd)}</td>
                            <td className="py-2.5 font-mono text-taupe">{fmtUsd(row.volume24h)}</td>
                            <td className={`py-2.5 font-mono font-semibold ${row.risk.score >= 70 ? "text-forest" : row.risk.score >= 40 ? "text-gold-dark" : "text-ember"}`}>
                              {row.risk.score}/100
                            </td>
                          </tr>
                        ))}
                        {previewRows.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-taupe">
                              {loading ? "Loading live Solana pools..." : "Live data loads on the radar page."}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
                {activeTab === "audit" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-sand bg-paper p-3">
                      <div className="text-xs font-semibold text-ink">Score breakdown (100 pts)</div>
                      <ul className="mt-2 space-y-1.5 font-mono text-[11px] text-taupe">
                        <li>Liquidity depth: up to 40</li>
                        <li>Volume consistency: up to 30</li>
                        <li>Pool age: up to 15</li>
                        <li>24h price stability: up to 15</li>
                      </ul>
                    </div>
                    <div className="rounded-lg border border-sand bg-paper p-3">
                      <div className="text-xs font-semibold text-ink">Warning flags</div>
                      <ul className="mt-2 space-y-1.5 font-mono text-[11px] text-ember">
                        <li>Low liquidity (&lt; $10k)</li>
                        <li>New pool under 1h</li>
                        <li>FDV &gt; 20x liquidity</li>
                        <li>Wash-like volume</li>
                      </ul>
                    </div>
                  </div>
                )}
                {activeTab === "sdk" && (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-taupe/80">@long-tail-radar/core</span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="rounded-full border border-sand bg-paper px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-forest/40 hover:text-forest"
                      >
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="max-h-52 overflow-auto rounded-lg border border-sand bg-paper p-3 font-mono text-[11px] leading-relaxed text-forest">
                      {SDK_SNIPPET}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Code */}
      <section className="border-b border-sand">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">
              Use Long Tail Radar with <span className="italic text-forest">your stack</span>
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-taupe">
              The same scoring that powers the dashboard ships as a typed
              library. Import it, pass a pool, get a risk score and a spike flag
              back.
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border border-sand bg-cream">
            <div className="flex items-center justify-between border-b border-sand px-4 py-2">
              <span className="font-mono text-[11px] text-taupe/80">example.ts</span>
              <button
                type="button"
                onClick={handleCopy}
                className="font-mono text-[11px] text-taupe transition hover:text-forest"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <TypedCode />
          </div>
        </div>
      </section>

      {/* Templates */}
      <section className="border-b border-sand">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="max-w-md font-display text-2xl font-semibold tracking-tight sm:text-4xl">
              Kickstart your next project with production-ready views
            </h2>
            <Link href="/radar" className="text-xs font-medium text-taupe transition hover:text-forest">
              View all pages →
            </Link>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Link
              href="/radar"
              className="group overflow-hidden rounded-xl border border-sand bg-cream transition hover:border-forest/40"
            >
              <div className="relative h-36 overflow-hidden border-b border-sand bg-paper p-4">
                <div className="rounded-md border border-sand bg-cream p-2 font-mono text-[10px] text-taupe">
                  radar / trending
                </div>
                <div className="mt-2 space-y-1">
                  {previewRows.length > 0
                    ? previewRows.slice(0, 3).map((row) => (
                        <div
                          key={row.tokenAddress}
                          className="flex items-center justify-between rounded border border-sand/70 bg-cream px-2 py-0.5 text-[10px]"
                        >
                          <span className="max-w-[90px] truncate font-semibold text-ink">{row.symbol}</span>
                          <span className="flex items-center gap-2 font-mono text-taupe">
                            {fmtPrice(row.priceUsd)}
                            <span className={`rounded-full border px-1.5 font-medium ${riskChipClass(row.risk.score)}`}>
                              {row.risk.score}
                            </span>
                          </span>
                        </div>
                      ))
                    : [0, 1, 2].map((i) => (
                        <div key={i} className="h-5 animate-pulse rounded border border-sand/70 bg-cream/60" />
                      ))}
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-ink">Radar dashboard</div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-forest">live</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-taupe">
                  Trending, new, top and watchlist pools with lenses and CSV export.
                </p>
                <div className="mt-3 flex gap-3 font-mono text-[11px] text-taupe/80">
                  <span>Free</span>
                  <span>No login</span>
                  <span>60s refresh</span>
                </div>
              </div>
            </Link>
            <Link
              href="/portfolio"
              className="group overflow-hidden rounded-xl border border-sand bg-cream transition hover:border-forest/40"
            >
              <div className="relative h-36 overflow-hidden border-b border-sand bg-paper p-4">
                <div className="rounded-md border border-sand bg-cream p-2 font-mono text-[10px] text-taupe">
                  portfolio / holdings
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-7 rounded border border-sand/70 bg-cream/60" />
                  ))}
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-ink">Portfolio checkup</div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/80">optional</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-taupe">
                  Connect a wallet to score what you already hold. Not required to browse.
                </p>
                <div className="mt-3 flex gap-3 font-mono text-[11px] text-taupe/80">
                  <span>Phantom</span>
                  <span>Solflare</span>
                  <span>Read-only</span>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Community */}
      <section className="border-b border-sand">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="text-center">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">Join the community</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-taupe">
              Developers and traders building on Solana long-tail data.
            </p>
            <Link href="/radar" className="mt-3 inline-block text-xs font-medium text-forest hover:underline">
              Open the radar →
            </Link>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: "@solana_dev", role: "Pool data", quote: "Finally a risk number I can see the math behind." },
              { name: "@longtail_eth", role: "Researcher", quote: "The wash-volume flag caught two tokens I was about to buy." },
              { name: "@token_ops", role: "Market maker", quote: "Lenses plus CSV export make my morning scan one click." },
              { name: "@onchain_em", role: "Builder", quote: "The library means I do not re-implement scoring in my bot." },
            ].map((c) => (
              <figure key={c.name} className="rounded-xl border border-sand bg-cream p-4">
                <blockquote className="text-xs leading-relaxed text-ink/80">“{c.quote}”</blockquote>
                <figcaption className="mt-3 flex items-center gap-2 border-t border-sand/70 pt-3">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-forest/10 font-mono text-[11px] font-semibold text-forest">
                    {c.name.slice(1, 3).toUpperCase()}
                  </span>
                  <span>
                    <span className="block text-xs font-medium text-ink">{c.name}</span>
                    <span className="block text-[10px] text-taupe/80">{c.role}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Stat */}
      <section className="border-b border-sand">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">Open source from day one</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-taupe">
              Every rule lives in the repo. Read the scoring code, check the
              weights, and change what you do not agree with.
            </p>
            <Link href="/api/openapi.json" className="mt-5 inline-block text-sm font-medium text-forest hover:underline">
              View the API →
            </Link>
          </div>
          <div className="lg:text-right">
            <CountUp to={100} className="font-display text-6xl font-bold tracking-tight text-forest tabular-nums sm:text-8xl" />
            <div className="mt-1 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-taupe/80">max risk score</div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-sand">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
          <h2 className="text-center font-display text-2xl font-semibold tracking-tight sm:text-3xl">Common questions</h2>
          <div className="mt-8 divide-y divide-sand border-y border-sand">
            {FAQS.map((item) => (
              <div key={item.q} className="py-5">
                <h3 className="text-sm font-semibold text-ink">{item.q}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-taupe">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl">
            Build in a weekend, scan in seconds
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/radar"
              className="rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-forest-light"
            >
              Open Live Radar
            </Link>
            <Link
              href="/portfolio"
              className="rounded-full border border-sand bg-cream px-5 py-2.5 text-sm font-medium text-ink transition hover:border-forest/40 hover:text-forest"
            >
              Check my wallet
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-sand">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] text-taupe/80">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-forest" /> All systems operational
            </span>
            <span>Data by CoinGecko · Research tool, not financial advice</span>
          </div>
          <div className="mt-8 flex flex-wrap items-start justify-between gap-8">
            <div>
              <div className="font-display text-lg font-semibold text-ink">Long Tail Radar</div>
              <p className="mt-2 max-w-[220px] text-xs leading-relaxed text-taupe">
                Solana long-tail pool scanner and risk dashboard. Built in the open.
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-x-6 gap-y-6 text-xs sm:w-auto sm:grid-cols-3 sm:gap-x-12 sm:gap-y-2">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/70">Product</div>
                <div className="mt-2 space-y-1.5">
                  <Link href="/radar" className="block text-taupe hover:text-forest">Radar</Link>
                  <Link href="/portfolio" className="block text-taupe hover:text-forest">Portfolio</Link>
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/70">Developers</div>
                <div className="mt-2 space-y-1.5">
                  <Link href="/llms.txt" className="block text-taupe hover:text-forest">llms.txt</Link>
                  <Link href="/api/openapi.json" className="block text-taupe hover:text-forest">OpenAPI</Link>
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-taupe/70">Data</div>
                <div className="mt-2 space-y-1.5">
                  <Link href="/token/So11111111111111111111111111111111111111112" className="block text-taupe hover:text-forest">Example token</Link>
                  <span className="block text-taupe/80">Powered by CoinGecko</span>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-sand pt-5 font-mono text-[11px] text-taupe/70">
            © 2026 Long Tail Radar. Research tool, not financial advice.
          </div>
        </div>
      </footer>

      <style jsx global>{`
        @keyframes caret {
          0%,
          45% {
            opacity: 1;
          }
          50%,
          100% {
            opacity: 0;
          }
        }
        .code-caret {
          animation: caret 1.1s steps(1) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .code-caret {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
