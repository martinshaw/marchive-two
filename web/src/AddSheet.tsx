import { useCallback, useEffect, useRef, useState } from "react";
import { send } from "./api.js";
import { intervalSeconds } from "./format.js";
import { isPresetURL, isSearchKind, kindById, kindPages, KINDS, searchAddress } from "./kinds.js";
import { CaptureFields } from "./Sheets.jsx";
import { Icon } from "./sprite.jsx";
import { YtDlpStep } from "./YtDlpAlert.jsx";
import type { AddForm, KindPage, SourceInput } from "./types.js";

function pageById(pages: KindPage[] | null | undefined, id: string) {
  return (pages || []).find((page) => page.id === id) || (pages || [])[0] || { id: "", label: "", url: "" };
}

function pageForURL(pages: KindPage[] | null | undefined, url: string) {
  const found = (pages || []).find((page) => page.id !== "custom" && page.url === url.trim());
  return found ? found.id : "custom";
}

function previousTitle(form: AddForm) {
  const pages = kindPages(form.provider);
  if (pages) return pageById(pages, form.page).label;
  return kindById(form.provider)?.defaultName || "";
}

function blank(folder: string): AddForm {
  return { name: "", url: "", search: "", page: "trending", provider: "", selector: "", every: "1", unit: "hours", maxNew: "20", folder: folder || "", capture: '{"all":true}', enabled: true };
}

function checkFailure(err: unknown) {
  const message = err && (err as { message?: string }).message ? (err as { message?: string }).message : "";
  if (message === "Failed to fetch" || message === "Load failed" || message === "NetworkError when attempting to fetch resource.") {
    return "Marchive didn't answer. Reload this window and try again.";
  }
  return message || "This address cannot be captured.";
}

