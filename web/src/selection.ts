import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { ID, Marks, OrderRef, Picked, ReaderItem, SelectKind } from "./types.js";

const REVEAL: Record<string, string> = {
  sources: ".content > .pane.is-on .table-scroll",
  runs: ".runs-scroll",
  items: ".items-scroll",
  reader: ".reader-scroll",
};

export function sameIds(a: ID[], b: ID[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

export function rangeIds(ordered: ID[], from: ID, to: ID): ID[] | null {
  const start = ordered.indexOf(from);
  const end = ordered.indexOf(to);
  if (start < 0 || end < 0) return null;
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  return ordered.slice(lo, hi + 1);
}

export function chooseRows(
  current: ID[],
  ordered: ID[],
  id: ID,
  event: { metaKey?: boolean; shiftKey?: boolean } | null | undefined,
  anchor: ID | null,
): ID[] {
  const toggle = !!event?.metaKey;
  if (event?.shiftKey) {
    const range = rangeIds(ordered, anchor == null ? id : anchor, id);
    if (range) return toggle ? [...new Set([...current, ...range])] : range;
  }
  if (toggle) return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  return [id];
}

export function reveal(kind: string, id: ID): void {
  const root = REVEAL[kind];
  if (!root) return;
  requestAnimationFrame(() => {
    const node = document.querySelector(`${root} [data-key="${CSS.escape(String(id))}"]`);
    node?.scrollIntoView({ block: "nearest" });
  });
}

export interface SelectionApi {
  view: string;
  marks: MutableRefObject<Marks>;
  scope: MutableRefObject<string>;
  orderRef: MutableRefObject<OrderRef>;
  picked: MutableRefObject<Picked>;
  shownReader: ReaderItem[];
  readerItems: ReaderItem[];
  setScheduleIds: Dispatch<SetStateAction<ID[]>>;
  setRunIds: Dispatch<SetStateAction<ID[]>>;
  setItemIds: Dispatch<SetStateAction<ID[]>>;
  setReaderIds: Dispatch<SetStateAction<ID[]>>;
}

export function createSelection({
  view, marks, scope, orderRef, picked, shownReader, readerItems,
  setScheduleIds, setRunIds, setItemIds, setReaderIds,
}: SelectionApi) {
  function applyIds(kind: string, ids: ID[] | null) {
    if (kind === "runs") {
      const current = picked.current.runs;
      const same = !!ids && ids.length === 1 && current.length === 1 && ids[0] === current[0];
      picked.current.runs = ids as ID[];
      if (!same) {
        picked.current.items = [];
        setItemIds([]);
        marks.current.items = { anchor: null, lead: null };
      }
      setRunIds(ids as ID[]);
      return;
    }
    if (kind === "sources" || kind === "items" || kind === "reader") picked.current[kind] = ids as ID[];
    if (kind === "sources") setScheduleIds(ids as ID[]);
    else if (kind === "items") setItemIds(ids as ID[]);
    else if (kind === "reader") {
      setReaderIds(ids as ID[]);
      if (ids && ids.length === 1) {
        const row = readerItems.find((item) => item.id === ids[0]);
        if (row) {
          marks.current.runs = { anchor: row.runId, lead: row.runId };
          marks.current.items = { anchor: ids[0], lead: ids[0] };
          picked.current.runs = [row.runId];
          picked.current.items = [ids[0]];
          setRunIds([row.runId]);
          setItemIds([ids[0]]);
        }
      }
    }
  }

  function tableScope(): SelectKind {
    if (view === "sources") return "sources";
    if (view === "reader") return "reader";
    if (view === "captures") return scope.current === "items" && (orderRef.current.items || []).length ? "items" : "runs";
    return "";
  }

  function orderedIds(kind: string): ID[] {
    if (kind === "reader") return shownReader.map((item) => item.id);
    if (kind === "sources" || kind === "runs" || kind === "items") return orderRef.current[kind] || [];
    return [];
  }

  function take(kind: string, ordered: ID[], id: ID, event: { metaKey?: boolean; shiftKey?: boolean } | null) {
    const mark = marks.current[kind as keyof Marks];
    const ids = chooseRows(picked.current[kind as keyof Picked], ordered, id, event, mark.anchor);
    if (event?.shiftKey && mark.anchor != null && ordered.includes(mark.anchor)) mark.lead = id;
    else {
      mark.anchor = id;
      mark.lead = id;
    }
    scope.current = kind;
    applyIds(kind, ids);
    reveal(kind, id);
  }

  function move(delta: number, extend: boolean) {
    const kind = tableScope();
    const ordered = orderedIds(kind);
    if (!kind || !ordered.length) return;
    const mark = marks.current[kind as keyof Marks];
    const current = picked.current[kind as keyof Picked];
    let leadIndex = ordered.indexOf(mark.lead as ID);
    if (leadIndex < 0 && current.length) leadIndex = ordered.indexOf(current[current.length - 1]);
    const nextIndex = leadIndex < 0 ? (delta < 0 ? ordered.length - 1 : 0) : Math.max(0, Math.min(ordered.length - 1, leadIndex + delta));
    const id = ordered[nextIndex];
    if (extend) {
      if (mark.anchor == null || !ordered.includes(mark.anchor)) mark.anchor = leadIndex >= 0 ? ordered[leadIndex] : id;
      mark.lead = id;
      applyIds(kind, rangeIds(ordered, mark.anchor, id));
    } else {
      mark.anchor = id;
      mark.lead = id;
      applyIds(kind, [id]);
    }
    scope.current = kind;
    reveal(kind, id);
  }

  function selectAll(kind?: string) {
    const which = kind || tableScope();
    const ordered = orderedIds(which);
    if (!which || !ordered.length) return;
    marks.current[which as keyof Marks] = { anchor: ordered[0], lead: ordered[ordered.length - 1] };
    scope.current = which;
    applyIds(which, ordered.slice());
    reveal(which, ordered[ordered.length - 1]);
  }

  function ensureRow(kind: string, id: ID | string | null) {
    if (id == null) return;
    const current = (kind === "sources" || kind === "runs" || kind === "items" || kind === "reader" ? picked.current[kind] : []) || [];
    if (!current.includes(id as ID)) {
      marks.current[kind as keyof Marks] = { anchor: id as ID, lead: id as ID };
      applyIds(kind, [id as ID]);
    }
    scope.current = kind;
  }

  return { applyIds, tableScope, orderedIds, take, move, selectAll, ensureRow };
}
