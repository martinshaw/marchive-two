import type { Library } from "./types.js";

async function read(response: Response): Promise<unknown> {
  const type = response.headers.get("Content-Type") || "";
  const data = type.includes("json") ? await response.json().catch(() => ({})) : {};
  if (!response.ok) throw new Error((data as { error?: string }).error || "Could not save that change.");
  return data;
}

export function getState(): Promise<Library> {
  return fetch("/api/state", { cache: "no-store", headers: { Accept: "application/json" } }).then(read) as Promise<Library>;
}

export function send(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  return fetch(path, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(read) as Promise<Record<string, unknown>>;
}