export function AddSheet({ open, folder, ytDlpReady, onYtDlpInstalled, onClose, onSubmit }: {
  open: boolean;
  folder: string;
  ytDlpReady: boolean;
  onYtDlpInstalled?: () => void;
  onClose: () => void;
  onSubmit: (body: SourceInput) => unknown;
}) {
  const [form, setForm] = useState(blank(folder));
  const [step, setStep] = useState<string | number>("kind");
  const [query, setQuery] = useState("");
  const [toolReady, setToolReady] = useState(!!ytDlpReady);
  const [check, setCheck] = useState({ state: "idle", url: "", provider: "", message: "" });
  const flush = useRef(false);
  const [tick, setTick] = useState(0);
  const markTool = useCallback(() => {
    setToolReady(true);
    if (onYtDlpInstalled) onYtDlpInstalled();
  }, [onYtDlpInstalled]);
  useEffect(() => {
    if (!open) return;
    setForm(blank(folder));
    setStep("kind");
    setToolReady(!!ytDlpReady);
    setQuery("");
    setCheck({ state: "idle", url: "", provider: "", message: "" });
  }, [open, folder]);
  useEffect(() => {
    if (open && ytDlpReady) setToolReady(true);
  }, [open, ytDlpReady]);

  const url = form.url.trim();
  const checkedKey = useRef("");
  const picks = kindPages(form.provider);
  const searching = isSearchKind(form.provider);
  const pageLabel = picks && form.page !== "custom" ? pageById(picks, form.page).label : "";
  useEffect(() => {
    if (!open || step !== "details") return undefined;
    if (!url || !form.provider) {
      checkedKey.current = "";
      setCheck({ state: "idle", url: "", provider: form.provider, message: "" });
      return undefined;
    }
    const key = `${form.provider}\n${url}\n${pageLabel}`;
    const immediate = flush.current;
    flush.current = false;
    if (!immediate && checkedKey.current === key) return undefined;
    let cancelled = false;
    setCheck({ state: "checking", url, provider: form.provider, message: "Checking this address…" });
    const timer = window.setTimeout(() => {
      send("POST", "/api/sources/check", { url, provider: form.provider }).then((data) => {
        if (cancelled) return;
        checkedKey.current = key;
        const title = ((data.title as string) || "").trim();
        setCheck({
          state: "ok",
          url,
          provider: form.provider,
          message: pageLabel ? `Looks right · ${pageLabel}` : title ? `Looks right · ${title}` : "This address looks right.",
        });
      }, (err) => {
        if (cancelled) return;
        checkedKey.current = "";
        setCheck({ state: "bad", url, provider: form.provider, message: checkFailure(err) });
      });
    }, immediate ? 0 : 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, step, url, form.provider, pageLabel, tick]);

  if (!open) return null;
  function set(key: keyof AddForm, value: string | boolean) { setForm((current) => ({ ...current, [key]: value })); }
  function setSearch(value: string) {
    setForm((current) => {
      const trimmed = value.trim();
      const next = { ...current, search: value, url: searchAddress(current.provider, trimmed) };
      if (!current.name.trim() || current.name.trim() === current.search.trim()) {
        next.name = /^https?:\/\//i.test(trimmed) ? current.name : trimmed;
      }
      return next;
    });
  }
  function chooseKind(id: string) {
    setForm((current) => {
      const next = { ...current, provider: id, capture: '{"all":true}' };
      const chosenKind = kindById(id);
      const pages = kindPages(id);
      const previousLabel = previousTitle(current);
      const preset = isPresetURL(current.url);
      if (pages) {
        if (!current.url.trim() || preset) {
          const page = pages[0];
          next.url = page.url;
          next.page = page.id;
          if (!current.name.trim() || current.name.trim() === previousLabel) next.name = page.label;
        } else {
          next.page = pageForURL(pages, current.url);
        }
      } else if (chosenKind?.defaultURL) {
        if (!current.url.trim() || preset) {
          next.url = chosenKind.defaultURL;
          if (!current.name.trim() || current.name.trim() === previousLabel || current.name.trim() === chosenKind.defaultName) next.name = chosenKind.defaultName || current.name;
        }
      } else if (preset) {
        next.url = "";
        if (current.name.trim() === previousLabel) next.name = "";
      }
      if (isSearchKind(id)) {
        const typed = current.search.trim();
        if (typed && !/^https?:\/\//i.test(typed)) next.url = searchAddress(id, typed);
      }
      return next;
    });
  }
  function choosePage(id: string) {
    setForm((current) => {
      const pages = kindPages(current.provider) || [];
      const page = pageById(pages, id);
      const previous = pageById(pages, current.page);
      const next = { ...current, page: page.id };
      if (page.id === "custom") return next;
      next.url = page.url;
      if (!current.name.trim() || current.name.trim() === previous.label) next.name = page.label;
      return next;
    });
  }
  const needle = query.trim().toLowerCase();
  const kinds = KINDS.filter((kind) => !needle || `${kind.title} ${kind.text}`.toLowerCase().includes(needle));
  const chosen = KINDS.find((kind) => kind.id === form.provider);
  const seconds = intervalSeconds(form.every, form.unit);
  const once = form.unit === "once";
  const everyOk = once || (Number.isFinite(seconds) && seconds >= 30);
  const addressOk = check.state === "ok" && check.url === url && check.provider === form.provider;
  const chosenKind = kindById(form.provider);
  const needsTool = !!chosenKind?.needsTool && !toolReady;
  const canAdd = addressOk && everyOk && form.folder.trim() && Number(form.maxNew) >= 0 && !needsTool;

  return (
    <form
      className="sheet wizard"
      onSubmit={(event) => {
        event.preventDefault();
        if (step === "kind") {
          if (!form.provider) return;
          setStep(needsTool ? "tool" : "details");
          return;
        }
        if (step === "tool") {
          if (!needsTool) setStep("details");
          return;
        }
        if (!canAdd) return;
        onSubmit({
          name: form.name,
          url: form.url,
          provider: form.provider,
          linkSelector: chosenKind?.selector ? form.selector : "",
          capture: form.capture,
          intervalSeconds: seconds,
          downloadLocation: form.folder,
          maxNew: Number(form.maxNew),
          enabled: form.enabled,
        });
      }}
    >
      <header className="sheet-head">
        <h2>New Source</h2>
        <div className="wizard-steps">
          <button type="button" className={step === "kind" ? "is-on" : ""} onClick={() => setStep("kind")}>1 Kind</button>
          {needsTool || step === "tool" ? (
            <button type="button" className={step === "tool" ? "is-on" : ""} disabled={!form.provider} onClick={() => form.provider && setStep("tool")}>2 yt-dlp</button>
          ) : null}
          <button type="button" className={step === "details" ? "is-on" : ""} disabled={!form.provider || needsTool} onClick={() => form.provider && !needsTool && setStep("details")}>{needsTool || step === "tool" ? "3 Details" : "2 Details"}</button>
        </div>
      </header>
      {step === "tool" ? (
        <YtDlpStep active={open && step === "tool"} onReady={markTool} />
      ) : step === "kind" ? (
        <div className="sheet-body kind-step">
          <label>Search
            <input value={query} placeholder="Webpage, podcast, articles…" autoFocus autoComplete="off" spellCheck="false" onChange={(event) => setQuery(event.target.value)} />
          </label>
          <div className="kind-pick">
            {kinds.length ? (
              <div className="kind-list" role="listbox" aria-label="Source kind">
                {kinds.map((kind) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={form.provider === kind.id}
                    key={kind.id}
                    className={form.provider === kind.id ? "kind-row is-on" : "kind-row"}
                    onClick={() => chooseKind(kind.id)}
                    onDoubleClick={() => { chooseKind(kind.id); setStep(2); }}
                  >
                    <Icon href={kind.icon} className={`kind-icon ${kind.tone}`} />
                    <span className="kind-title">{kind.title}</span>
                  </button>
                ))}
              </div>
            ) : <p className="kind-empty">No kinds match.</p>}
            <aside className="kind-detail" aria-live="polite">
              {chosen ? (
                <>
                  <Icon href={chosen.icon} className={`kind-detail-icon ${chosen.tone}`} />
                  <h3>{chosen.title}</h3>
                  <p>{chosen.text}</p>
                </>
              ) : (
                <p className="kind-detail-empty">Choose a kind. What it saves is explained here, and the list can grow in this column.</p>
              )}
            </aside>
          </div>
        </div>
      ) : (
        <div className="sheet-body">
          <div className="detail-grid">
          <div className="detail-main">
          {searching ? (
            <label>Search
              <input
                required
                placeholder="climate news, or a search address"
                value={form.search}
                aria-invalid={check.state === "bad"}
                onChange={(event) => setSearch(event.target.value)}
                onBlur={() => { flush.current = true; setTick((n) => n + 1); }}
              />
              {check.message ? <span className={check.state === "bad" ? "hint is-bad" : "hint"}>{check.message}</span> : <span className="hint">{chosenKind?.searchHint || ""}</span>}
            </label>
          ) : null}
          {picks ? (
            <label>Page
              <select aria-label="Page" value={form.page} onChange={(event) => choosePage(event.target.value)}>
                {picks.map((page) => <option key={page.id} value={page.id}>{page.label}</option>)}
              </select>
              <span className="hint">{chosenKind?.pageHint || ""}</span>
              {form.page !== "custom" && check.message ? <span className={check.state === "bad" ? "hint is-bad" : "hint"}>{check.message}</span> : null}
            </label>
          ) : null}
          {searching || (picks && form.page !== "custom") ? null : (
          <label>URL
            <input
              required
              placeholder={chosenKind?.placeholder || "https://example.com"}
              value={form.url}
              aria-invalid={check.state === "bad"}
              onChange={(event) => set("url", event.target.value)}
              onBlur={() => { flush.current = true; setTick((n) => n + 1); }}
            />
            {check.message ? <span className={check.state === "bad" ? "hint is-bad" : "hint"}>{check.message}</span> : <span className="hint">{chosenKind?.addressHint || "Checked against the kind you chose."}</span>}
          </label>
          )}
          <label hidden={!chosenKind?.selector}>Article link selector
            <input value={form.selector} placeholder="main a" onChange={(event) => set("selector", event.target.value)} />
            <span className="hint">CSS selector for links on an index page. Leave empty to guess.</span>
          </label>
          <label>Name <input value={form.name} placeholder="Optional" onChange={(event) => set("name", event.target.value)} /></label>
          <div className="detail-pair">
            <label>Check every
              <span className={once ? "every-field is-once" : "every-field"}>
                <input type="number" min="1" required={!once} disabled={once} aria-label="How many" value={form.every} onChange={(event) => set("every", event.target.value)} />
                <select aria-label="Unit" value={form.unit} onChange={(event) => set("unit", event.target.value)}>
                  <option value="minutes">minutes</option>
                  <option value="hours">hours</option>
                  <option value="seconds">seconds</option>
                  <option value="once">Once</option>
                </select>
              </span>
              <span className={everyOk ? "hint" : "hint is-bad"}>{once ? "Marchive checks once, then turns the schedule off." : everyOk ? "How often Marchive looks for something new." : "At least 30 seconds."}</span>
            </label>
            <label>New items each check
              <input type="number" min="0" max="1000" required value={form.maxNew} onChange={(event) => set("maxNew", event.target.value)} />
              <span className="hint">How many new pages or episodes to save each time. 0 saves every new one.</span>
            </label>
          </div>
          <label>Archive folder <input required value={form.folder} placeholder="'Marchive' in home directory" onChange={(event) => set("folder", event.target.value)} /></label>
          <label className="check"><input type="checkbox" checked={form.enabled} onChange={(event) => set("enabled", event.target.checked)} /> Schedule enabled</label>
          </div>
          <div className="detail-side">
            <CaptureFields kind={form.provider} capture={form.capture} legend="Capture items" onChange={(capture) => set("capture", capture)} />
          </div>
          </div>
        </div>
      )}
      <footer className="sheet-foot">
        {step !== "kind" ? <button type="button" onClick={() => setStep(step === "details" && chosenKind?.needsTool && !ytDlpReady ? "tool" : "kind")}>Back</button> : null}
        <span className="sheet-spacer" />
        <button type="button" onClick={onClose}>Cancel</button>
        {step === "details"
          ? <button type="submit" className="push" disabled={!canAdd}>Add</button>
          : <button type="submit" className="push" disabled={step === "kind" ? !form.provider : needsTool}>Continue</button>}
      </footer>
    </form>
  );
}
