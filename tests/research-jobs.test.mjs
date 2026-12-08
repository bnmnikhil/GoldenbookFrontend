import test from "node:test";
import assert from "node:assert/strict";
import {
  anyOpen, companyLine, companyList, jobLine, jobOpen, jobPercent, whenLabel,
} from "../src/features/research/jobs.ts";

const job = (over) => ({
  id: 7, kind: "filing_import", state: "running", total: 120, succeeded: 32, failed: 2, error: null,
  createdAt: "2026-12-08T10:00:00Z", startedAt: "2026-12-08T10:00:01Z", finishedAt: null, ...over,
});

test("a job's line says where it stands", () => {
  assert.equal(jobLine(job({ state: "queued", succeeded: 0, failed: 0 })), "Waiting to start: 120 filings");
  assert.equal(jobLine(job({})), "Importing: 34 of 120 filings, 2 failed");
  assert.equal(jobLine(job({ failed: 0 })), "Importing: 32 of 120 filings");
  assert.equal(jobLine(job({ state: "done", succeeded: 118 })), "Done: 120 filings, 2 failed");
  assert.equal(jobLine(job({ state: "done", total: 1, succeeded: 1, failed: 0 })), "Done: 1 filing");
  assert.equal(jobLine(job({ state: "cancelled" })), "Cancelled after 34 of 120 filings, 2 failed");
  assert.equal(jobLine(job({ state: "failed", failed: 0, error: "DataAccessException: gone" })),
    "Stopped after 32 of 120 filings: DataAccessException: gone");
});

test("only queued and running jobs are open, and only they keep the page polling", () => {
  assert.equal(jobOpen(job({ state: "queued" })), true);
  assert.equal(jobOpen(job({})), true);
  for (const state of ["done", "failed", "cancelled", "paused"]) assert.equal(jobOpen(job({ state })), false);
  assert.equal(anyOpen([job({ state: "done" }), job({ state: "queued" })]), true);
  assert.equal(anyOpen([job({ state: "done" })]), false);
  assert.equal(anyOpen(undefined), false);
});

test("progress is a whole percentage, and an empty finished job is full", () => {
  assert.equal(jobPercent(job({})), 28);
  assert.equal(jobPercent(job({ succeeded: 200 })), 100);
  assert.equal(jobPercent(job({ total: 0, succeeded: 0, failed: 0, state: "done" })), 100);
  assert.equal(jobPercent(job({ total: 0, succeeded: 0, failed: 0, state: "queued" })), 0);
});

test("times are India's", () => {
  assert.equal(whenLabel("2026-12-08T10:00:00Z"), "8 Dec, 15:30");
  assert.equal(whenLabel("2026-12-31T20:05:00Z"), "1 Jan, 01:35");
});

test("companies are listed briefly, each with its share", () => {
  const c = (symbol, over) => ({ symbol, total: 64, done: 0, failed: 0, pending: 64, ...over });
  assert.equal(companyList([c("ITC"), c("TCS")]), "ITC, TCS");
  assert.equal(companyList(["A", "B", "C", "D", "E"].map((s) => c(s))), "A, B, C and 2 more");
  assert.equal(companyLine(c("ITC")), "Waiting: 64 filings");
  assert.equal(companyLine(c("ITC", { done: 30, failed: 2, pending: 32 })), "32 of 64 imported, 2 failed");
  assert.equal(companyLine(c("ITC", { done: 30, pending: 0 })), "30 of 64 imported, 34 skipped");
});
