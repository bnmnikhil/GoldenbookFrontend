import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { gapLines, gapSummary, visibleCompanies } from "@/features/research/gaps";
import { quarterLabel } from "@/features/research/fundamentals";
import { POLL_MS, anyOpen, companyLine, jobLine, jobOpen, jobPercent, whenLabel } from "@/features/research/jobs";
import {
  MAX_FILINGS, MAX_LIST_BYTES, countOutcomes, dailyStatusLine, daysBetween, defaultPriceRange, normaliseSymbol, previewList, splitRange,
  todayInIndia, type ListPreview,
} from "@/features/research/importTools";
import { ApiError, api } from "@/lib/api";
import type { FilingImportResult, PriceLoadReport } from "@/types/api";

/**
 * The owner loads company results and daily prices (ANALYTICS-PLAN.md AN-25), instead of pasting
 * into the browser console. Not in the navigation; reached from /app/admin. The endpoints answer
 * 404 to anyone but the owner, and so does this page, through the status endpoint's same guard.
 */
export function ResearchAdminPage() {
  const owner = useQuery({ queryKey: ["admin", "status"], queryFn: api.adminStatus, retry: false });
  if (owner.isLoading) return <Skeleton className="h-96 w-full" />;
  if (owner.error instanceof ApiError && owner.error.status === 404) {
    return <ErrorState title="Not available" description="This page is not available for your account." />;
  }
  if (owner.error) return <ErrorState onRetry={() => owner.refetch()} />;

  return (
    <div className="page-stack">
      <PageHeader
        title="Research data"
        description="Load a company's quarterly results from NSE's exported lists, and NSE's daily prices."
        actions={<Button asChild variant="outline"><Link to="/app/admin">Status</Link></Button>}
      />
      <Gaps />
      <ImportResults />
      <ImportQueue />
      <LoadPrices />
      <UploadFiling />
    </div>
  );
}

