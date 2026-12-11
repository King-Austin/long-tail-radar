import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/db";

// Watchlist, no login. Identity is an anonymous device id in a cookie.
// Limit: 20 tokens per device in the MVP.
const MAX_WATCHLIST = 20;

// Avoid 5s connection timeouts on every request when Postgres is not running locally.
let dbUnavailableUntil = 0;
const DB_RETRY_COOLDOWN_MS = 60_000;

async function getDeviceId(): Promise<string> {
  const store = await cookies();
  let deviceId = store.get("ltr_device_id")?.value;
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    // Note: setting the cookie here only works on responses that go through
    // this route. The client also stores it in localStorage as a fallback.
  }
  return deviceId;
}

// GET /api/watchlist - list the device's watchlist.
export async function GET() {
  if (!process.env.DATABASE_URL || Date.now() < dbUnavailableUntil) {
    return NextResponse.json({ items: [], dbUnavailable: true });
  }
  try {
    const deviceId = await getDeviceId();
    const items = await prisma.watchlist.findMany({
      where: { deviceId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ items });
  } catch {
    // Database not configured or not running: back off for 60s instead of hanging 5s per request.
    dbUnavailableUntil = Date.now() + DB_RETRY_COOLDOWN_MS;
    return NextResponse.json({ items: [], dbUnavailable: true });
  }
}

// POST /api/watchlist { tokenAddress, poolAddress?, addedPriceUsd? }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const tokenAddress = String(body.tokenAddress ?? "").trim();
    if (!tokenAddress) {
      return NextResponse.json({ error: "tokenAddress is required." }, { status: 400 });
    }
    const deviceId = await getDeviceId();
    const count = await prisma.watchlist.count({ where: { deviceId } });
    if (count >= MAX_WATCHLIST) {
      return NextResponse.json({ error: `Watchlist is limited to ${MAX_WATCHLIST} tokens.` }, { status: 400 });
    }
    // Ensure the token row exists so the foreign key is satisfied.
    await prisma.token.upsert({
      where: { address: tokenAddress },
      update: {},
      create: { address: tokenAddress },
    });
    const item = await prisma.watchlist.upsert({
      where: { deviceId_tokenAddress: { deviceId, tokenAddress } },
      update: {},
      create: {
        deviceId,
        tokenAddress,
        poolAddress: body.poolAddress ? String(body.poolAddress) : null,
        addedPriceUsd: body.addedPriceUsd != null ? String(body.addedPriceUsd) : null,
      },
    });
    const res = NextResponse.json({ item });
    res.cookies.set("ltr_device_id", deviceId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return res;
  } catch (err) {
    console.error("Watchlist POST error", err);
    return NextResponse.json({ error: "Could not save to watchlist. Check DATABASE_URL." }, { status: 500 });
  }
}

// DELETE /api/watchlist?tokenAddress=...
export async function DELETE(req: NextRequest) {
  try {
    const tokenAddress = req.nextUrl.searchParams.get("tokenAddress") ?? "";
    if (!tokenAddress) {
      return NextResponse.json({ error: "tokenAddress is required." }, { status: 400 });
    }
    const deviceId = await getDeviceId();
    await prisma.watchlist.deleteMany({ where: { deviceId, tokenAddress } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Watchlist DELETE error", err);
    return NextResponse.json({ error: "Could not remove from watchlist." }, { status: 500 });
  }
}
