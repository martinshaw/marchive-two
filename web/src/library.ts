import { everyLabel, matchesQuery, providerLabel, stamp } from "./format.js";
import { kindCounts } from "./kinds.js";
import type { CaptureRun, Item, Library, Run, ScheduleRow } from "./types.js";

export function sourceVisible(row: ScheduleRow, view: string, filter: string, query: string): boolean {
  if (view !== "sources") return false;
  if (filter !== "all" && row.kind !== filter) return false;
  return matchesQuery(query, row.text);
}

export function runVisible(run: CaptureRun, view: string, filter: string, query: string): boolean {
  if (view !== "captures") return false;
  if (filter && filter !== "all") {
    if (filter === "active") {
      if (run.status !== "queued" && run.status !== "running") return false;
    } else if (run.status !== filter) return false;
  }
  return matchesQuery(query, run.text);
}

export function itemText(item: Item): string {
  const title = item.title || "Untitled";
  return [item.status, title, item.kind, item.url, item.error].filter(Boolean).join(" ");
}

export function scheduleRows(library: Library | null | undefined): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  (library?.sources || []).forEach((source) => {
    (source.schedules || []).forEach((schedule) => {
      const name = source.name || "Untitled";
      const text = [name, source.linkSelector, providerLabel(source.provider), source.url, everyLabel(schedule.intervalSeconds), stamp(schedule.nextRunAt), schedule.maxNew, schedule.downloadLocation, schedule.enabled ? "On" : "Off"].filter(Boolean).join(" ");
      rows.push({ source, schedule, kind: source.provider, name, text });
    });
  });
  return rows;
}

export function captureRuns(library: Library | null | undefined): CaptureRun[] {
  return (library?.runs || []).map((run: Run) => {
    const name = run.sourceName || `Source ${run.sourceId}`;
    const note = run.error || run.note || "";
    const text = [run.status, name, providerLabel(run.provider), stamp(run.createdAt), note, (run.items || []).length].join(" ");
    return { ...run, name, note, text };
  });
}

export function libraryCounts(schedules: ScheduleRow[], runs: CaptureRun[]): Record<string, number> {
  const next: Record<string, number> = { sources: 0, captures: 0, ...kindCounts(), active: 0, failed: 0, succeeded: 0 };
  schedules.forEach((row) => {
    next.sources += 1;
    if (next[row.kind] !== undefined) next[row.kind] += 1;
  });
  runs.forEach((run) => {
    next.captures += 1;
    if (run.status === "queued" || run.status === "running") next.active += 1;
    else if (next[run.status] !== undefined) next[run.status] += 1;
  });
  return next;
}
