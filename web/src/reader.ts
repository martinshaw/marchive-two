import { itemKindLabel, matchesQuery, stamp } from "./format.js";
import type { CaptureRun, ReaderGroup, ReaderItem } from "./types.js";

export function readerCatalog(runs: CaptureRun[] | undefined): ReaderItem[] {
  const items: ReaderItem[] = [];
  (runs || []).forEach((run) => {
    (run.items || []).forEach((item) => {
      const at = Date.parse(item.createdAt || run.createdAt);
      items.push({
        id: item.id,
        runId: run.id,
        title: item.title || "Untitled",
        source: run.name || "Untitled",
        kind: item.kind || "",
        when: stamp(item.createdAt || run.createdAt),
        at: Number.isNaN(at) ? 0 : at,
        read: !!item.read,
      });
    });
  });
  return items;
}

export function readerChoices(items: ReaderItem[]): { sources: string[]; kinds: string[] } {
  const sources: string[] = [];
  const kinds: string[] = [];
  const seenSource = new Set<string>();
  const seenKind = new Set<string>();
  items.forEach((item) => {
    if (item.source && !seenSource.has(item.source)) {
      seenSource.add(item.source);
      sources.push(item.source);
    }
    if (item.kind && !seenKind.has(item.kind)) {
      seenKind.add(item.kind);
      kinds.push(item.kind);
    }
  });
  sources.sort((a, b) => a.localeCompare(b));
  kinds.sort((a, b) => itemKindLabel(a).localeCompare(itemKindLabel(b)));
  return { sources, kinds };
}

export interface ReaderOpts {
  query?: string;
  source?: string;
  kind?: string;
  read?: string;
  sort?: string;
  group?: string;
  pending?: Record<number, boolean>;
}

export function readerView(items: ReaderItem[], opts: ReaderOpts): { groups: ReaderGroup[]; ordered: ReaderItem[] } {
  const pending = opts.pending || {};
  const rows = items.map((item) => (Object.prototype.hasOwnProperty.call(pending, item.id) ? { ...item, read: !!pending[item.id] } : item));
  const filtered = rows.filter((item) => {
    if (opts.source && item.source !== opts.source) return false;
    if (opts.kind && item.kind !== opts.kind) return false;
    if (opts.read === "unread" && item.read) return false;
    if (opts.read === "read" && !item.read) return false;
    return matchesQuery(opts.query, `${item.title} ${item.source} ${itemKindLabel(item.kind)}`);
  });
  const sort = opts.sort || "newest";
  filtered.sort((a, b) => {
    if (sort === "oldest") return a.at - b.at || a.id - b.id;
    if (sort === "title") return a.title.localeCompare(b.title) || b.at - a.at || a.id - b.id;
    return b.at - a.at || b.id - a.id;
  });
  const groups = groupRows(filtered, opts.group, sort);
  return { groups, ordered: groups.flatMap((group) => group.items) };
}

function groupRows(rows: ReaderItem[], group: string | undefined, sort: string): ReaderGroup[] {
  if (group !== "source") return [{ key: "all", label: "", items: rows }];
  const buckets = new Map<string, ReaderItem[]>();
  const seen: string[] = [];
  rows.forEach((item) => {
    const key = item.source || "Untitled";
    if (!buckets.has(key)) {
      buckets.set(key, []);
      seen.push(key);
    }
    buckets.get(key)!.push(item);
  });
  const keys = sort === "title" ? [...seen].sort((a, b) => a.localeCompare(b)) : seen;
  return keys.map((key) => ({ key, label: key, items: buckets.get(key)! }));
}

export function readerFiltered(opts: ReaderOpts): boolean {
  return !!(opts.source || opts.kind || (opts.read && opts.read !== "all") || (opts.query || "").trim());
}
