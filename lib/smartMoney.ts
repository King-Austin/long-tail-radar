// Smart money, pure functions, no I/O.
// Ported and adapted from the CoinGecko Long Tail Builder Kit
// trading-screener recipe (score.js traderRow, stance, pickWallets,
// walletProfile, smartVerdict, smartScore). Radar shows this as a second
// panel on token detail only, never on the Radar table, to save Analyst
// credits. Scores and labels here are Radar's own rules, computed from
// CoinGecko data. They are not CoinGecko fields, and not financial advice.

import type {
  TopTraderRow,
  TopTradersResponse,
  TopHolderRow,
  WalletPnlResponse,
} from "./coingecko";

export type WalletLabel =
  | "proven_trader"
  | "profitable"
  | "unprofitable"
  | "high_churn"
  | "unreliable";

export type Stance = "accumulating" | "holding" | "exited";

export type SmartVerdict = "buying" | "holding" | "split" | "out" | "none";

export interface TraderRow {
  address: string;
  realizedUsd: number;
  unrealizedUsd: number | null;
  balance: number;
  buys: number;
  sells: number;
  boughtUsd: number;
  soldUsd: number;
  open?: boolean;
}

export interface WalletProfile {
  available: boolean;
  tokensTraded?: number;
  tokensSoldInSample?: number;
  winRate?: number | null;
  realizedUsd?: number | null;
  outliersExcluded?: number;
  label?: WalletLabel;
}

export interface ProfiledWallet {
  address: string;
  stance: Stance | null;
  profile: WalletProfile;
  realizedUsd: number;
  balance: number;
}

export interface SmartMoneyResult {
  available: boolean;
  verdict: SmartVerdict;
  /** One sentence, for the UI. */
  text: string;
  score: number;
  scanned: number;
  realTraders: number;
  stillHolding: number;
  likelyBots: number;
  neverBought: number;
  wallets: ProfiledWallet[];
  reasons: string[];
}

export const SMART_MONEY_BOT_TRADES = 1500;
export const SMART_MONEY_WALLETS_TO_PROFILE = 3;
export const SMART_MONEY_TRADERS_TO_SCAN = 20;
export const SMART_MONEY_HIGH_CHURN_TOKENS = 3000;
export const PNL_SANITY_CEILING_USD = 500_000_000;

export const WALLET_LABELS: Record<WalletLabel, string> = {
  proven_trader: "Proven trader: 5+ tokens sold, 60%+ of them at a profit, positive realized PnL",
  profitable: "Profitable: positive realized PnL, not enough wins to call it proven",
  unprofitable: "Unprofitable: realized PnL at or below zero",
  high_churn: "High churn: traded thousands of tokens, likely automated",
  unreliable: "Unreliable: the lifetime PnL is too large to trust (likely a mispriced token)",
};

const WALLET_WEIGHT: Record<WalletLabel, number> = {
  proven_trader: 1,
  profitable: 0.6,
  high_churn: 0.3,
  unreliable: 0.2,
  unprofitable: 0.2,
};

function num(value: string | number | null | undefined, fallback = 0): number {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n: number, lo = 0, hi = 100): number {
  return Math.min(hi, Math.max(lo, n));
}

export function normalizeTraderRow(t: TopTraderRow): TraderRow {
  return {
    address: t.address,
    realizedUsd: num(t.realized_pnl_usd),
    unrealizedUsd: t.unrealized_pnl_usd == null ? null : num(t.unrealized_pnl_usd),
    balance: num(t.token_balance),
    buys: t.total_buy_count || 0,
    sells: t.total_sell_count || 0,
    boughtUsd: num(t.total_buy_usd),
    soldUsd: num(t.total_sell_usd),
  };
}

export function stance(row: TraderRow): Stance {
  if (row.balance > 0 || row.open) return row.buys > row.sells * 1.5 ? "accumulating" : "holding";
  return row.sells > 0 ? "exited" : "holding";
}

/** Wallets worth a wallet PnL lookup: skip likely bots and wallets that never bought. */
export function pickWallets(
  traders: TopTradersResponse | null,
  maxTrades: number = SMART_MONEY_BOT_TRADES,
  count: number = SMART_MONEY_WALLETS_TO_PROFILE
): string[] {
  const rows = (traders?.data.attributes.traders ?? []).map(normalizeTraderRow);
  return rows
    .filter((r) => r.buys > 0 && r.buys + r.sells <= maxTrades)
    .slice(0, count)
    .map((r) => r.address);
}

export function walletProfile(pnl: WalletPnlResponse | null): WalletProfile {
  const a = pnl?.data.attributes;
  if (!a) return { available: false };
  const stats = (a.token_stats ?? []).filter((s) => {
    const v = Math.abs(num(s.realized_pnl_usd));
    const vol = num(s.total_buy_usd) + num(s.total_sell_usd);
    return !(v > Math.max(vol * 25, 2_000_000) && v > 250_000);
  });
  const excluded = (a.token_stats ?? []).length - stats.length;
  const total = a.total_realized_pnl_usd == null ? null : num(a.total_realized_pnl_usd);
  const realized = total !== null && Math.abs(total) <= PNL_SANITY_CEILING_USD ? total : null;
  const sold = stats.filter((s) => (s.total_sell_count || 0) > 0).map((s) => num(s.realized_pnl_usd));
  const wins = sold.filter((v) => v > 0).length;
  const winRate = sold.length ? wins / sold.length : null;
  const tokens = a.total_tokens || 0;
  let label: WalletLabel;
  if (tokens > SMART_MONEY_HIGH_CHURN_TOKENS) label = "high_churn";
  else if (sold.length >= 5 && (winRate || 0) >= 0.6 && (realized ?? 0) > 0) label = "proven_trader";
  else if (realized === null) label = "unreliable";
  else if (realized > 0) label = "profitable";
  else label = "unprofitable";
  return {
    available: true,
    tokensTraded: tokens,
    tokensSoldInSample: sold.length,
    winRate: winRate === null ? null : Math.round(winRate * 1000) / 1000,
    realizedUsd: realized === null ? null : Math.round(realized),
    outliersExcluded: excluded,
    label,
  };
}

