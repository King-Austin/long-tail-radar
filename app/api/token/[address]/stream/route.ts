import { NextRequest } from "next/server";
import { getPoolTrades, getTokenPools } from "@/lib/coingecko";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POLL_INTERVAL_MS = 5000;

interface StreamTrade {
  id: string;
  kind: string;
  priceUsd: number | null;
  volumeUsd: number | null;
  timestamp: string | null;
  txHash: string | null;
}

// GET /api/token/[address]/stream?pool=<optional pool address>
// Streams recent trades via Server-Sent Events (SSE) using server-side COINGECKO_API_KEY.
export async function GET(req: NextRequest, context: { params: Promise<{ address: string }> }) {
  const { address: rawAddress } = await context.params;
  const address = rawAddress?.trim();
  const requestedPool = req.nextUrl.searchParams.get("pool")?.trim() || null;

  if (!address) {
    return new Response("Token address is required", { status: 400 });
  }

  let poolAddress = requestedPool;
  if (!poolAddress) {
    try {
      const poolsRes = await getTokenPools(address);
      const sorted = [...(poolsRes.data.data ?? [])].sort(
        (a, b) => Number(b.attributes.reserve_in_usd ?? 0) - Number(a.attributes.reserve_in_usd ?? 0)
      );
      poolAddress = sorted[0]?.attributes.address ?? null;
    } catch {
      poolAddress = null;
    }
  }

  if (!poolAddress) {
    return new Response("No pool found for token", { status: 404 });
  }

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      const fetchAndPush = async () => {
        try {
          const res = await getPoolTrades(poolAddress!);
          const trades: StreamTrade[] = (res.data.data ?? []).slice(0, 25).map((t) => ({
            id: t.id,
            kind: t.attributes.kind ?? "trade",
            priceUsd: t.attributes.price_to_in_usd != null ? Number(t.attributes.price_to_in_usd) : null,
            volumeUsd: t.attributes.volume_in_usd != null ? Number(t.attributes.volume_in_usd) : null,
            timestamp: t.attributes.block_timestamp ?? null,
            txHash: t.attributes.tx_hash ?? null,
          }));
          send("trades", { mode: "polling-5s", poolAddress, trades });
        } catch (err) {
          send("error", { message: err instanceof Error ? err.message : "Failed to fetch trades" });
        }
      };

      await fetchAndPush();
      const timer = setInterval(fetchAndPush, POLL_INTERVAL_MS);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
