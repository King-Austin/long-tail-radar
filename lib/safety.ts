// Safety score, 0-100. Higher is safer. Pure functions, no I/O.
// Ported and adapted from the CoinGecko Long Tail Builder Kit
// trading-screener recipe (score.js safetyScore and gates, token rules
// in config.json). Radar's own risk score in lib/risk.ts is UNCHANGED.
// Safety is a second panel, not a rewrite of that score.
//
// Weights, token rules: GT score 35, authorities 25, concentration 25,
// holders 15. For a regular token, mint and freeze authority should both
// be revoked. Tokenized stocks are different: the issuer holds those
// controls by design, so this module treats a token as a regular token
// unless the caller says it is a stock (isStockToken). Radar only calls
// it for regular long-tail tokens, so authorities are gates here.

import type { TokenInfoResponse, TopHolderRow, TopHoldersResponse } from "./coingecko";

export type SafetyLabel = "Lower risk" | "Medium risk" | "High risk";

export interface SafetyInput {
  gtScore: number | null;
  gtVerified: boolean;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: string | null;
  holdersCount: number | null;
  /** Top 10 share from token info, percent. */
  top10Pct: number | null;
  /** Top 10 share excluding the liquidity pool, percent. Preferred when known. */
  top10PctExLp: number | null;
  developerPct: number | null;
  /** Graduation percent for Pump.fun tokens, when CoinGecko reports it. */
  graduationPct: number | null;
  /** True for a tokenized stock, where mint/freeze authority is expected. */
  isStockToken?: boolean;
}

export interface SafetyBreakdown {
  gtScore: number;
  authorities: number;
  concentration: number;
  holders: number;
}

export interface SafetyResult {
  score: number;
  label: SafetyLabel;
  breakdown: SafetyBreakdown;
  /** Hard gates that force an Avoid decision. */
  flags: string[];
  reasons: string[];
  /** Raw facts, for the UI, so nothing is hidden. */
  facts: {
    gtScore: number | null;
    gtVerified: boolean;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    isHoneypot: string | null;
    holdersCount: number | null;
    top10Pct: number | null;
    top10PctExLp: number | null;
    developerPct: number | null;
    graduationPct: number | null;
  };
}

export const SAFETY_TOP10_GATE = 60;
export const SAFETY_DEVELOPER_GATE = 20;