export interface BuildSmartMoneyInput {
  traders: TopTradersResponse | null;
  /** Wallet PnL responses, keyed by wallet address. */
  pnls: Record<string, WalletPnlResponse | null>;
  holders: TopHolderRow[];
  tokenAddress: string;
  symbol: string;
}

export function buildSmartMoney(input: BuildSmartMoneyInput): SmartMoneyResult {
  const { traders, pnls, holders, tokenAddress, symbol } = input;
  if (!traders) {
    return {
      available: false,
      verdict: "none",
      text: `Top trader data is unavailable for ${symbol}.`,
      score: 50,
      scanned: 0,
      realTraders: 0,
      stillHolding: 0,
      likelyBots: 0,
      neverBought: 0,
      wallets: [],
      reasons: ["No top-trader data for this token (Beta endpoint), scored neutral."],
    };
  }

  const heldAmount = new Map(
    holders.map((h) => [
      h.address,
      num((h as { amount?: string | number }).amount),
    ])
  );
  // Top holders rows in this module use the CoinGecko shape, where the
  // amount field is not present, so heldAmount is filled from the
  // percentage only when an amount is supplied by the caller. The balance
  // fill below therefore only applies when a holder row carries an amount.
  const rows = (traders.data.attributes.traders ?? []).map(normalizeTraderRow).map((r) => {
    const held = heldAmount.get(r.address) ?? 0;
    return r.balance > 0 || !(held > 0) ? r : { ...r, balance: held };
  });
  const real = rows.filter((r) => r.buys > 0 && r.buys + r.sells <= SMART_MONEY_BOT_TRADES);

  const wallets: ProfiledWallet[] = Object.keys(pnls).map((addr) => {
    let row = rows.find((r) => r.address === addr) || null;
    const stat = (pnls[addr]?.data.attributes.token_stats ?? []).find((x) => x.address === tokenAddress);
    if (row && stat && stat.unrealized_pnl_usd != null && !(row.balance > 0)) {
      row = { ...row, open: true };
    }
    return {
      address: addr,
      stance: row ? stance(row) : null,
      profile: walletProfile(pnls[addr]),
      realizedUsd: row?.realizedUsd ?? 0,
      balance: row?.balance ?? 0,
    };
  });

  const good = wallets.filter(
    (w) => w.profile.available && w.stance && (w.profile.label === "proven_trader" || w.profile.label === "profitable")
  );
  const inn = good.filter((w) => w.stance !== "exited").length;
  const adding = good.filter((w) => w.stance === "accumulating").length;
  const out = good.length - inn;

  let verdict: SmartVerdict;
  let text: string;
  if (!good.length) {
    verdict = "none";
    text = `No profitable top traders to follow in ${symbol}.`;
  } else if (inn === 0) {
    verdict = "out";
    text = `Smart money has exited ${symbol}.`;
  } else if (out === 0 && adding > 0) {
    verdict = "buying";
    text = `Smart money is net buying ${symbol}: ${adding} of ${good.length} profitable top traders are adding.`;
  } else if (out === 0) {
    verdict = "holding";
    text = `Smart money is holding ${symbol}: ${inn} of ${good.length} profitable top traders still in, none adding.`;
  } else {
    verdict = "split";
    text = `Smart money is split on ${symbol}: ${inn} of ${good.length} profitable top traders still in, ${out} out.`;
  }

  // Score, kit formula: 70% wallet stance weighted by label, 30% crowd hold share.
  const profiled = wallets.filter((w) => w.profile.available && w.stance && w.profile.label);
  let numSum = 0;
  let denSum = 0;
  const stanceValue: Record<Stance, number> = { accumulating: 1, holding: 0.5, exited: -1 };
  for (const w of profiled) {
    const q = WALLET_WEIGHT[w.profile.label as WalletLabel] ?? 0.2;
    numSum += q * stanceValue[w.stance as Stance];
    denSum += q;
  }
  const walletPart = denSum ? clamp(50 + (50 * numSum) / denSum) : 50;
  const holdShare = real.length ? real.filter((r) => r.balance > 0).length / real.length : 0;
  const crowdPart = clamp((holdShare / 0.5) * 100);
  const score = Math.round(0.7 * walletPart + 0.3 * crowdPart);

  const reasons: string[] = [text];
  const proven = profiled.filter((w) => w.profile.label === "proven_trader");
  if (proven.length) {
    reasons.push(`${proven.length} proven trader${proven.length > 1 ? "s" : ""}: ${proven.map((w) => w.stance).join(", ")}.`);
  }
  reasons.push(
    `${real.filter((r) => r.balance > 0).length} of ${real.length} real top traders hold ${symbol} now.`
  );
  const likelyBots = rows.filter((r) => r.buys + r.sells > SMART_MONEY_BOT_TRADES).length;
  if (likelyBots) reasons.push(`${likelyBots} of the top ${rows.length} traders look like bots or market makers (skipped).`);
  const neverBought = rows.filter((r) => r.buys === 0 && r.sells > 0).length;
  if (neverBought >= 3) reasons.push(`${neverBought} top traders sold tokens they never bought.`);

  return {
    available: true,
    verdict,
    text,
    score,
    scanned: rows.length,
    realTraders: real.length,
    stillHolding: real.filter((r) => r.balance > 0).length,
    likelyBots,
    neverBought,
    wallets,
    reasons,
  };
}
