import test from "node:test";
import assert from "node:assert/strict";
import { stockPath, teaserTitle } from "../src/features/research/teaser.ts";

test("the public stock page's title names the company, symbol and latest quarter", () => {
  assert.equal(
    teaserTitle("ITC", "ITC Limited", "2024-12-31"),
    "ITC Limited (ITC) quarterly results Dec 2024: revenue, profit, margin | GoldenBook",
  );
});

test("before the results are known, the title falls back to the symbol and no quarter", () => {
  assert.equal(teaserTitle("TCS", null), "TCS quarterly results: revenue, profit, margin | GoldenBook");
});

test("a stock's path is public for a visitor and inside the app when signed in", () => {
  assert.equal(stockPath("ITC", "public"), "/stocks/ITC");
  assert.equal(stockPath("ITC", "app"), "/app/stocks/ITC");
  assert.equal(stockPath("M&M", "public"), "/stocks/M%26M");
});
