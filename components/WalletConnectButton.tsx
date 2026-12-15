"use client";

import { useEffect, useState } from "react";

interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey: { toString(): string } }>;
  disconnect: () => Promise<void>;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    solflare?: SolanaProvider;
  }
}

export const WALLET_STORAGE_KEY = "ltr_wallet_address";

export function shortenAddress(addr: string): string {
  if (addr.length <= 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

export function WalletConnectButton({
  onConnect,
  variant = "solid",
}: {
  onConnect?: (address: string | null) => void;
  variant?: "solid" | "outline";
}) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(WALLET_STORAGE_KEY);
    if (saved) {
      setAddress(saved);
      onConnect?.(saved);
    }
  }, [onConnect]);

  const handleConnect = async () => {
    setError(null);
    const provider = window.solana ?? window.solflare;
    if (!provider) {
      setError("Install Phantom or Solflare to connect.");
      return;
    }
    try {
      setConnecting(true);
      const res = await provider.connect();
      const pubkey = res.publicKey.toString();
      window.localStorage.setItem(WALLET_STORAGE_KEY, pubkey);
      setAddress(pubkey);
      onConnect?.(pubkey);
    } catch {
      setError("Connection cancelled.");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    const provider = window.solana ?? window.solflare;
    try {
      await provider?.disconnect();
    } catch {
      // ignore
    }
    window.localStorage.removeItem(WALLET_STORAGE_KEY);
    setAddress(null);
    onConnect?.(null);
  };

  if (address) {
    return (
      <div className="flex items-center gap-2">
        <span className="rounded-full border border-sand bg-paper px-3 py-1 font-mono text-xs font-medium text-forest">
          {shortenAddress(address)}
        </span>
        <button
          type="button"
          onClick={handleDisconnect}
          className="rounded-full border border-sand px-2.5 py-1 text-xs text-ink/70 hover:bg-sand/40"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleConnect}
        disabled={connecting}
        className={`rounded-full px-4 py-2 text-xs font-semibold shadow-sm transition disabled:opacity-60 ${
          variant === "outline"
            ? "border border-sand bg-cream text-ink hover:border-forest/40 hover:text-forest"
            : "bg-forest text-cream hover:bg-forest-light"
        }`}
      >
        {connecting ? "Connecting..." : "Connect Wallet"}
      </button>
      {error && <span className="text-[11px] text-rose-700">{error}</span>}
    </div>
  );
}
