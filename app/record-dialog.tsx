"use client";
import { useEffect, useRef, useState } from "react";
import { FORMS, validate, type Field } from "@/lib/domain/forms";
import { lineAmount } from "@/lib/domain/costs";
import { useData, type FormState } from "./data-provider";

const NUM = new Set(["number"]);

export function RecordDialog({ form, onClose }: { form: FormState; onClose: () => void }) {
  const { d, save, remove } = useData();
  const spec = FORMS[form.coll];
  const [rec, setRec] = useState<Record<string, unknown>>(form.rec);
  const [err, setErr] = useState<Record<string, string>>({});
  const first = useRef<HTMLElement | null>(null);

  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const set = (k: string, v: unknown) => setRec((r) => ({ ...r, [k]: v }));
  const fields = spec.fields.filter((f) => !f.when || f.when(rec));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean: Record<string, unknown> = { ...rec };
    for (const f of spec.fields) {
      if (f.when && !f.when(clean)) delete clean[f.k];
      else if (clean[f.k] === "") delete clean[f.k];
    }
    if (form.coll === "expenses" && clean.amount == null) clean.amount = lineAmount(clean as never);
    if (form.coll === "orders" && !Array.isArray(clean.completed)) clean.completed = [];
    if (form.coll === "tasks" && clean.done == null) clean.done = false;
    if (form.coll === "consents") { clean.stored = !!clean.stored; clean.clips = Number(clean.clips ?? 0) || 0; }
    const e2 = validate(form.coll, clean);
    setErr(e2);
    if (Object.keys(e2).length) return;
    save(form.coll, clean as { id?: string });
    onClose();
  };

  const input = (f: Field, i: number) => {
    const v = rec[f.k];
    const ref = i === 0 ? (el: HTMLElement | null) => { first.current = el; } : undefined;
    const common = { id: `f-${f.k}`, name: f.k, "aria-invalid": !!err[f.k] || undefined, "aria-describedby": err[f.k] ? `e-${f.k}` : undefined };
    const opts = (list: readonly (string | [string, string])[], blank = true) => (
      <select {...common} ref={ref} value={String(v ?? "")} onChange={(e) => set(f.k, e.target.value)}>
        {blank && <option value="">—</option>}
        {list.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
      </select>
    );
    switch (f.type) {
      case "select": return opts(f.options ?? [], !f.required);
      case "team": return opts(d.settings.team);
      case "conf": return opts(d.conferences.map((c) => [c.id, `${c.short} (${c.start.slice(0, 4)})`] as [string, string]), !f.required);
      case "device": return opts(d.devices.map((x) => [x.id, x.name] as [string, string]));
      case "lead": return opts(d.leads.map((x) => [x.id, x.name] as [string, string]), !f.required);
      case "check": return <input {...common} ref={ref as never} type="checkbox" style={{ width: 22, minHeight: 22 }} checked={!!v} onChange={(e) => set(f.k, e.target.checked)} />;
      default:
        return (
          <input
            {...common}
            ref={ref as never}
            type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "time" ? "time" : f.type === "url" ? "url" : "text"}
            step={f.type === "number" ? "any" : undefined}
            value={v == null ? "" : String(v)}
            onChange={(e) => set(f.k, NUM.has(f.type ?? "") ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
          />
        );
    }
  };

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dlg" role="dialog" aria-modal="true" aria-label={`${form.isNew ? "Add" : "Edit"} ${spec.title}`} onSubmit={submit}>
        <div className="row">
          <h3 style={{ margin: 0 }}>{form.isNew ? "Add" : "Edit"} {spec.title}</h3>
          <span className="sp" />
          <button type="button" className="sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="note" style={{ margin: "6px 0 10px" }}>Saved in this browser only. No patient names, contact or health details: families are logged by reference code.</p>
        <div className="fgrid">
          {fields.map((f, i) => (
            <label key={f.k} htmlFor={`f-${f.k}`} className={f.type === "check" ? "chk" : undefined}>
              <span>{f.label}{f.required ? " *" : ""}</span>
              {input(f, i)}
              {f.hint && !err[f.k] && <small style={{ color: "var(--mut)" }}>{f.hint}</small>}
              {err[f.k] && <small id={`e-${f.k}`} className="late">{err[f.k]}</small>}
            </label>
          ))}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button type="submit" className="pri">Save</button>
          <button type="button" onClick={onClose}>Cancel</button>
          <span className="sp" />
          {!form.isNew && (
            <button type="button" className="danger" onClick={() => { if (confirm(`Delete this ${spec.title}?`)) { remove(form.coll, String(form.rec.id)); onClose(); } }}>
              Delete
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
