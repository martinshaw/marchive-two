import type { ReactNode } from "react";

export type ID = number;

export interface Source {
  id: ID;
  name: string;
  url: string;
  provider: string;
  linkSelector: string;
  capture: string;
  createdAt: string;
  updatedAt: string;
}

export interface Schedule {
  id: ID;
  sourceId: ID;
  intervalSeconds: number;
  downloadLocation: string;
  enabled: boolean;
  maxNew: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Item {
  id: ID;
  sourceId: ID;
  runId: ID;
  identityKey: string;
  kind: string;
  title: string;
  url: string;
  status: string;
  error: string;
  downloadLocation: string;
  contentHash: string;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  read: boolean;
}

export interface Run {
  id: ID;
  scheduleId: ID;
  status: string;
  error: string;
  note: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  sourceId: ID;
  sourceName: string;
  sourceUrl: string;
  provider: string;
  items: Item[];
}

export interface SourceState extends Source {
  schedules: Schedule[];
}

export interface Library {
  runnerEnabled: boolean;
  signingIn: boolean;
  browserBusy: boolean;
  chromePath: string;
  chromeError: string;
  podcastConcurrency: number;
  browserConcurrency: number;
  listenPort: number;
  itemTimeoutSeconds: number;
  captureTimeoutSeconds: number;
  itemTries: number;
  captureTries: number;
  activePort: number;
  openOnLogin: boolean;
  restartOnCrash: boolean;
  ytDlpPath: string;
  ytDlpVersion: string;
  defaultFolder: string;
  sources: SourceState[];
  runs: Run[];
  error?: string;
  version: string;
}

export interface ScheduleRow {
  source: SourceState;
  schedule: Schedule;
  kind: string;
  name: string;
  text: string;
}

export interface CaptureRun extends Run {
  name: string;
  note: string;
  text: string;
}

export interface ItemFile {
  name: string;
  kind: string;
  bytes: number;
}

export interface ItemMessage {
  id: ID;
  title: string;
  url?: string;
  kind: string;
  sourceName?: string;
  capturedAt?: string;
  files: ItemFile[];
}

export interface WordCount {
  word: string;
  count: number;
}

export interface WordCapture {
  runId: ID;
  at: string;
  sourceName: string;
  provider: string;
  wordCount: number;
  counts: Record<string, number>;
}

export interface WordCloud {
  title: string;
  runId?: ID;
  itemId?: ID;
  itemCount?: number;
  wordCount: number;
  uniqueCount: number;
  words: WordCount[];
  captures?: WordCapture[];
}

export interface ChromeSnapshot {
  installed?: boolean;
  path?: string;
  phase?: string;
  received?: number;
  total?: number;
  message?: string;
  error?: string;
  version?: string;
  latest?: string;
  outdated?: boolean;
}

export interface YtDlpSnapshot {
  installed?: boolean;
  path?: string;
  version?: string;
  phase?: string;
  received?: number;
  total?: number;
  message?: string;
  error?: string;
}

export interface SourceCheck {
  url: string;
  title?: string;
}

export interface CaptureStored {
  all?: boolean;
  html?: boolean;
  text?: boolean;
  screenshot?: boolean;
  mhtml?: boolean;
  metadata?: boolean;
  words?: boolean;
  audio?: boolean;
  media?: boolean;
  comments?: boolean;
  subtitles?: boolean;
  video?: boolean;
  videoQuality?: string;
  audioFormat?: string;
  commentLimit?: string;
  [key: string]: boolean | string | undefined;
}

export interface CaptureOptions {
  videoQuality?: string;
  audioFormat?: string;
  commentLimit?: string;
}

export interface Meter {
  status: string;
  percent: number;
  busy: boolean;
}

export interface KindPage {
  id: string;
  label: string;
  url: string;
}

export interface KindPart {
  key: string;
  label: string;
}

export interface Kind {
  id: string;
  title: string;
  label: string;
  nav: string;
  icon: string;
  tone: string;
  text: string;
  placeholder?: string;
  addressHint?: string;
  selector?: boolean;
  pages?: KindPage[];
  pageHint?: string;
  search?: boolean;
  searchHint?: string;
  searchAddress?: (query: string) => string;
  needsTool?: boolean;
  options?: string;
  defaultURL?: string;
  defaultName?: string;
  parts: KindPart[];
}

export type ViewName = "sources" | "captures" | "words" | "reader" | "settings" | string;
export type SelectKind = "sources" | "runs" | "items" | "reader" | "";
export type IntervalUnit = "seconds" | "minutes" | "hours" | "once" | string;

export interface Mark {
  anchor: ID | null;
  lead: ID | null;
}

export interface Marks {
  sources: Mark;
  runs: Mark;
  items: Mark;
  reader: Mark;
}

export interface Picked {
  sources: ID[];
  runs: ID[];
  items: ID[];
  reader: ID[];
}

export interface OrderRef {
  sources: ID[];
  runs: ID[];
  items: ID[];
}

export interface ReaderItem {
  id: ID;
  runId: ID;
  title: string;
  source: string;
  kind: string;
  when: string;
  at: number;
  read: boolean;
}

export interface ReaderGroup {
  key: string;
  label: string;
  items: ReaderItem[];
}

export interface GridCell {
  className?: string;
  sort?: string;
  sortText?: string;
  node: ReactNode;
}

export interface GridRow {
  key: ID;
  visible: boolean;
  selected: boolean;
  dragPath?: string;
  dragName?: string;
  cells: GridCell[];
  row?: ScheduleRow;
  run?: CaptureRun;
  item?: Item;
}

export interface GridColumn {
  label: string;
  className?: string;
}

export interface MenuItem {
  sep?: boolean;
  label?: string;
  key?: string;
  disabled?: boolean;
  action?: () => void;
}

export interface ContextMenuState {
  x: number;
  y: number;
  items: MenuItem[];
}

export interface EditForm {
  id: ID;
  sourceId: ID;
  title: string;
  every: string;
  unit: string;
  maxNew: string;
  folder: string;
  enabled: boolean;
  kind: string;
  selector: string;
  capture: string;
}

export interface AddForm {
  name: string;
  url: string;
  search: string;
  page: string;
  provider: string;
  selector: string;
  every: string;
  unit: string;
  maxNew: string;
  folder: string;
  capture: string;
  enabled: boolean;
}

export interface SourceInput {
  name: string;
  url: string;
  provider: string;
  linkSelector: string;
  capture: string;
  intervalSeconds: number;
  downloadLocation: string;
  maxNew: number;
  enabled: boolean;
}

export interface SettingsBody {
  podcastConcurrency: number;
  itemTimeoutSeconds: number;
  captureTimeoutSeconds: number;
  itemTries: number;
  captureTries: number;
  listenPort: number;
  openOnLogin: boolean;
  restartOnCrash: boolean;
}

export interface MessageState {
  data: ItemMessage | null;
  fileName: string;
  setFileName: (name: string) => void;
  note: string;
}

export interface CloudState {
  data: WordCloud | null;
  note: string;
}
