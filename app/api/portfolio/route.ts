import { NextRequest, NextResponse } from "next/server";
import { getToken, getTokenPools } from "@/lib/coingecko";
import { calculateRisk } from "@/lib/risk";
import { detectSpike } from "@/lib/spike";

export const dynamic = "force-dynamic";

const SOLANA_RPC = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

interface RpcTokenAccount {
  account: {
    data: {
      parsed: {
        info: {
          mint: string;
          tokenAmount: {
            uiAmount: number | null;
          };
        };
      };
    };
  };
}

// GET /api/portfolio?wallet=<solana_pubkey>
export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet")?.trim();
  if (!wallet || wallet.length < 32) {
    return NextResponse.json({ error: "Valid Solana wallet address is required." }, { status: 400 });
  }

  try {
    const rpcRes = await fetch(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getParsedTokenAccountsByOwner",
        params: [wallet, { programId: TOKEN_PROGRAM_ID }, { encoding: "jsonParsed" }],
      }),
      cache: "no-store",
    });

    if (!rpcRes.ok) {
      return NextResponse.json({ error: "Failed to query Solana RPC." }, { status: 502 });
    }

    const rpcJson = (await rpcRes.json()) as { result?: { value?: RpcTokenAccount[] } };
    const accounts = rpcJson.result?.value ?? [];

    const nonZero = accounts
      .map((a) => ({
        mint: a.account.data.parsed.info.mint,
        amount: a.account.data.parsed.info.tokenAmount.uiAmount ?? 0,
      }))
      .filter((t) => t.amount > 0)
      .slice(0, 10);

    const holdings = await Promise.all(
      nonZero.map(async (item) => {
        try {
          const [tokenRes, poolsRes] = await Promise.all([
            getToken(item.mint),
            getTokenPools(item.mint),
          ]);
          const attr = tokenRes.data.data?.attributes ?? {};
          const topPool = [...(poolsRes.data.data ?? [])].sort(
            (a, b) => Number(b.attributes.reserve_in_usd ?? 0) - Number(a.attributes.reserve_in_usd ?? 0)
          )[0];
          const pAttr = topPool?.attributes;

          const liquidityUsd = pAttr?.reserve_in_usd ? Number(pAttr.reserve_in_usd) : null;
          const volume24h = pAttr?.volume_usd?.h24 ? Number(pAttr.volume_usd.h24) : null;
          const volume1h = pAttr?.volume_usd?.h1 ? Number(pAttr.volume_usd.h1) : null;
          const priceChange24h = pAttr?.price_change_percentage?.h24
            ? Number(pAttr.price_change_percentage.h24)
            : null;
          const fdvUsd = pAttr?.fdv_usd ? Number(pAttr.fdv_usd) : null;
          const buys1h = pAttr?.transactions?.h1?.buys ?? null;
          const sells1h = pAttr?.transactions?.h1?.sells ?? null;

          const spike = detectSpike({ volume1h, volume24h, buys1h, sells1h, liquidityUsd });
          const risk = calculateRisk({
            liquidityUsd,
            volume24h,
            poolCreatedAt: pAttr?.pool_created_at ?? null,
            priceChange24hPct: priceChange24h,
            fdvUsd,
            spikeRatio: spike.ratio,
            organicStatus: spike.organicStatus,
          });

          const priceUsd = attr.price_usd ? Number(attr.price_usd) : null;
          const valueUsd = priceUsd != null ? priceUsd * item.amount : null;

          return {
            mint: item.mint,
            symbol: attr.symbol ?? item.mint.slice(0, 6),
            name: attr.name ?? "Unknown Token",
            amount: item.amount,
            priceUsd,
            valueUsd,
            liquidityUsd,
            risk,
            spike,
          };
        } catch {
          return {
            mint: item.mint,
            symbol: item.mint.slice(0, 6),
            name: "Unindexed Token",
            amount: item.amount,
            priceUsd: null,
            valueUsd: null,
            liquidityUsd: null,
            risk: null,
            spike: null,
          };
        }
      })
    );

    const scored = holdings.filter((h) => h.risk != null);
    const avgRiskScore =
      scored.length > 0
        ? Math.round(scored.reduce((sum, h) => sum + (h.risk?.score ?? 0), 0) / scored.length)
        : null;
    const highRiskCount = scored.filter((h) => (h.risk?.score ?? 100) < 40).length;

    return NextResponse.json({
      wallet,
      avgRiskScore,
      highRiskCount,
      holdings,
    });
  } catch {
    return NextResponse.json({ error: "Failed to analyze wallet portfolio." }, { status: 500 });
  }
}