function num(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function clamp(n: number, lo = 0, hi = 100): number {
  return Math.min(hi, Math.max(lo, n));
}

export function safetyLabelFor(score: number): SafetyLabel {
  if (score >= 70) return "Lower risk";
  if (score >= 40) return "Medium risk";
  return "High risk";
}

/** Top 10 holders share excluding the liquidity pool, percent. */
export function calculateTop10ExLp(holders: TopHolderRow[], poolAddress: string | null): number | null {
  if (!holders || holders.length === 0) return null;
  const exLp = holders
    .filter((h) => !/\bLP\b/i.test(h.label ?? "") && h.address !== poolAddress)
    .slice(0, 10);
  if (exLp.length === 0) return null;
  const sum = exLp.reduce((total, h) => total + (num(h.percentage) ?? 0), 0);
  return Math.round(sum * 100) / 100;
}

/** Build a SafetyInput from raw CoinGecko responses. Returns null when there is no info at all. */
export function buildSafetyInput(
  info: TokenInfoResponse | null,
  holdersRes: TopHoldersResponse | null,
  poolAddress: string | null
): SafetyInput | null {
  if (!info) return null;
  const a = info.data.attributes;
  const holderRows = holdersRes?.data.attributes.holders ?? [];
  const isStock = (a.categories ?? []).includes("Tokenized Stocks");
  return {
    gtScore: num(a.gt_score),
    gtVerified: !!a.gt_verified,
    mintAuthority: a.mint_authority ?? null,
    freezeAuthority: a.freeze_authority ?? null,
    isHoneypot: a.is_honeypot ?? null,
    holdersCount: a.holders?.count ?? null,
    top10Pct: num(a.holders?.distribution_percentage?.top_10),
    top10PctExLp: calculateTop10ExLp(holderRows, poolAddress),
    developerPct: num(a.developer_holding_percentage),
    graduationPct: num(a.launchpad_details?.graduation_percentage),
    isStockToken: isStock,
  };
}

export function calculateSafety(input: SafetyInput): SafetyResult {
  const top10 = input.top10PctExLp ?? input.top10Pct;
  const isStock = !!input.isStockToken;

  const gtPart = input.gtScore ?? 0;
  const authPart = isStock
    ? 50
    : (input.mintAuthority === "no" ? 50 : 0) + (input.freezeAuthority === "no" ? 50 : 0);
  const concPart =
    top10 === null ? 50 : clamp(100 - ((top10 - 15) / (60 - 15)) * 100);
  const holdersPart = input.holdersCount
    ? clamp((Math.log10(input.holdersCount) / Math.log10(50000)) * 100)
    : 0;

  const breakdown: SafetyBreakdown = {
    gtScore: Math.round(gtPart),
    authorities: authPart,
    concentration: Math.round(concPart),
    holders: Math.round(holdersPart),
  };
  // Weighted: GT 35, authorities 25, concentration 25, holders 15.
  const score = Math.round(
    (breakdown.gtScore * 35 + breakdown.authorities * 25 + breakdown.concentration * 25 + breakdown.holders * 15) / 100
  );

  const flags: string[] = [];
  const reasons: string[] = [];

  reasons.push(
    input.gtScore === null
      ? "GT Score is not available for this token."
      : `GT Score ${input.gtScore.toFixed(1)}${input.gtVerified ? " (GT Verified)" : ""}.`
  );

  if (isStock) {
    reasons.push("Mint and freeze authority are the issuer controls for a tokenized stock, not a red flag by themselves.");
  } else if (input.mintAuthority === "no" && input.freezeAuthority === "no") {
    reasons.push("Mint and freeze authority are both revoked.");
  } else {
    reasons.push(
      `Mint authority ${input.mintAuthority ?? "unknown"}, freeze authority ${input.freezeAuthority ?? "unknown"}.`
    );
  }

  if (!isStock && input.mintAuthority === "yes") {
    flags.push("Mint authority is still active");
    reasons.push("Mint authority is still active, so new tokens can be created.");
  }
  if (!isStock && input.freezeAuthority === "yes") {
    flags.push("Freeze authority is still active");
    reasons.push("Freeze authority is still active, so accounts can be frozen.");
  }
  if (String(input.isHoneypot).toLowerCase() === "yes") {
    flags.push("Flagged as a honeypot");
    reasons.push("CoinGecko flags this token as a honeypot.");
  } else if (input.isHoneypot) {
    reasons.push(`Honeypot status: ${input.isHoneypot}.`);
  }
  if (top10 !== null) {
    reasons.push(
      `Top 10 holders own ${top10.toFixed(1)}%${input.top10PctExLp !== null ? " excluding the liquidity pool" : ""}.`
    );
    if (top10 > SAFETY_TOP10_GATE) {
      flags.push(`Top 10 holders own ${top10.toFixed(1)}% (limit ${SAFETY_TOP10_GATE}%)`);
    }
  } else {
    reasons.push("Top 10 holder share is not available.");
  }
  if (input.developerPct !== null) {
    reasons.push(`Developer holds ${input.developerPct.toFixed(1)}%.`);
    if (!isStock && input.developerPct > SAFETY_DEVELOPER_GATE) {
      flags.push(`Developer holds ${input.developerPct.toFixed(1)}% (limit ${SAFETY_DEVELOPER_GATE}%)`);
    }
  }
  if (input.holdersCount) {
    reasons.push(`${input.holdersCount.toLocaleString("en-US")} holders.`);
  }
  if (input.graduationPct !== null) {
    reasons.push(`Bonding curve graduation: ${input.graduationPct.toFixed(1)}%.`);
  }

  return {
    score,
    label: safetyLabelFor(score),
    breakdown,
    flags,
    reasons,
    facts: {
      gtScore: input.gtScore,
      gtVerified: input.gtVerified,
      mintAuthority: input.mintAuthority,
      freezeAuthority: input.freezeAuthority,
      isHoneypot: input.isHoneypot,
      holdersCount: input.holdersCount,
      top10Pct: input.top10Pct,
      top10PctExLp: input.top10PctExLp,
      developerPct: input.developerPct,
      graduationPct: input.graduationPct,
    },
  };
}
