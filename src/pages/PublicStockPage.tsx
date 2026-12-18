import { FileSearch } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/states";
import { PriceSection } from "@/features/research/PriceSection";
import { PublicResearchLayout, SignInForMore } from "@/features/research/PublicResearchLayout";
import { usePublicStock } from "@/features/research/hooks";
import { basesOf, dateLabel, quartersFor } from "@/features/research/fundamentals";
import { teaserTitle } from "@/features/research/teaser";
import { Results } from "@/pages/StockPage";

const panel = "rounded-lg border border-border bg-card p-4 sm:p-5";

/**
 * One stock for a visitor who is not signed in: the teaser (latest four quarters, key figures,
 * a year of prices) and an invitation to sign in for the rest. Reads only `/api/public/**`, so no
 * live quotes and no portfolio: the price used for P/E and market cap is the latest stored close.
 */
export function PublicStockPage() {
  const symbol = (useParams().symbol ?? "").toUpperCase();
  const query = usePublicStock(symbol);
  const state = query.data;
  const loaded = state?.status === "loaded" ? state.data : undefined;
  const basis = loaded ? basesOf(loaded)[0] : undefined;
  const latest = loaded && basis ? quartersFor(loaded, basis).at(-1) : undefined;

  return (
    <PublicResearchLayout title={teaserTitle(symbol, loaded?.name, latest?.periodEnd)}>
      <div className="page-stack pb-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link to="/stocks" className="underline-offset-2 hover:text-foreground hover:underline">Stocks</Link>
          <span aria-hidden="true">/</span>
          <span className="text-foreground">{symbol}</span>
        </nav>

        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {loaded?.name ?? symbol} quarterly results
          </h1>
          <p className="text-sm text-muted-foreground">
            NSE: {symbol}
            {loaded?.price ? ` · Close ₹${loaded.price.lastClose} on ${dateLabel(loaded.price.lastDate)}` : ""}
          </p>
        </header>

        {query.isLoading && <Skeleton className="h-64 w-full" />}
        {query.isError && (
          <div className={panel}><ErrorState title="Couldn't load this stock's results" onRetry={() => { void query.refetch(); }} /></div>
        )}
        {state?.status === "hidden" && (
          <div className={panel}>
            <EmptyState icon={<FileSearch />} title="Stock pages are not open yet"
              description="They are being prepared. Sign in to GoldenBook for your positions, holdings and payoff charts." />
          </div>
        )}
        {state?.status === "not-loaded" && (
          <>
            <div className={panel}>
              <EmptyState icon={<FileSearch />} title={`No results loaded for ${symbol}`}
                description="Companies are being added in batches. See the list of companies loaded so far." />
            </div>
            <PriceSection symbol={symbol} scope="public" />
          </>
        )}
        {loaded && (
          <>
            <Results data={loaded} price={loaded.price?.lastClose ?? null} symbol={symbol} scope="public" annual={false} />
            <SignInForMore symbol={symbol} quartersShown={loaded.quarters.length} quartersStored={loaded.quartersStored} />
          </>
        )}

        <p className="text-xs text-muted-foreground">
          Figures are shown as reported by the company in its filings with NSE. Prices are NSE's daily closing prices.
          GoldenBook does not give investment advice or recommendations.
        </p>
      </div>
    </PublicResearchLayout>
  );
}
