import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { LegalFooter } from "@/features/legal/LegalFooter";

/**
 * Shell for the Research pages a visitor reads without signing in (`/stocks`, `/stocks/:symbol`).
 * Its own header, like the legal pages, since these sit outside AppShell and AuthGuard. Nothing in
 * it calls a signed-in route: a 401 there would send the visitor to the login page.
 */
export function PublicResearchLayout({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => { document.title = before; };
  }, [title]);

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link to="/" aria-label="GoldenBook home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-4 text-sm">
          <Link to="/stocks" className="text-muted-foreground hover:text-foreground">Stocks</Link>
          <Button asChild size="sm"><Link to="/login">Sign in / Sign up</Link></Button>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">{children}</main>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <LegalFooter />
      </div>
    </div>
  );
}

/** The teaser's one call to action: what signing in adds, said plainly. */
export function SignInForMore({ symbol, quartersShown, quartersStored }: {
  symbol: string; quartersShown: number; quartersStored: number;
}) {
  const more = quartersStored > quartersShown;
  return (
    <section aria-label="Sign in for more" className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--gb-gold-edge)] bg-[var(--gb-gold-soft)] px-4 py-4 sm:px-5">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">
          {more ? `See the full history of ${symbol}` : `See more of ${symbol}`}
        </h2>
        <p className="text-sm text-muted-foreground">
          Sign in free for the full quarterly history, yearly profit and loss with growth, and your own positions and
          holdings in {symbol} from your broker accounts.
        </p>
      </div>
      <Button asChild><Link to="/login">Sign in free</Link></Button>
    </section>
  );
}
