import { captureParts as kindCaptureParts, kindLabel } from "./kinds.js";
import type { CaptureOptions, CaptureStored, Item, ItemFile, Meter } from "./types.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function stamp(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()} ${hours}:${minutes}`;
}

export function unix(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return String(Math.floor(date.getTime() / 1000));
}

export function shortWhen(iso: string | null | undefined): string {
  const date = new Date(iso || "");
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function everyParts(seconds: number): { count: number; unit: string } {
  if (seconds === 0) return { count: 1, unit: "once" };
  if (seconds % 3600 === 0 && seconds >= 3600) return { count: seconds / 3600, unit: "hours" };
  if (seconds % 60 === 0 && seconds >= 60) return { count: seconds / 60, unit: "minutes" };
  if (!seconds) return { count: 1, unit: "seconds" };
  return { count: seconds, unit: "seconds" };
}

export function everyLabel(seconds: number): string {
  const { count, unit } = everyParts(seconds);
  if (unit === "once") return "Once";
  const name = count === 1 && unit.length > 1 ? unit.slice(0, -1) : unit;
  return `${count} ${name}`;
}

export function intervalSeconds(count: string | number, unit: string): number {
  if (unit === "once") return 0;
  const n = Number(count);
  const mult = unit === "hours" ? 3600 : unit === "minutes" ? 60 : 1;
  return n * mult;
}

export function providerLabel(kind: string): string {
  return kindLabel(kind);
}

export function itemKindLabel(kind: string | undefined | null): string {
  if (kind === "snapshot") return "Webpage";
  if (kind === "article") return "Article";
  if (kind === "episode") return "Episode";
  if (kind === "text") return "Text";
  if (kind === "tweet") return "Tweet";
  if (kind === "entry") return "Hacker News";
  if (kind === "result") return "Result";
  if (kind === "prices") return "Disk prices";
  return kind || "";
}

export function fileLabel(file: ItemFile): string {
  const base = file.name || "";
  if (/^audio\./i.test(base)) return "Audio";
  if (/^video\./i.test(base)) return "Video";
  if (/^subtitles\./i.test(base)) return "Subtitles";
  const names: Record<string, string> = {
    "text.txt": "Text",
    "article.html": "Article",
    "page.html": "Page",
    "results.jpg": "Results page",
    "screenshot.jpg": "Screenshot",
    "metadata.json": "Details",
    "words.json": "Word index",
    "comments.txt": "Comments",
    "comments.json": "Comments",
    "subtitles.vtt": "Subtitles",
    "subtitles.srt": "Subtitles",
    "site.txt": "Linked site",
    "snapshot.mhtml": "Archive",
  };
  if (names[file.name]) return names[file.name];
  if (file.kind === "audio") return "Audio";
  if (file.kind === "video") return "Video";
  if (file.kind === "image") return "Image";
  return file.name;
}

export function itemMeter(status: string): Meter {
  if (status === "queued") return { status, percent: 0, busy: false };
  if (status === "running") return { status, percent: 0, busy: true };
  return { status, percent: 100, busy: false };
}

export function runMeter(status: string, items: Item[] | undefined): Meter {
  if (status === "queued") return { status, percent: 0, busy: false };
  if (status === "running") {
    const list = items || [];
    const done = list.filter((item) => item.status !== "queued" && item.status !== "running").length;
    if (!list.length || done === 0) return { status, percent: 0, busy: true };
    return { status, percent: Math.floor((done * 100) / list.length), busy: false };
  }
  return { status, percent: 100, busy: false };
}

export function captureParts(kind: string) {
  return kindCaptureParts(kind);
}

export function parseCapture(raw: string | undefined | null): CaptureStored {
  if (!raw) return { all: true };
  try {
    const stored = JSON.parse(raw) as CaptureStored | null;
    if (!stored) return { all: true };
    if (stored.all) {
      return {
        all: true,
        videoQuality: stored.videoQuality,
        audioFormat: stored.audioFormat,
        commentLimit: stored.commentLimit,
      };
    }
    return stored;
  } catch {
    return { all: true };
  }
}

export function encodeCapture(all: boolean, keys: string[] | undefined, options?: CaptureOptions | null): string {
  const chosen: Record<string, boolean | string> = {};
  if (all) chosen.all = true;
  else (keys || []).forEach((key) => { chosen[key] = true; });
  const quality = options && options.videoQuality;
  const audio = options && options.audioFormat;
  const comments = options && options.commentLimit;
  if (quality && quality !== "high") chosen.videoQuality = quality;
  if (audio && audio !== "best") chosen.audioFormat = audio;
  if (comments && comments !== "all") chosen.commentLimit = String(comments);
  if (chosen.all && Object.keys(chosen).length === 1) return '{"all":true}';
  return JSON.stringify(chosen);
}

export function matchesQuery(query: string | undefined | null, text: string): boolean {
  const q = (query || "").trim().toLowerCase();
  if (!q) return true;
  return text.toLowerCase().includes(q);
}
