/**
 * The import queue's wording on the owner's research page. Pure, so it is tested without
 * rendering.
 */
import type { ResearchJob, ResearchJobCompany } from "@/types/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** How often the page asks for progress while a job is open. */
export const POLL_MS = 3000;

function filings(n: number): string {
  return `${n} filing${n === 1 ? "" : "s"}`;
}

/** Queued or running: the server is still working on it, or about to. */
export function jobOpen(job: ResearchJob): boolean {
  return job.state === "queued" || job.state === "running";
}

export function anyOpen(jobs: ResearchJob[] | undefined): boolean {
  return (jobs ?? []).some(jobOpen);
}

/** Filings finished so far, whatever their outcome. */
export function jobProgress(job: ResearchJob): number {
  return job.succeeded + job.failed;
}

/** 0 to 100, for the progress bar. */
export function jobPercent(job: ResearchJob): number {
  if (job.total === 0) return job.state === "done" ? 100 : 0;
  return Math.min(100, Math.round((jobProgress(job) * 100) / job.total));
}

/** "8 Dec, 15:30" in India's time. */
export function whenLabel(instant: string): string {
  const at = new Date(Date.parse(instant) + 330 * 60_000);
  const hh = String(at.getUTCHours()).padStart(2, "0");
  const mm = String(at.getUTCMinutes()).padStart(2, "0");
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}, ${hh}:${mm}`;
}

/** One line on where a job stands: "Importing: 34 of 120 filings, 2 failed". */
export function jobLine(job: ResearchJob): string {
  const done = jobProgress(job);
  const failed = job.failed > 0 ? `, ${job.failed} failed` : "";
  switch (job.state) {
    case "queued":
      return `Waiting to start: ${filings(job.total)}`;
    case "running":
      return `Importing: ${done} of ${filings(job.total)}${failed}`;
    case "paused":
      return `Paused at ${done} of ${filings(job.total)}${failed}`;
    case "done":
      return `Done: ${filings(job.total)}${failed}`;
    case "cancelled":
      return `Cancelled after ${done} of ${filings(job.total)}${failed}`;
    case "failed":
      return `Stopped after ${done} of ${filings(job.total)}${failed}${job.error ? `: ${job.error}` : ""}`;
  }
}

/** The companies in a job, as a short list: "ITC, TCS and 3 more". */
export function companyList(companies: ResearchJobCompany[], shown = 3): string {
  const symbols = companies.map((company) => company.symbol);
  if (symbols.length <= shown) return symbols.join(", ");
  return `${symbols.slice(0, shown).join(", ")} and ${symbols.length - shown} more`;
}

/** One company's share of a job: "62 of 64 imported, 2 failed" or "Waiting: 64 filings". */
export function companyLine(company: ResearchJobCompany): string {
  const finished = company.done + company.failed;
  if (finished === 0 && company.pending > 0) return `Waiting: ${filings(company.total)}`;
  const failed = company.failed > 0 ? `, ${company.failed} failed` : "";
  const skipped = company.total - finished - company.pending;
  return `${finished} of ${company.total} imported${failed}${skipped > 0 ? `, ${skipped} skipped` : ""}`;
}
