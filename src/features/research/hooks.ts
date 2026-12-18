import { useQuery } from "@tanstack/react-query";
import { missingKind, type StockFundamentals } from "@/features/research/fundamentals";
import type { StockListing } from "@/features/research/search";
import type { TeaserStock } from "@/types/api";
import { api, ApiError } from "@/lib/api";

/**
 * Where Research data is read from: `app`, the signed-in routes (`/api/research/**`), or `public`,
 * the teaser a visitor reads without signing in (`/api/public/research/**`).
 */
export type ResearchScope = "app" | "public";

/**
 * A stock's results, or why there are none. Not loaded and hidden are answers, not errors, so
 * they resolve rather than throw: the page shows each as its own state, and nothing retries.
 */
export type StockResultsState<T = StockFundamentals> =
  | { status: "loaded"; data: T }
  | { status: "not-loaded" }
  | { status: "hidden" };

async function settle<T>(load: () => Promise<T>): Promise<StockResultsState<T>> {
  try {
    return { status: "loaded", data: await load() };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { status: missingKind(error.body) };
    throw error;
  }
}

/** The loaded companies, or hidden (a bare 404) for an account outside the Research audience. */
export type StockListState = { status: "loaded"; stocks: StockListing[] } | { status: "hidden" };

function fetchStockList(scope: ResearchScope): () => Promise<StockListState> {
  return async () => {
    try {
      const body = scope === "public" ? await api.publicStocks() : await api.researchStocks();
      return { status: "loaded", stocks: body.stocks };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return { status: "hidden" };
      throw error;
    }
  };
}

/** One query for the search page and the nav tab, so the tab costs no request of its own. */
export function useStockList(scope: ResearchScope = "app") {
  return useQuery({
    queryKey: ["research", scope, "stocks"],
    queryFn: fetchStockList(scope),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** True once the list has answered for this account; the Research tab shows only then. */
export function useResearchAvailable(): boolean {
  return useStockList().data?.status === "loaded";
}

/** A year of daily prices for the price section. Stored once a day, so five minutes is plenty fresh. */
export function useStockPrices(symbol: string, scope: ResearchScope = "app") {
  return useQuery({
    queryKey: ["research", scope, "prices", symbol],
    queryFn: () => (scope === "public" ? api.publicStockPrices(symbol) : api.stockPrices(symbol)),
    enabled: symbol.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useStockFundamentals(symbol: string) {
  return useQuery({
    queryKey: ["research", "app", "stock", symbol],
    queryFn: () => settle(() => api.stockFundamentals(symbol)),
    enabled: symbol.length > 0,
    staleTime: 60_000,
    retry: false,
  });
}

/** The teaser of one stock for a visitor: latest four quarters per basis. */
export function usePublicStock(symbol: string) {
  return useQuery({
    queryKey: ["research", "public", "stock", symbol],
    queryFn: () => settle<TeaserStock>(() => api.publicStock(symbol)),
    enabled: symbol.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
