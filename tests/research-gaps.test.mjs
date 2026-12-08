import test from "node:test";
import assert from "node:assert/strict";
import { gapLines, gapSummary, quarterList, visibleCompanies } from "../src/features/research/gaps.ts";

const basis = (over) => ({
  basis: "consolidated", first: "2018-03-31", last: "2026-09-30", stored: 35, missing: [], overdue: [], complete: true, ...over,
});
const company = (over) => ({
  symbol: "ITC", name: "ITC Limited", first: "2018-03-31", last: "2026-09-30", startsLate: false,
  bases: [basis({}), basis({ basis: "standalone" })], complete: true, ...over,
});

const eicher = company({
  symbol: "EICHERMOT", name: "Eicher Motors Limited", last: "2026-06-30", complete: false,
  bases: [basis({ last: "2026-06-30", overdue: ["2026-09-30"], complete: false })],
});
const bajaj = company({
  symbol: "BAJAJ-AUTO", complete: false,
  bases: [
    basis({ missing: ["2022-06-30", "2026-03-31"], complete: false }),
    basis({ basis: "standalone", missing: ["2022-06-30"], complete: false }),
  ],
});
const nestle = company({ symbol: "NESTLEIND", first: "2023-09-30", startsLate: true });

test("a few quarters are listed; many become a span", () => {
  assert.equal(quarterList(["2022-06-30", "2026-03-31"]), "Jun 2022, Mar 2026");
  assert.equal(
    quarterList(["2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"]),
    "7 quarters, Mar 2025 to Sep 2026");
});

test("each incomplete basis gets one line, overdue before missing", () => {
  assert.deepEqual(gapLines(eicher), ["Consolidated: overdue Sep 2026"]);
  assert.deepEqual(gapLines(bajaj), ["Consolidated: missing Jun 2022, Mar 2026", "Standalone: missing Jun 2022"]);
  const both = company({ bases: [basis({ overdue: ["2026-09-30"], missing: ["2022-06-30"], complete: false })] });
  assert.deepEqual(gapLines(both), ["Consolidated: overdue Sep 2026; missing Jun 2022"]);
});

test("a complete company has no lines unless its history starts late", () => {
  assert.deepEqual(gapLines(company({})), []);
  assert.deepEqual(gapLines(nestle), ["History starts Sep 2023"]);
});

test("the summary counts gaps and names the quarter that is due", () => {
  const report = { asOf: "2026-12-08", latestDue: "2026-09-30", complete: 44, incomplete: 2, companies: [] };
  assert.equal(gapSummary(report), "2 of 46 companies have gaps. Every company should have Sep 2026 by 8 Dec 2026.");
  assert.equal(gapSummary({ ...report, complete: 46, incomplete: 0 }),
    "All 46 companies are complete. Every company should have Sep 2026 by 8 Dec 2026.");
  assert.equal(gapSummary({ ...report, complete: 0, incomplete: 0 }), "No companies loaded yet.");
});

test("only companies needing attention are shown until all are asked for", () => {
  const report = { asOf: "2026-12-08", latestDue: "2026-09-30", complete: 2, incomplete: 2,
    companies: [eicher, bajaj, nestle, company({})] };
  assert.deepEqual(visibleCompanies(report, false).map((c) => c.symbol), ["EICHERMOT", "BAJAJ-AUTO", "NESTLEIND"]);
  assert.equal(visibleCompanies(report, true).length, 4);
});
