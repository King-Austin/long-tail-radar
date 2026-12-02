import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Long Tail Radar - Solana long-tail tokens, live",
  description:
    "A live dashboard that finds Solana long-tail tokens early and flags the risky ones, using CoinGecko onchain data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
