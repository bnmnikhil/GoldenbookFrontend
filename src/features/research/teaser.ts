import { quarterLabel } from "./fundamentals.ts";

/**
 * The public stock page's document title, written for the searches it should answer:
 * "ITC Limited (ITC) quarterly results Dec 2024: revenue, profit, margin | GoldenBook".
 * Falls back to the symbol, and drops the quarter, while the results are not known.
 */
export function teaserTitle(symbol: string, name: string | null | undefined, latestPeriodEnd?: string): string {
  const who = name ? `${name} (${symbol})` : symbol;
  const when = latestPeriodEnd ? ` ${quarterLabel(latestPeriodEnd)}` : "";
  return `${who} quarterly results${when}: revenue, profit, margin | GoldenBook`;
}

/** The path of a stock's page: public for a visitor, inside the app when signed in. */
export function stockPath(symbol: string, scope: "app" | "public"): string {
  return `${scope === "public" ? "/stocks" : "/app/stocks"}/${encodeURIComponent(symbol)}`;
}
