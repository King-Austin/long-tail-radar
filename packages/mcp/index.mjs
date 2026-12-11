#!/usr/bin/env node
import readline from "node:readline";

const BASE_URL = (process.env.LONG_TAIL_RADAR_URL ?? "https://long-tail-radar-seven.vercel.app").replace(/\/$/, "");

const TOOLS = [
  {
    name: "scan_solana_radar",
    description: "Scan Solana long-tail pools with 0-100 risk scores and 3x+ volume spike badges.",
    inputSchema: {
      type: "object",
      properties: {
        tab: { type: "string", enum: ["trending", "new", "top", "watchlist"], default: "trending" },
        minLiquidity: { type: "number", default: 5000 },
        sort: { type: "string", default: "volume24h" },
      },
    },
  },
  {
    name: "audit_solana_token",
    description: "Audit a Solana token by mint address: 0-100 risk breakdown, wash-trade check, safety gates, and smart-money verdict.",
    inputSchema: {
      type: "object",
      required: ["address"],
      properties: {
        address: { type: "string", description: "Solana token mint address" },
        tf: { type: "string", enum: ["1m", "5m", "1h", "1d"], default: "1h" },
      },
    },
  },
  {
    name: "audit_solana_portfolio",
    description: "Audit a Solana wallet's SPL token holdings using Long-Tail Radar risk & wash-trade checks.",
    inputSchema: {
      type: "object",
      required: ["wallet"],
      properties: {
        wallet: { type: "string", description: "Solana wallet public key" },
      },
    },
  },
];

async function callTool(name, args = {}) {
  let url;
  if (name === "scan_solana_radar") {
    const p = new URLSearchParams({
      tab: String(args.tab ?? "trending"),
      minLiquidity: String(args.minLiquidity ?? 5000),
      sort: String(args.sort ?? "volume24h"),
    });
    url = `${BASE_URL}/api/radar?${p.toString()}`;
  } else if (name === "audit_solana_token") {
    const p = new URLSearchParams({ tf: String(args.tf ?? "1h") });
    url = `${BASE_URL}/api/token/${encodeURIComponent(args.address)}?${p.toString()}`;
  } else if (name === "audit_solana_portfolio") {
    url = `${BASE_URL}/api/portfolio?wallet=${encodeURIComponent(args.wallet)}`;
  } else {
    throw new Error(`Unknown tool: ${name}`);
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${await res.text()}`);
  }
  return await res.json();
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;
  const reply = (result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
  const fail = (code, message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n");

  try {
    if (method === "initialize") {
      reply({
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "long-tail-radar-mcp", version: "0.1.0" },
      });
    } else if (method === "tools/list") {
      reply({ tools: TOOLS });
    } else if (method === "tools/call") {
      const data = await callTool(params?.name, params?.arguments);
      reply({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
    } else if (id !== undefined) {
      fail(-32601, `Method not found: ${method}`);
    }
  } catch (err) {
    if (id !== undefined) fail(-32000, err instanceof Error ? err.message : String(err));
  }
});
