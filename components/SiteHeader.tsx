"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteHeader() {
  const pathname = usePathname();
  const onRadar = pathname.startsWith("/radar");
  const onPortfolio = pathname.startsWith("/portfolio");
  const onHome = pathname === "/";

  const linkBase =
    "whitespace-nowrap rounded-full px-2.5 py-1.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 sm:px-3";
  const active = "bg-forest text-paper shadow-sm hover:bg-forest-light";
  const idle = "text-taupe hover:bg-sand/40 hover:text-ink";

  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-5xl px-4">
      <div className="flex h-12 items-center justify-between gap-2 rounded-full border border-sand bg-white/85 px-4 shadow-sm backdrop-blur-md sm:h-14 sm:gap-3 sm:px-5">
        <Link href="/" className="inline-flex min-w-0 items-center gap-2 sm:gap-2.5">
          <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" aria-hidden="true">
            <defs>
              <linearGradient id="ltr-emerald" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0%" stopColor="#1f6a4a" />
                <stop offset="100%" stopColor="#0f3d2e" />
              </linearGradient>
            </defs>
            <rect x="3" y="3" width="26" height="26" rx="6" fill="url(#ltr-emerald)" />
            <circle cx="16" cy="16" r="7" stroke="#f4efe6" strokeWidth="1.6" strokeOpacity="0.45" fill="none" />
            <circle cx="16" cy="16" r="3" fill="#e6c764" />
            <path d="M16 16 L22 10" stroke="#f4efe6" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="hidden whitespace-nowrap font-display text-lg font-semibold tracking-tight text-ink sm:inline sm:text-xl">
            Long Tail Radar
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 text-xs sm:gap-3">
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-0.5 rounded-full border border-ink/10 bg-cream/60 p-0.5 shadow-[0_1px_2px_rgba(20,17,15,0.04)] backdrop-blur"
          >
            <Link
              href="/"
              aria-current={onHome ? "page" : undefined}
              className={`${linkBase} ${onHome ? active : idle}`}
            >
              Overview
            </Link>
            <Link
              href="/radar"
              aria-current={onRadar ? "page" : undefined}
              className={`${linkBase} ${onRadar ? active : idle}`}
            >
              Live Radar
            </Link>
            <Link
              href="/portfolio"
              aria-current={onPortfolio ? "page" : undefined}
              className={`${linkBase} ${onPortfolio ? active : idle}`}
            >
              Portfolio
            </Link>
          </nav>
          <span className="hidden rounded-full border border-sand/80 bg-paper/80 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-taupe md:inline-block">
            Data by CoinGecko
          </span>
        </div>
      </div>
    </header>
  );
}
