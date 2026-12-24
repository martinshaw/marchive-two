import type { Kind, KindPage } from "./types.js";

const X_PAGES: KindPage[] = [
  { id: "trending", label: "Global Trending", url: "https://x.com/explore/tabs/trending" },
  { id: "explore", label: "Explore", url: "https://x.com/explore" },
  { id: "news", label: "News", url: "https://x.com/explore/tabs/news" },
  { id: "sports", label: "Sports", url: "https://x.com/explore/tabs/sports" },
  { id: "entertainment", label: "Entertainment", url: "https://x.com/explore/tabs/entertainment" },
  { id: "us", label: "United States", url: "https://x.com/explore/tabs/trending" },
  { id: "uk", label: "United Kingdom", url: "https://x.com/explore/tabs/trending" },
  { id: "ca", label: "Canada", url: "https://x.com/explore/tabs/trending" },
  { id: "au", label: "Australia", url: "https://x.com/explore/tabs/trending" },
  { id: "ie", label: "Ireland", url: "https://x.com/explore/tabs/trending" },
  { id: "in", label: "India", url: "https://x.com/explore/tabs/trending" },
  { id: "de", label: "Germany", url: "https://x.com/explore/tabs/trending" },
  { id: "fr", label: "France", url: "https://x.com/explore/tabs/trending" },
  { id: "jp", label: "Japan", url: "https://x.com/explore/tabs/trending" },
  { id: "br", label: "Brazil", url: "https://x.com/explore/tabs/trending" },
  { id: "custom", label: "Custom address", url: "" },
];

const HN_PAGES: KindPage[] = [
  { id: "newest", label: "Newest", url: "https://news.ycombinator.com/newest" },
  { id: "front", label: "Front page", url: "https://news.ycombinator.com/news" },
  { id: "best", label: "Best", url: "https://news.ycombinator.com/best" },
  { id: "ask", label: "Ask", url: "https://news.ycombinator.com/ask" },
  { id: "show", label: "Show", url: "https://news.ycombinator.com/show" },
  { id: "jobs", label: "Jobs", url: "https://news.ycombinator.com/jobs" },
  { id: "custom", label: "Custom address", url: "" },
];

