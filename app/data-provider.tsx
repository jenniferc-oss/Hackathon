"use client";
// Holds the dataset for every page: the server's data (sample, or the Airtable base) with this browser's
// own edits laid on top. With Airtable writes on, every edit is also sent to the base and the base is
// re-read every 20 seconds; the most recent edit wins (see lib/domain/sync.ts). Otherwise edits live in
// localStorage only, so the public preview never shares them.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { syncDelete, syncSave, syncSettings } from "./actions";
import { dropEdits, markSynced, pkey, reconcile, strays, type Pending, type PendingMap } from "@/lib/domain/sync";
import { syncable } from "@/lib/airtable/write";
import { applyOverlay, editCount, emptyOverlay, newId, parseOverlay, withDelete, withUpsert, type Coll, type Overlay } from "@/lib/domain/overlay";
import { todayIn } from "@/lib/domain/dates";
import type { Dataset, Settings } from "@/lib/domain/types";
import { RecordDialog } from "./record-dialog";

const KEY = "ccc-edits-v1";
const PKEY = "ccc-pending-v1";
const POLL_MS = 20_000;
type FormColl = Exclude<Coll, "promoSends">;
export interface FormState { coll: FormColl; rec: Record<string, unknown>; isNew: boolean }

interface Api {
  d: Dataset;
  today: string;
  ready: boolean; // browser edits loaded
  source: "sample" | "airtable";
  writes: boolean; // Airtable writes on: every edit goes to the base
  /** When reading Airtable with writes off: which setting to fix. */
  offReason: string;
  edits: number;
  /** Edits not yet in Airtable, and the last error if a write failed. */
  sync: {
    waiting: number;
    error?: string;
    retry: () => void;
    /** Edits made in this browser before writes were on: not in Airtable. */
    stray: number;
    sendStray: () => void;
    discardStray: () => void;
  };
  save: (k: Coll, rec: { id?: string } & Record<string, unknown>) => string;
  remove: (k: Coll, id: string) => void;
  /** Saves to Airtable when writes are on (resolves with an error message, or "" on success). */
  saveSettings: (s: Partial<Settings>) => Promise<string>;
  reset: () => void;
  openForm: (k: FormColl, id?: string, defaults?: Record<string, unknown>) => void;
}

const Ctx = createContext<Api | null>(null);

export function useData(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside DataProvider");
  return v;
}

