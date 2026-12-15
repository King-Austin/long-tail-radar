import { test } from "node:test";
import assert from "node:assert/strict";
import { autopsyVerdict, type AutopsyEvidence } from "../autopsy.ts";

const clean: AutopsyEvidence = {
  safetyScore: 80,
  riskScore: 75,
  top10PctExLp: 20,
  authorityActive: false,
  developerPct: 2,
  washSuspect: false,
  honeypot: false,
  netOutShare: 0.1,
};

test("clean token survives", () => {
  assert.equal(autopsyVerdict(clean).verdict, "SURVIVES");
});

test("honeypot is rugged", () => {
  assert.equal(autopsyVerdict({ ...clean, honeypot: true }).verdict, "RUGGED");
});

test("active authority with heavy concentration is rugged", () => {
  assert.equal(autopsyVerdict({ ...clean, authorityActive: true, top10PctExLp: 70 }).verdict, "RUGGED");
});

test("very low safety is rugged", () => {
  assert.equal(autopsyVerdict({ ...clean, safetyScore: 10 }).verdict, "RUGGED");
});

test("two warnings without a hard rug is suspect", () => {
  const e = { ...clean, top10PctExLp: 45, washSuspect: true };
  assert.equal(autopsyVerdict(e).verdict, "SUSPECT");
});

test("majority of top traders out is a warning not a rug on its own", () => {
  assert.equal(autopsyVerdict({ ...clean, netOutShare: 0.6 }).verdict, "SURVIVES");
  assert.equal(autopsyVerdict({ ...clean, netOutShare: 0.6, top10PctExLp: 45 }).verdict, "SUSPECT");
});

test("confidence stays in 0-100 and drops with warnings", () => {
  const high = autopsyVerdict(clean).confidence;
  const low = autopsyVerdict({ ...clean, top10PctExLp: 45, washSuspect: true, authorityActive: true }).confidence;
  assert.ok(high >= 0 && high <= 100);
  assert.ok(low >= 0 && low <= 100);
  assert.ok(low < high);
});
