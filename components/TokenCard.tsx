import Link from "next/link";
import RiskBadge from "./RiskBadge";

interface TokenCardProps {
  tokenAddress: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  priceUsd: string | null;
  liquidityUsd: number | null;
  riskScore: number | null;
  riskLabel: string | null;
}

// Small card used for watchlist entries and search results.
export default function TokenCard({ tokenAddress, symbol, name, imageUrl, priceUsd, liquidityUsd, riskScore, riskLabel }: TokenCardProps) {
  return (
    <Link href={`/token/${tokenAddress}`} className="block rounded-lg bg-slate-900 p-4 hover:bg-slate-800">
      <div className="flex items-center gap-3">
        {imageUrl && <img src={imageUrl} alt={symbol ?? ""} className="h-8 w-8 rounded-full" />}
        <div>
          <p className="font-medium">{symbol ?? "Unknown"}</p>
          <p className="text-sm text-slate-400">{name ?? tokenAddress.slice(0, 12)}</p>
        </div>
        {riskScore != null && riskLabel && (
          <div className="ml-auto">
            <RiskBadge score={riskScore} label={riskLabel} />
          </div>
        )}
      </div>
      <p className="mt-3 text-sm text-slate-300">
        Price: {priceUsd ? `$${Number(priceUsd).toFixed(6)}` : "n/a"} - Liquidity:{" "}
        {liquidityUsd != null ? `$${liquidityUsd.toLocaleString()}` : "n/a"}
      </p>
    </Link>
  );
}