/** The message an endpoint put in its 400 body, or a plain fallback. */
function reason(error: unknown): string {
  if (error instanceof ApiError) {
    const body = error.body as { message?: string } | undefined;
    if (body?.message) return body.message;
    if (error.status === 404) return "Not available for this account.";
    return error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader className="space-y-1">
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

function Counts({ counts }: { counts: Record<string, number> }) {
  return (
    <p className="text-sm tabular-nums">
      {Object.entries(counts).map(([outcome, n]) => `${n} ${outcome.toLowerCase().replace(/_/g, " ")}`).join(" · ")}
    </p>
  );
}

// ------------------------------------------------------------------------------------------- gaps

/** What to import next: each company's overdue and missing quarters (GET /api/admin/research/gaps). */
function Gaps() {
  const report = useQuery({ queryKey: ["admin", "research", "gaps"], queryFn: api.researchGaps, retry: false });
  const [all, setAll] = useState(false);

  return (
    <Section title="Gaps"
      description="Quarters each loaded company should have and does not. Overdue: due after the last one stored, so the filing should be on NSE now. Missing: a hole between stored quarters.">
      {report.isLoading && <Skeleton className="h-24 w-full" />}
      {report.error && <p role="alert" className="text-sm text-loss">{reason(report.error)}</p>}
      {report.data && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-sm">{gapSummary(report.data)}</p>
            <Button variant="outline" size="sm" onClick={() => setAll(!all)}>
              {all ? "Only those with gaps" : "Show all"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => { void report.refetch(); }} disabled={report.isFetching}>
              {report.isFetching ? "Checking…" : "Check again"}
            </Button>
          </div>
          {visibleCompanies(report.data, all).length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Stored</TableHead>
                  <TableHead>To fix</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleCompanies(report.data, all).map((company) => {
                  const lines = gapLines(company);
                  return (
                    <TableRow key={company.symbol}>
                      <TableCell className="align-top">
                        <Link className="font-medium hover:underline" to={`/app/stocks/${encodeURIComponent(company.symbol)}`}>
                          {company.symbol}
                        </Link>
                        <div className="text-xs text-muted-foreground">{company.name}</div>
                      </TableCell>
                      <TableCell className="align-top tabular-nums text-sm">
                        {quarterLabel(company.first)} to {quarterLabel(company.last)}
                      </TableCell>
                      <TableCell className="align-top text-sm">
                        {lines.length === 0 ? <span className="text-muted-foreground">Complete</span>
                          : <ul className="space-y-0.5">{lines.map((line) => <li key={line}>{line}</li>)}</ul>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------------------- results

/** Adds a company's filings to the server's import queue; the server works it in the background. */
function ImportResults() {
  const queryClient = useQueryClient();
  const [symbol, setSymbol] = useState("");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [preview, setPreview] = useState<ListPreview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [inputKey, setInputKey] = useState(0);

  const company = normaliseSymbol(symbol);

  const choose = async (list: FileList | null) => {
    setAdded(null);
    setProblem(null);
    if (!list || list.length === 0) return;
    const chosen = Array.from(list);
    const tooBig = chosen.find((file) => file.size > MAX_LIST_BYTES);
    if (tooBig) {
      setProblem(`${tooBig.name} is larger than 1 MB, which an NSE results list never is.`);
      return;
    }
    const combined = (await Promise.all(chosen.map((file) => file.text()))).join("\n");
    setFiles(chosen.map((file) => file.name));
    setText(combined);
    setPreview(previewList(combined));
  };

  const add = async () => {
    if (!company || !preview) return;
    setAdding(true);
    setProblem(null);
    setAdded(null);
    try {
      const job = await api.queueImport([{ symbol: company, text }]);
      setAdded(`${company}: ${job.total} filing${job.total === 1 ? "" : "s"} queued as job ${job.id}.`);
      setSymbol("");
      setText("");
      setFiles([]);
      setPreview(null);
      setInputKey((key) => key + 1);
      void queryClient.invalidateQueries({ queryKey: ["admin", "research", "jobs"] });
    } catch (error) {
      setProblem(reason(error));
    } finally {
      setAdding(false);
    }
  };

  const count = preview?.addresses.length ?? 0;
  const blocked = !company || count === 0 || count > MAX_FILINGS || adding;

  return (
    <Section title="Import results"
      description="On NSE, open the company's Financial Results and Integrated Filing - Financials tabs, download each table, and choose both files here. The server imports them in the background, about 2 seconds for each filing not stored before; you can close this page.">
      <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <Field label="NSE symbol" htmlFor="import-symbol">
          <Input id="import-symbol" value={symbol} placeholder="ITC" autoComplete="off"
            onChange={(event) => setSymbol(event.target.value)} aria-invalid={symbol !== "" && !company} />
        </Field>
        <Field label="NSE's exported lists" htmlFor="import-files">
          <Input key={inputKey} id="import-files" type="file" multiple accept=".csv,.txt,text/csv,text/plain"
            onChange={(event) => { void choose(event.target.files); }} />
        </Field>
      </div>
      {symbol !== "" && !company && <p className="text-sm text-loss">Use the NSE symbol, such as ITC, M&amp;M or BAJAJ-AUTO.</p>}
      {preview && (
        <p className="text-sm text-muted-foreground">
          {files.join(", ")}: <span className="text-foreground">{count} filing{count === 1 ? "" : "s"} found</span>
          {preview.withoutFile > 0 && `, ${preview.withoutFile} older row${preview.withoutFile === 1 ? "" : "s"} with no file at NSE`}.
          {count > MAX_FILINGS && ` At most ${MAX_FILINGS} for one company.`}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => { void add(); }} disabled={blocked}>{adding ? "Adding…" : "Add to queue"}</Button>
        {added && <span role="status" className="text-sm text-muted-foreground">{added}</span>}
      </div>
      {problem && <p role="alert" className="text-sm text-loss">{problem}</p>}
    </Section>
  );
}

// ------------------------------------------------------------------------------------------ queue

/** The server's import jobs, newest first; polled while one is open. */
function ImportQueue() {
  const queryClient = useQueryClient();
  const jobs = useQuery({
    queryKey: ["admin", "research", "jobs"],
    queryFn: api.researchJobs,
    retry: false,
    refetchInterval: (query) => (anyOpen(query.state.data?.jobs) ? POLL_MS : false),
  });
  const [shown, setShown] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // A job just finished: the gaps it filled should show without a manual check.
  const openNow = anyOpen(jobs.data?.jobs);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !openNow) void queryClient.invalidateQueries({ queryKey: ["admin", "research", "gaps"] });
    wasOpen.current = openNow;
  }, [openNow, queryClient]);

  const cancel = async (id: number) => {
    setProblem(null);
    try {
      await api.cancelResearchJob(id);
    } catch (error) {
      setProblem(reason(error));
    }
    void queryClient.invalidateQueries({ queryKey: ["admin", "research", "jobs"] });
  };

  return (
    <Section title="Import queue"
      description="Imports run on the server one job at a time, oldest first, and carry on through a restart. Cancelling stops a job before its next filing.">
      {jobs.isLoading && <Skeleton className="h-16 w-full" />}
      {jobs.error && <p role="alert" className="text-sm text-loss">{reason(jobs.error)}</p>}
      {jobs.data && jobs.data.jobs.length === 0 && <p className="text-sm text-muted-foreground">Nothing queued yet.</p>}
      {problem && <p role="alert" className="text-sm text-loss">{problem}</p>}
      {jobs.data && jobs.data.jobs.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {jobs.data.jobs.map((job) => (
            <li key={job.id} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-medium">Job {job.id}</span>
                <span className="text-xs text-muted-foreground">{whenLabel(job.createdAt)}</span>
                <span className={`text-sm ${job.state === "failed" ? "text-loss" : ""}`}>{jobLine(job)}</span>
                <span className="ml-auto flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShown(shown === job.id ? null : job.id)}
                    aria-expanded={shown === job.id}>
                    {shown === job.id ? "Hide" : "Details"}
                  </Button>
                  {jobOpen(job) && (
                    <Button variant="outline" size="sm" onClick={() => { void cancel(job.id); }}>Cancel</Button>
                  )}
                </span>
              </div>
              {jobOpen(job) && (
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar"
                  aria-valuenow={jobPercent(job)} aria-valuemin={0} aria-valuemax={100} aria-label={`Job ${job.id}`}>
                  <div className="h-full bg-primary transition-[width]" style={{ width: `${jobPercent(job)}%` }} />
                </div>
              )}
              {shown === job.id && <JobDetails id={job.id} live={jobOpen(job)} />}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function JobDetails({ id, live }: { id: number; live: boolean }) {
  const detail = useQuery({
    queryKey: ["admin", "research", "jobs", id],
    queryFn: () => api.researchJob(id),
    retry: false,
    refetchInterval: live ? POLL_MS : false,
  });
  if (detail.isLoading) return <Skeleton className="h-16 w-full" />;
  if (detail.error) return <p role="alert" className="text-sm text-loss">{reason(detail.error)}</p>;
  if (!detail.data) return null;
  const { companies, failures } = detail.data;
  return (
    <div className="space-y-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Company</TableHead>
            <TableHead>Filings</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {companies.map((company) => (
            <TableRow key={company.symbol}>
              <TableCell>
                <Link className="font-medium hover:underline" to={`/app/stocks/${encodeURIComponent(company.symbol)}`}>
                  {company.symbol}
                </Link>
              </TableCell>
              <TableCell className={`text-sm tabular-nums ${company.failed > 0 ? "text-loss" : ""}`}>{companyLine(company)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {failures.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium">Failed</p>
          <ul className="space-y-1 text-sm">
            {failures.map((failure) => (
              <li key={`${failure.symbol} ${failure.address}`}>
                <span className="font-medium">{failure.symbol}</span>{" "}
                <a className="text-muted-foreground hover:underline" href={failure.address} target="_blank" rel="noreferrer">
                  {failure.address.split("/").pop()}
                </a>
                {failure.detail && <span className="text-loss">: {failure.detail}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------------------- prices

interface PriceLoadPart {
  from: string;
  to: string;
  report?: PriceLoadReport;
  error?: string;
}

function LoadPrices() {
  const status = useQuery({ queryKey: ["admin", "prices", "status"], queryFn: api.priceStatus, retry: false });
  const line = status.data ? dailyStatusLine(status.data) : null;
  const today = todayInIndia();
  const initial = defaultPriceRange(today);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [pieces, setPieces] = useState<PriceLoadPart[]>([]);
  const [running, setRunning] = useState(false);

  const days = daysBetween(from, to);
  const invalid = !from || !to || days === 0 ? "Choose a start date on or before the end date."
    : to > today ? "The end date is in the future." : null;

  const run = async () => {
    const plan: PriceLoadPart[] = splitRange(from, to).map(([start, end]) => ({ from: start, to: end }));
    setPieces(plan);
    setRunning(true);
    for (let i = 0; i < plan.length; i++) {
      try {
        const report = await api.loadPrices(plan[i].from, plan[i].to);
        plan[i] = { ...plan[i], report };
      } catch (error) {
        plan[i] = { ...plan[i], error: reason(error) };
      }
      setPieces([...plan]);
      if (plan[i].error) break;
    }
    setRunning(false);
    void status.refetch();
  };

  return (
    <Section title="Load prices"
      description="NSE's daily price file for each date in the range. Days already loaded are skipped; dates with no file (Saturdays, holidays) are reported and left.">
      {line && <p role="status" className={line.warn ? "text-sm text-loss" : "text-sm text-muted-foreground"}>{line.text}</p>}
      <div className="grid gap-4 sm:grid-cols-[12rem_12rem]">
        <Field label="From" htmlFor="prices-from">
          <Input id="prices-from" type="date" value={from} max={today} onChange={(event) => setFrom(event.target.value)} />
        </Field>
        <Field label="To" htmlFor="prices-to">
          <Input id="prices-to" type="date" value={to} max={today} onChange={(event) => setTo(event.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => { void run(); }} disabled={running || invalid !== null}>{running ? "Loading…" : "Load prices"}</Button>
        {!invalid && !running && (
          <span className="text-sm text-muted-foreground">
            {days} day{days === 1 ? "" : "s"}{days > 62 ? `, in ${splitRange(from, to).length} parts` : ""}; about 2 seconds per date not loaded before.
          </span>
        )}
      </div>
      {invalid && <p className="text-sm text-loss">{invalid}</p>}
      {pieces.length > 0 && (
        <ol className="space-y-1 text-sm tabular-nums">
          {pieces.map((piece) => (
            <li key={piece.from} className="flex flex-wrap gap-x-3">
              <span className="text-muted-foreground">{piece.from} to {piece.to}</span>
              {piece.report ? <Counts counts={countOutcomes(piece.report.days)} />
                : piece.error ? <span role="alert" className="text-loss">{piece.error}</span>
                : <span className="text-muted-foreground">{running ? "waiting…" : "not run"}</span>}
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------------------------ one filing

function UploadFiling() {
  const [symbol, setSymbol] = useState("");
  const [source, setSource] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<FilingImportResult | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const company = normaliseSymbol(symbol);
  const sourceOk = /^https:\/\/nsearchives\.nseindia\.com\/\S+\.(xml|html?)$/i.test(source.trim());

  const run = async () => {
    if (!company || !file) return;
    setRunning(true);
    setProblem(null);
    setResult(null);
    try {
      setResult(await api.uploadFiling(company, source.trim(), file));
    } catch (error) {
      setProblem(reason(error));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Section title="Upload one filing"
      description="Only needed if the server cannot download from NSE: a filing saved on this computer, with the NSE address it came from.">
      <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <Field label="NSE symbol" htmlFor="upload-symbol">
          <Input id="upload-symbol" value={symbol} placeholder="ITC" autoComplete="off" onChange={(event) => setSymbol(event.target.value)} />
        </Field>
        <Field label="Its NSE address" htmlFor="upload-source">
          <Input id="upload-source" value={source} placeholder="https://nsearchives.nseindia.com/corporate/…" autoComplete="off"
            onChange={(event) => setSource(event.target.value)} aria-invalid={source !== "" && !sourceOk} />
        </Field>
      </div>
      <Field label="The filing (.xml or .html, at most 2 MB)" htmlFor="upload-file">
        <Input id="upload-file" type="file" accept=".xml,.html,.htm"
          onChange={(event) => { setFile(event.target.files?.[0] ?? null); setResult(null); setProblem(null); }} />
      </Field>
      {source !== "" && !sourceOk && <p className="text-sm text-loss">The address must be an https://nsearchives.nseindia.com filing ending in .xml or .html.</p>}
      <Button onClick={() => { void run(); }}
        disabled={running || !company || !sourceOk || !file || file.size > 2 * 1024 * 1024}>
        {running ? "Uploading…" : "Upload"}
      </Button>
      {problem && <p role="alert" className="text-sm text-loss">{problem}</p>}
      {result && (
        <p className="text-sm">
          {result.outcome.toLowerCase().replace(/_/g, " ")}
          {result.periodEnd ? `: quarter ended ${result.periodEnd}, ${result.basis?.toLowerCase()}` : ""}
          {result.detail ? `: ${result.detail}` : ""}
        </p>
      )}
    </Section>
  );
}
