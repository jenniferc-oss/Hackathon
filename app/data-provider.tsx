"use client";
// Holds the dataset for every page: the server's data (sample, or a read-only Airtable base) with this
// browser's own edits laid on top. Edits live in localStorage only, so the public preview never shares them.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { applyOverlay, editCount, emptyOverlay, newId, parseOverlay, withDelete, withUpsert, type Coll, type Overlay } from "@/lib/domain/overlay";
import { todayIn } from "@/lib/domain/dates";
import type { Dataset, Settings } from "@/lib/domain/types";
import { RecordDialog } from "./record-dialog";

const KEY = "ccc-edits-v1";
type FormColl = Exclude<Coll, "promoSends">;
export interface FormState { coll: FormColl; rec: Record<string, unknown>; isNew: boolean }

interface Api {
  d: Dataset;
  today: string;
  ready: boolean; // browser edits loaded
  source: "sample" | "airtable";
  writes: boolean; // Airtable writes on (task toggles go to the base)
  edits: number;
  save: (k: Coll, rec: { id?: string } & Record<string, unknown>) => string;
  remove: (k: Coll, id: string) => void;
  saveSettings: (s: Partial<Settings>) => void;
  reset: () => void;
  openForm: (k: FormColl, id?: string, defaults?: Record<string, unknown>) => void;
}

const Ctx = createContext<Api | null>(null);

export function useData(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside DataProvider");
  return v;
}

export function DataProvider({ base, source, writes, children }: { base: Dataset; source: "sample" | "airtable"; writes: boolean; children: React.ReactNode }) {
  const [ov, setOv] = useState<Overlay>(emptyOverlay);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  useEffect(() => {
    const load = () => {
      try { setOv(parseOverlay(localStorage.getItem(KEY))); } catch {}
    };
    load();
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((fn: (o: Overlay) => Overlay) => {
    setOv((o) => {
      const next = fn(o);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const d = useMemo(() => applyOverlay(base, ov), [base, ov]);

  const api = useMemo<Api>(() => ({
    d,
    today: todayIn(),
    ready,
    source,
    writes,
    edits: editCount(ov),
    save: (k, rec) => {
      const id = rec.id || newId(k);
      commit((o) => withUpsert(o, k, { ...rec, id }));
      return id;
    },
    remove: (k, id) => commit((o) => withDelete(o, k, id)),
    saveSettings: (s) => commit((o) => ({ ...o, settings: { ...o.settings, ...s } })),
    reset: () => commit(() => emptyOverlay()),
    openForm: (k, id, defaults) => {
      const list = (d as unknown as Record<string, { id: string }[]>)[k] ?? [];
      const rec = id ? list.find((r) => r.id === id) : undefined;
      setForm({ coll: k, rec: { ...(rec ?? defaults ?? {}) }, isNew: !rec });
    },
  }), [d, ready, source, writes, ov, commit]);

  return (
    <Ctx.Provider value={api}>
      {children}
      {form && <RecordDialog form={form} onClose={() => setForm(null)} />}
    </Ctx.Provider>
  );
}

/** "+ Add" button that opens the form for a new record. */
export function AddButton({ k, label, defaults, primary = true }: { k: FormColl; label: string; defaults?: Record<string, unknown>; primary?: boolean }) {
  const { openForm } = useData();
  return <button type="button" className={primary ? "btn pri sm" : "btn sm"} onClick={() => openForm(k, undefined, defaults)}>+ {label}</button>;
}

export function EditButton({ k, id, label = "Edit" }: { k: FormColl; id: string; label?: string }) {
  const { openForm } = useData();
  return <button type="button" className="link sm" onClick={() => openForm(k, id)}>{label}</button>;
}
