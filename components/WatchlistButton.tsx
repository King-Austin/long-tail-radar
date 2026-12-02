"use client";

import { useState } from "react";

interface WatchlistButtonProps {
  tokenAddress: string;
  poolAddress: string | null;
  compact?: boolean;
}

export default function WatchlistButton({ tokenAddress, poolAddress, compact }: WatchlistButtonProps) {
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      if (added) {
        await fetch(`/api/watchlist?tokenAddress=${encodeURIComponent(tokenAddress)}`, { method: "DELETE" });
        setAdded(false);
      } else {
        const res = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tokenAddress, poolAddress }),
        });
        if (res.ok) setAdded(true);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className={`rounded px-3 py-1 text-sm font-medium ${
        added ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-200"
      }`}
    >
      {compact ? (added ? "Saved" : "+ Watch") : added ? "In watchlist" : "+ Add to watchlist"}
    </button>
  );
}
