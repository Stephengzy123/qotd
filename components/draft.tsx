"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Value = string | number | boolean | string[];
type Draft = { revision: string; attempt: string; saved: number; fields: Record<string, Value> };
type DraftState = {
  record: Draft | null;
  restored: boolean;
  warning: string;
  update: (name: string, value: Value) => void;
  clear: () => void;
};
const Context = createContext<DraftState | null>(null);
const prefix = "announcement:draft:1:";

function read(key: string): Draft | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const data = JSON.parse(raw);
  if (!data?.revision || !data.fields || !data.attempt) throw new Error("Invalid draft");
  return data;
}

export function DraftScope({ name, receipt, children }: { name: string; receipt?: string; children: ReactNode }) {
  return <DraftSession key={JSON.stringify([name, receipt])} name={name} receipt={receipt}>{children}</DraftSession>;
}

function DraftSession({ name, receipt, children }: { name: string; receipt?: string; children: ReactNode }) {
  const key = prefix + name;
  const [record, setRecord] = useState<Draft | null>(null);
  const [restored, setRestored] = useState(false);
  const [warning, setWarning] = useState("");
  const current = useRef<Draft | null>(null);
  const version = useRef<string | undefined>(undefined);
  const unavailable = "Draft not saved. Copy your text before leaving this page.";
  const conflict = "This draft changed in another tab. Copy your edits before reloading.";

  useLayoutEffect(() => {
    try {
      let stored = read(key);
      if (stored && receipt === stored.revision) {
        localStorage.removeItem(key);
        stored = null;
      }
      version.current = stored?.revision;
      current.current = stored;
      setRecord(stored);
      setRestored(Boolean(stored));
    } catch { setWarning(unavailable); }
  }, [key, receipt]);

  useEffect(() => {
    if (!warning || !record) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [warning, Boolean(record)]);

  function update(field: string, value: Value) {
    const previous = current.current;
    const next = {
      revision: crypto.randomUUID(), attempt: previous?.attempt ?? crypto.randomUUID(), saved: Date.now(),
      fields: { ...previous?.fields, [field]: value },
    };
    current.current = next;
    setRecord(next);
    setRestored(false);
    try {
      if (read(key)?.revision !== version.current) { setWarning(conflict); return; }
      localStorage.setItem(key, JSON.stringify(next));
      version.current = next.revision;
      setWarning("");
    } catch { setWarning(unavailable); }
  }

  function clear() {
    try {
      if (read(key)?.revision === version.current) {
        localStorage.removeItem(key);
        version.current = undefined;
        setWarning("");
      } else setWarning(conflict);
    } catch { setWarning("Could not remove the saved copy from this browser."); }
    current.current = null;
    setRecord(null);
    setRestored(false);
  }

  return <Context.Provider value={{ record, restored, warning, update, clear }}>{children}</Context.Provider>;
}

export function useDraft() { return useContext(Context); }

// Only explicitly opted-in editor fields ever enter storage.
export function useDraftField<T extends Value>(field: string, initial: T): [T, (value: T) => void] {
  const draft = useDraft();
  const [fallback, setFallback] = useState(initial);
  const value = draft?.record?.fields[field];
  if (!draft) return [fallback, setFallback];
  const valid = Array.isArray(initial) ? Array.isArray(value) : typeof value === typeof initial;
  return [valid ? value as T : initial, next => draft.update(field, next)];
}

export function DraftBar({ onDiscard }: { onDiscard?: () => void }) {
  const draft = useDraft();
  if (!draft) return null;
  const { record, restored, warning } = draft;
  return <div className="draft-bar">
    <input type="hidden" name="draftRevision" value={record?.revision ?? ""} />
    <span role={warning ? "alert" : "status"}>{warning || (record
      ? (restored ? "Draft restored" : "Draft saved") + " in this browser · " + new Date(record.saved).toLocaleTimeString([], {hour: "numeric", minute: "2-digit"})
      : "Drafts autosave in this browser")}</span>
    {record && <button className="text-button" type="button" onClick={() => {
      if (window.confirm("Discard this draft and reset the editor?")) { draft.clear(); onDiscard?.(); }
    }}>Discard draft</button>}
  </div>;
}

export function ReviewerNote() {
  const [note, setNote] = useDraftField<string>("note", "");
  return <textarea id="note" name="note" rows={2} maxLength={500} value={note} onChange={event => setNote(event.target.value)} placeholder="Anything the admin should know before approving?" />;
}
