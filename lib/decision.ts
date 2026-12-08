// Decision log: Buy, Watch, or Avoid, with reasons. Pure function, no I/O.
// Adapted from the CoinGecko Long Tail Builder Kit trading-screener
// recipe (scoreCandidate, thresholds in config.json). The decision reuses
// Radar's existing risk score in lib/risk.ts, which is UNCHANGED.
// A safety hard gate overrides the risk score: a token with an active
// mint or freeze authority, top 10 holders over 60%, or a developer over
// 20% is Avoid even if its risk score is high. That is the kit's gate
// rule, and it is shown to the user, not hidden.

export type Decision = "Buy" | "Watch" | "Avoid";

export interface DecisionInput {
  riskScore: number;
  riskLabel: string;
  /** Safety result, when the token detail call succeeded. */
  safety?: { score: number; flags: string[] } | null;
  /** One sentence smart money verdict, when available. */
  smartMoneyText?: string | null;
  symbol?: string;
}

export interface DecisionResult {
  decision: Decision;
  reasons: string[];
}

export function makeDecision(input: DecisionInput): DecisionResult {
  const { riskScore, riskLabel, safety, smartMoneyText, symbol } = input;
  const reasons: string[] = [];
  const name = symbol ?? "This token";

  if (safety && safety.flags.length > 0) {
    reasons.push(`Safety check flagged ${name}: ${safety.flags.join("; ")}.`);
    reasons.push(`Risk score is ${riskScore} (${riskLabel}), safety score is ${safety.score}.`);
    if (smartMoneyText) reasons.push(smartMoneyText);
    return { decision: "Avoid", reasons };
  }

  const decision: Decision = riskScore >= 70 ? "Buy" : riskScore >= 40 ? "Watch" : "Avoid";
  reasons.push(`Risk score is ${riskScore} (${riskLabel}).`);
  if (safety) reasons.push(`Safety score is ${safety.score}, with no hard safety flags.`);
  if (smartMoneyText) reasons.push(smartMoneyText);
  if (decision === "Buy") reasons.push("No hard safety flag, and the risk score is 70 or higher.");
  if (decision === "Watch") reasons.push("Worth watching, but not a clear Buy on risk alone.");
  if (decision === "Avoid") reasons.push("Risk score is under 40, so this is an Avoid on risk alone.");
  return { decision, reasons };
}