export function DataProvider({ base, source, writes, offReason = "", children }: { base: Dataset; source: "sample" | "airtable"; writes: boolean; offReason?: string; children: React.ReactNode }) {
  const [ov, setOv] = useState<Overlay>(emptyOverlay);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const live = source === "airtable" && writes;
  const router = useRouter();
  const [pending, setPendingState] = useState<PendingMap>({});
  const pendRef = useRef<PendingMap>({});
  const ovRef = useRef<Overlay>(ov);
  const busy = useRef(false);

  const setPending = useCallback((p: PendingMap) => {
    pendRef.current = p;
    setPendingState(p);
    try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch {}
  }, []);

  useEffect(() => {
    const load = () => {
      try { const o = parseOverlay(localStorage.getItem(KEY)); ovRef.current = o; setOv(o); } catch {}
      try { const p = JSON.parse(localStorage.getItem(PKEY) ?? "{}"); if (p && typeof p === "object") { pendRef.current = p; setPendingState(p); } } catch {}
    };
    load();
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((fn: (o: Overlay) => Overlay) => {
    const next = fn(ovRef.current);
    ovRef.current = next;
    setOv(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  }, []);

  /** Send waiting edits to Airtable one at a time, then re-read the base. */
  const pump = useCallback(async () => {
    if (!live || busy.current) return;
    busy.current = true;
    let wrote = false;
    try {
      for (;;) {
        const p = Object.values(pendRef.current).find((x) => !x.synced && !x.error);
        if (!p) break;
        const rec = ovRef.current.upserts[p.coll]?.[p.id] as Record<string, unknown> | undefined;
        if (p.op === "save" && !rec) { const r = { ...pendRef.current }; delete r[pkey(p.coll, p.id)]; setPending(r); continue; }
        const res = p.op === "save" ? await syncSave(p.coll, rec!, p.prev) : await syncDelete(p.coll, p.id);
        if (res.ok) {
          const m = markSynced(ovRef.current, pendRef.current, p, res.id, Date.now());
          commit(() => m.overlay);
          setPending(m.pending);
          wrote = true;
        } else {
          setPending({ ...pendRef.current, [pkey(p.coll, p.id)]: { ...pendRef.current[pkey(p.coll, p.id)], error: res.error } });
        }
      }
    } finally {
      busy.current = false;
    }
    if (wrote) router.refresh();
  }, [live, commit, setPending, router]);

  // Fresh data from the base: settle what Airtable now shows, then push anything still waiting.
  useEffect(() => {
    if (!live || !ready) return;
    const r = reconcile(base, ovRef.current, pendRef.current, Date.now());
    if (r.overlay !== ovRef.current) commit(() => r.overlay);
    setPending(r.pending);
    if (r.push.length) void pump();
  }, [base, live, ready, commit, setPending, pump]);

  // Pick up changes made in Airtable: re-read every 20 s while the tab is visible, and on return to it.
  useEffect(() => {
    if (source !== "airtable") return;
    const tick = () => document.visibilityState === "visible" && router.refresh();
    const t = setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    return () => { clearInterval(t); window.removeEventListener("focus", tick); };
  }, [source, router]);

  const queue = useCallback((p: Pending) => {
    const key = pkey(p.coll, p.id);
    const prevEntry = pendRef.current[key];
    // Keep the record as it was before the first unsent edit, so only changed fields are written.
    setPending({ ...pendRef.current, [key]: { ...p, prev: prevEntry && !prevEntry.synced ? prevEntry.prev : p.prev } });
    void pump();
  }, [setPending, pump]);

  const d = useMemo(() => applyOverlay(base, ov), [base, ov]);
  const stray = useMemo(() => (live && ready ? strays(base, ov, pending, syncable).length + (ov.settings ? 1 : 0) : 0), [live, ready, base, ov, pending]);

  /** Send earlier browser-only edits to Airtable now (they count as made now); drop the ones that can't go. */
  const sendStray = useCallback(() => {
    const list = strays(base, ovRef.current, pendRef.current, syncable);
    commit((o) => dropEdits(o, list.filter((s) => !s.sendable)));
    const now = Date.now();
    const next = { ...pendRef.current };
    for (const s of list.filter((x) => x.sendable)) {
      const prev = ((base as unknown as Record<string, { id: string }[]>)[s.coll] ?? []).find((r) => r.id === s.id) as Record<string, unknown> | undefined;
      next[pkey(s.coll, s.id)] = { coll: s.coll, id: s.id, op: s.op, at: now, prev: s.op === "save" ? prev : undefined };
    }
    setPending(next);
    void pump();
    const s = ovRef.current.settings;
    if (s) void syncSettings({ ...base.settings, ...s }, base.settingsId).then((r) => { if (r.ok) { commit((o) => ({ ...o, settings: undefined })); router.refresh(); } });
  }, [base, commit, setPending, pump, router]);

  const discardStray = useCallback(() => {
    commit((o) => ({ ...dropEdits(o, strays(base, o, pendRef.current, syncable)), settings: undefined }));
  }, [base, commit]);

  const api = useMemo<Api>(() => ({
    d,
    today: todayIn(),
    ready,
    source,
    writes,
    offReason,
    edits: editCount(ov),
    save: (k, rec) => {
      const id = rec.id || newId(k);
      const before = ((d as unknown as Record<string, { id: string }[]>)[k] ?? []).find((r) => r.id === id) as Record<string, unknown> | undefined;
      commit((o) => withUpsert(o, k, { ...rec, id }));
      if (live) queue({ coll: k, id, op: "save", at: Date.now(), prev: before });
      return id;
    },
    remove: (k, id) => {
      commit((o) => withDelete(o, k, id));
      if (!live) return;
      if (!/^rec/.test(id)) { const r = { ...pendRef.current }; delete r[pkey(k, id)]; setPending(r); return; } // never reached Airtable
      queue({ coll: k, id, op: "delete", at: Date.now() });
    },
    saveSettings: async (s) => {
      commit((o) => ({ ...o, settings: { ...o.settings, ...s } }));
      if (!live) return "";
      const res = await syncSettings({ ...d.settings, ...s }, base.settingsId);
      if (!res.ok) return res.error;
      commit((o) => ({ ...o, settings: undefined })); // the base now holds them
      router.refresh();
      return "";
    },
    reset: () => { commit(() => emptyOverlay()); setPending({}); },
    sync: {
      waiting: Object.values(pending).filter((p) => !p.synced).length,
      error: Object.values(pending).find((p) => p.error)?.error,
      retry: () => {
        const r: PendingMap = {};
        for (const [k, p] of Object.entries(pendRef.current)) r[k] = { ...p, error: undefined };
        setPending(r);
        void pump();
      },
      stray,
      sendStray,
      discardStray,
    },
    openForm: (k, id, defaults) => {
      const list = (d as unknown as Record<string, { id: string }[]>)[k] ?? [];
      const rec = id ? list.find((r) => r.id === id) : undefined;
      setForm({ coll: k, rec: { ...(rec ?? defaults ?? {}) }, isNew: !rec });
    },
  }), [d, base, router, ready, source, writes, offReason, ov, commit, live, queue, pending, setPending, pump, stray, sendStray, discardStray]);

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
