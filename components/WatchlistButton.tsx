"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "ltr_watchlist_v1";
const MAX_WATCHLIST = 20;

export interface LocalWatchItem {
  tokenAddress: string;
  poolAddress: string | null;
  addedPriceUsd: string | null;
  createdAt: string;
}

export function readLocalWatchlist(): LocalWatchItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalWatchlist(items: LocalWatchItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_WATCHLIST)));
    window.dispatchEvent(new CustomEvent("ltr-watchlist-changed"));
  } catch {
    // Ignore storage quota errors.
  }
}

interface WatchlistButtonProps {
  tokenAddress: string;
  poolAddress: string | null;
  addedPriceUsd?: string | null;
  compact?: boolean;
  onToggle?: (watched: boolean) => void;
}

export default function WatchlistButton({
  tokenAddress,
  poolAddress,
  addedPriceUsd = null,
  compact,
  onToggle,
}: WatchlistButtonProps) {
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const syncFromLocal = () => {
      const items = readLocalWatchlist();
      setAdded(items.some((i) => i.tokenAddress === tokenAddress));
    };
    syncFromLocal();
    window.addEventListener("ltr-watchlist-changed", syncFromLocal);
    return () => window.removeEventListener("ltr-watchlist-changed", syncFromLocal);
  }, [tokenAddress]);

  const toggle = async () => {
    setBusy(true);
    try {
      if (added) {
        await fetch(`/api/watchlist?tokenAddress=${encodeURIComponent(tokenAddress)}`, {
          method: "DELETE",
        }).catch(() => null);
        const next = readLocalWatchlist().filter((i) => i.tokenAddress !== tokenAddress);
        writeLocalWatchlist(next);
        setAdded(false);
        onToggle?.(false);
      } else {
        const current = readLocalWatchlist();
        if (current.length >= MAX_WATCHLIST && !current.some((i) => i.tokenAddress === tokenAddress)) {
          return;
        }
        await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tokenAddress, poolAddress, addedPriceUsd }),
        }).catch(() => null);

        const next: LocalWatchItem[] = [
          { tokenAddress, poolAddress, addedPriceUsd, createdAt: new Date().toISOString() },
          ...current.filter((i) => i.tokenAddress !== tokenAddress),
        ];
        writeLocalWatchlist(next);
        setAdded(true);
        onToggle?.(true);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest ${
        added
          ? "bg-forest text-paper hover:bg-forest-light"
          : "border border-sand bg-paper text-ink hover:bg-sand/40"
      }`}
    >
      {compact ? (added ? "Saved" : "+ Watch") : added ? "In watchlist" : "+ Add to watchlist"}
    </button>
  );
}
