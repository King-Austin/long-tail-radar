import { NextResponse } from "next/server";

export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Long-Tail Radar API",
      version: "0.1.0",
      description:
        "Solana long-tail token discovery, transparent 0-100 risk scoring, wash-trade detection, and portfolio risk auditing.",
    },
    servers: [{ url: "https://long-tail-radar-seven.vercel.app" }],
    paths: {
      "/api/radar": {
        get: {
          summary: "Scan Solana long-tail pools",
          parameters: [
            { name: "tab", in: "query", schema: { type: "string", enum: ["trending", "new", "top", "watchlist"] } },
            { name: "minLiquidity", in: "query", schema: { type: "number", default: 5000 } },
            { name: "sort", in: "query", schema: { type: "string", default: "volume24h" } },
          ],
          responses: { "200": { description: "List of scored Solana pools" } },
        },
      },
      "/api/token/{address}": {
        get: {
          summary: "Audit a Solana token",
          parameters: [
            { name: "address", in: "path", required: true, schema: { type: "string" } },
            { name: "tf", in: "query", schema: { type: "string", enum: ["1m", "5m", "1h", "1d"], default: "1h" } },
          ],
          responses: { "200": { description: "Token risk breakdown, candles, trades, safety, and smart-money verdict" } },
        },
      },
      "/api/portfolio": {
        get: {
          summary: "Audit a Solana wallet portfolio",
          parameters: [{ name: "wallet", in: "query", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Portfolio risk summary and per-holding risk scores" } },
        },
      },
    },
  };

  return NextResponse.json(spec);
}