export const KINDS: Kind[] = [
  {
    id: "webpage",
    title: "Webpage",
    label: "Webpage",
    nav: "Webpages",
    icon: "#i-globe",
    tone: "tone-web",
    text: "A page Chrome can open, saved as HTML, text, and a screenshot.",
    placeholder: "https://example.com",
    addressHint: "Checked against the kind you chose.",
    parts: [
      { key: "html", label: "Page HTML" },
      { key: "text", label: "Readable text" },
      { key: "screenshot", label: "Screenshot" },
      { key: "mhtml", label: "Page archive" },
      { key: "metadata", label: "Metadata" },
      { key: "words", label: "Word index" },
    ],
  },
  {
    id: "article_index",
    title: "Articles",
    label: "Article index",
    nav: "Articles",
    icon: "#i-news",
    tone: "tone-news",
    text: "A page of links. Each new article is saved on its own.",
    placeholder: "https://example.com",
    addressHint: "Checked against the kind you chose.",
    selector: true,
    parts: [
      { key: "html", label: "Article HTML" },
      { key: "text", label: "Readable text" },
      { key: "screenshot", label: "Screenshot" },
      { key: "mhtml", label: "Page archive" },
      { key: "metadata", label: "Metadata" },
      { key: "words", label: "Word index" },
    ],
  },
  {
    id: "podcast",
    title: "Podcast",
    label: "Podcast",
    nav: "Podcasts",
    icon: "#i-podcast",
    tone: "tone-podcast",
    text: "An RSS or Atom feed. New episodes are saved with their audio.",
    placeholder: "https://example.com",
    addressHint: "Checked against the kind you chose.",
    parts: [
      { key: "audio", label: "Episode audio" },
      { key: "metadata", label: "Episode details" },
    ],
  },
  {
    id: "text_extract",
    title: "Text",
    label: "Text extract",
    nav: "Text",
    icon: "#i-text",
    tone: "tone-text",
    text: "The readable text and details from a page, without a full snapshot.",
    placeholder: "https://example.com",
    addressHint: "Checked against the kind you chose.",
    parts: [
      { key: "text", label: "Readable text" },
      { key: "metadata", label: "Metadata" },
    ],
  },
  {
    id: "x_trending",
    title: "X / Twitter Trending",
    label: "X trending",
    nav: "X trending",
    icon: "#i-trend",
    tone: "tone-x",
    text: "Trending posts on X. Each new post is saved with its text, author, hashtags, words, and any images, audio, or video. Sign in with Chrome first.",
    pages: X_PAGES,
    pageHint: "News, Sports, and Entertainment list topics. Marchive opens a few of those pages and saves the posts. A country opens the trending page and uses the place saved in the Marchive Chrome profile.",
    placeholder: "https://example.com",
    addressHint: "Checked against the kind you chose.",
    parts: [
      { key: "text", label: "Tweet text" },
      { key: "media", label: "Images, audio, and video" },
      { key: "words", label: "Word list" },
      { key: "metadata", label: "Author, hashtags, and address" },
    ],
  },
  {
    id: "hn_entry",
    title: "Hacker News entry",
    label: "Hacker News entry",
    nav: "Hacker News",
    icon: "#i-hn",
    tone: "tone-hn",
    text: "New stories from Hacker News. Each one keeps its comments, details, word index, and a screenshot when the story links to a site.",
    pages: HN_PAGES,
    pageHint: "Each check saves new stories from this list. A story with a link also gets a screenshot of that site. Ask and Show posts keep their text and comments.",
    placeholder: "https://example.com",
    addressHint: "Checked against the kind you chose.",
    parts: [
      { key: "text", label: "Story text" },
      { key: "comments", label: "Comments" },
      { key: "screenshot", label: "Linked site screenshot" },
      { key: "words", label: "Word index" },
      { key: "metadata", label: "Title, author, score, and address" },
    ],
  },
  {
    id: "google_search",
    title: "Google search",
    label: "Google search",
    nav: "Google",
    icon: "#i-google",
    tone: "tone-google",
    text: "Organic results from a Google search. Each new result keeps its title, address, snippet, details, word index, and screenshots of the results page and the linked page.",
    search: true,
    searchHint: "Each check saves new results. A result keeps its title, address, snippet, details, and word index, plus a screenshot of the results page and of the linked page.",
    searchAddress(query) {
      return `https://www.google.com/search?q=${encodeURIComponent(query)}&hl=en`;
    },
    parts: [
      { key: "text", label: "Result text" },
      { key: "screenshot", label: "Results page and linked page" },
      { key: "words", label: "Word index" },
      { key: "metadata", label: "Title, snippet, and address" },
    ],
  },
  {
    id: "ddg_search",
    title: "DuckDuckGo",
    label: "DuckDuckGo",
    nav: "DuckDuckGo",
    icon: "#i-ddg",
    tone: "tone-ddg",
    text: "Organic results from a DuckDuckGo search, saved the same way as Google results.",
    search: true,
    searchHint: "Each check saves new results. A result keeps its title, address, snippet, details, and word index, plus a screenshot of the results page and of the linked page.",
    searchAddress(query) {
      return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
    },
    parts: [
      { key: "text", label: "Result text" },
      { key: "screenshot", label: "Results page and linked page" },
      { key: "words", label: "Word index" },
      { key: "metadata", label: "Title, snippet, and address" },
    ],
  },
  {
    id: "youtube_video",
    title: "YouTube video",
    label: "YouTube video",
    nav: "YouTube",
    icon: "#i-youtube",
    tone: "tone-youtube",
    text: "One YouTube video. Saves the description, subtitles, a video file, an audio file, and comments. Chrome takes the watch-page picture and signed-in cookies.",
    needsTool: true,
    options: "youtube",
    placeholder: "https://www.youtube.com/watch?v=",
    addressHint: "A watch, shorts, or youtu.be address. yt-dlp saves the files. Chrome saves the watch page and any cookies from the Marchive profile.",
    parts: [
      { key: "metadata", label: "Details and description" },
      { key: "subtitles", label: "Subtitles" },
      { key: "video", label: "Video" },
      { key: "audio", label: "Audio" },
      { key: "comments", label: "Comments" },
      { key: "screenshot", label: "Watch page" },
    ],
  },
  {
    id: "disk_prices",
    title: "Disk prices",
    label: "Disk prices",
    nav: "Disk prices",
    icon: "#i-disk",
    tone: "tone-disk",
    text: "Grouped average prices from Diskprices. Each check records the current average, mean, median, and range of price per terabyte for used and new rotational, solid state, removable, optical, and tape listings.",
    defaultURL: "https://diskprices.uk/",
    defaultName: "Disk prices",
    placeholder: "https://diskprices.uk/",
    addressHint: "A Diskprices address. Marchive reads the listings with a plain request and records the grouped averages.",
    parts: [
      { key: "text", label: "Grouped prices" },
      { key: "words", label: "Word index" },
      { key: "metadata", label: "Group averages, means, and ranges" },
    ],
  },
];

export function kindById(id: string | undefined | null): Kind | null {
  return KINDS.find((kind) => kind.id === id) || null;
}

export function kindLabel(id: string | undefined | null): string {
  return kindById(id)?.label || id || "";
}

export function captureParts(kind: string | undefined | null) {
  return kindById(kind)?.parts || [];
}

export function kindPages(id: string | undefined | null): KindPage[] | null {
  return kindById(id)?.pages || null;
}

export function isSearchKind(id: string | undefined | null): boolean {
  return !!kindById(id)?.search;
}

export function searchAddress(id: string, query: string): string {
  const value = query.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  const kind = kindById(id);
  return kind?.searchAddress ? kind.searchAddress(value) : "";
}

export function isPresetURL(url: string): boolean {
  const value = url.trim();
  if (!value) return false;
  return KINDS.some((kind) => kind.defaultURL === value || (kind.pages || []).some((page) => page.url === value));
}

export function kindCounts(): Record<string, number> {
  const next: Record<string, number> = {};
  KINDS.forEach((kind) => { next[kind.id] = 0; });
  return next;
}
