export interface AutopsyEvidence {
  safetyScore: number | null;
  riskScore: number;
  top10PctExLp: number | null;
  authorityActive: boolean;
  developerPct: number | null;
  washSuspect: boolean;
  honeypot: boolean;
  netOutShare: number | null;
}

export type AutopsyVerdict = "SURVIVES" | "SUSPECT" | "RUGGED";

export interface AutopsyResult {
  verdict: AutopsyVerdict;
  confidence: number;
}

export function autopsyVerdict(e: AutopsyEvidence): AutopsyResult {
  const hardRug =
    e.honeypot ||
    (e.authorityActive && (e.top10PctExLp ?? 0) > 60) ||
    e.riskScore < 20 ||
    (e.safetyScore != null && e.safetyScore < 25);

  const warnings = [
    e.safetyScore != null && e.safetyScore < 55,
    (e.top10PctExLp ?? 0) > 40,
    e.washSuspect,
    (e.netOutShare ?? 0) >= 0.5,
    e.authorityActive,
    (e.developerPct ?? 0) > 10,
  ].filter(Boolean).length;

  const verdict: AutopsyVerdict = hardRug ? "RUGGED" : warnings >= 2 ? "SUSPECT" : "SURVIVES";
  const base = e.safetyScore != null ? (e.safetyScore + e.riskScore) / 2 : e.riskScore;
  const confidence = Math.max(0, Math.min(100, Math.round(base - warnings * 6)));
  return { verdict, confidence };
}
