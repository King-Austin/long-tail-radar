import { NextRequest, NextResponse } from "next/server";
import { notifyChannels } from "@/lib/notify";

export const dynamic = "force-dynamic";

// One alert per token per channel per hour, shared across requests of this instance.
const globalStore = globalThis as unknown as { ltrNotifyCooldown?: Map<string, number> };
const cooldown = (globalStore.ltrNotifyCooldown ??= new Map<string, number>());
const COOLDOWN_MS = 60 * 60 * 1000;

function fmtUsd(value: unknown): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const tokenAddress = String(body.tokenAddress ?? "").trim();
  const symbol = String(body.symbol ?? "Token").slice(0, 16);
  const spikeRatio = Number(body.spikeRatio);
  if (!tokenAddress || !Number.isFinite(spikeRatio) || spikeRatio < 3) {
    return NextResponse.json({ error: "A token address and a 3x+ spike ratio are required." }, { status: 400 });
  }

  const now = Date.now();
  const last = cooldown.get(tokenAddress) ?? 0;
  if (now - last < COOLDOWN_MS) {
    return NextResponse.json({ sent: false, reason: "Cooldown: alerted within the last hour." });
  }
  cooldown.set(tokenAddress, now);

  const risk = Number.isFinite(Number(body.riskScore)) ? ` Risk: ${Number(body.riskScore)}/100.` : "";
  const delivery = await notifyChannels(
    { emailTo: process.env.ALERT_EMAIL_TO ?? null, telegramTo: process.env.TELEGRAM_CHAT_ID ?? null },
    [
      {
        title: `${symbol} volume spike ${spikeRatio.toFixed(1)}x`,
        message: `1h volume is ${spikeRatio.toFixed(1)}x the 24h hourly average. Price ${fmtUsd(body.priceUsd)}, liquidity ${fmtUsd(body.liquidityUsd)}.${risk} https://long-tail-radar-seven.vercel.app/token/${tokenAddress}`,
      },
    ]
  );
  return NextResponse.json({ sent: delivery.email === "sent" || delivery.telegram === "sent", delivery });
}
