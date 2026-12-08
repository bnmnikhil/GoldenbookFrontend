/**
 * Wording for the gap report on the owner's Research data page: which quarters each company is
 * missing, and what to do about it. Pure, so the rules are tested without rendering.
 */
import type { BasisGaps, CompanyGaps, GapReport } from "@/types/api";
import { dateLabel, quarterLabel } from "./fundamentals.ts";

/** More quarters than this are shown as a span ("7 quarters, Mar 2025 to Sep 2026"), not listed. */
export const LIST_LIMIT = 4;

/** "Jun 2022, Mar 2026", or a span when the list is long. */
export function quarterList(dates: string[]): string {
  if (dates.length <= LIST_LIMIT) return dates.map(quarterLabel).join(", ");
  return `${dates.length} quarters, ${quarterLabel(dates[0])} to ${quarterLabel(dates[dates.length - 1])}`;
}

/** The line above the table: how many are complete, and what "complete" means today. */
export function gapSummary(report: GapReport): string {
  const total = report.complete + report.incomplete;
  if (total === 0) return "No companies loaded yet.";
  const due = `Every company should have ${quarterLabel(report.latestDue)} by ${dateLabel(report.asOf)}.`;
  if (report.incomplete === 0) return `All ${total} companies are complete. ${due}`;
  return `${report.incomplete} of ${total} companies have gaps. ${due}`;
}

function basisName(basis: BasisGaps["basis"]): string {
  return basis === "consolidated" ? "Consolidated" : "Standalone";
}

/**
 * One line per incomplete basis, plus a note when the history starts late. Overdue comes first:
 * it is the one that an import fixes today.
 */
export function gapLines(company: CompanyGaps): string[] {
  const lines: string[] = [];
  for (const basis of company.bases) {
    const parts: string[] = [];
    if (basis.overdue.length > 0) parts.push(`overdue ${quarterList(basis.overdue)}`);
    if (basis.missing.length > 0) parts.push(`missing ${quarterList(basis.missing)}`);
    if (parts.length > 0) lines.push(`${basisName(basis.basis)}: ${parts.join("; ")}`);
  }
  if (company.startsLate) lines.push(`History starts ${quarterLabel(company.first)}`);
  return lines;
}

/** Companies to show: only those needing attention unless `all`, which also lists complete ones. */
export function visibleCompanies(report: GapReport, all: boolean): CompanyGaps[] {
  return all ? report.companies : report.companies.filter((c) => !c.complete || c.startsLate);
}
