import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Long Tail Radar - Solana long-tail tokens, live",
  description:
    "A live dashboard that finds Solana long-tail tokens early and flags the risky ones, using CoinGecko onchain data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${instrumentSans.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink antialiased paper-fiber">
        <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16">
            <Link href="/" className="group inline-flex items-center gap-2.5">
              <span className="relative inline-flex h-8 w-8 items-center justify-center">
                <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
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
              </span>
              <span className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
                Long Tail Radar
              </span>
            </Link>
            <div className="flex items-center gap-3 text-xs">
              <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2">
                <Link
                  href="/"
                  className="rounded-md px-2.5 py-1.5 font-medium text-taupe transition-colors hover:bg-sand/40 hover:text-ink"
                >
                  Overview
                </Link>
                <Link
                  href="/radar"
                  className="rounded-md bg-forest px-3 py-1.5 font-medium text-paper transition-colors hover:bg-forest-light"
                >
                  Live Radar
                </Link>
              </nav>
              <span className="hidden rounded-full border border-sand bg-cream px-2.5 py-1 font-medium text-taupe md:inline-block">
                Data by CoinGecko
              </span>
            </div>
          </div>
        </header>
        <div className="flex-1">{children}</div>
      </body>
    </html>
  );
}
