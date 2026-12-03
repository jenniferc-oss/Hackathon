"use client";
import { useEffect, useState } from "react";
import { useData } from "./data-provider";
import { aiPost, gateMessage, setPasscode } from "./ai-client";
import { todayIn } from "@/lib/domain/dates";
import { CARD_LEAD_TYPES, EMPTY_CARD, cardErrors, cardToRecords, type CardFields } from "@/lib/domain/card";

/** Shrink a photo to at most 1600px on the long side, as JPEG, and return base64 without the data: prefix. */
async function shrink(f: File): Promise<{ data: string; mediaType: string }> {
  try {
    const b = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(b.width, b.height));
    const c = document.createElement("canvas");
    c.width = Math.round(b.width * k);
    c.height = Math.round(b.height * k);
    c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
    return { data: c.toDataURL("image/jpeg", 0.85).split(",")[1], mediaType: "image/jpeg" };
  } catch {
    const url = await new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); });
    return { data: url.split(",")[1], mediaType: f.type || "image/jpeg" };
  }
}

export function ScanCardButton({ conferenceId }: { conferenceId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn sm" onClick={() => setOpen(true)}>Scan business card</button>
      {open ? <ScanCardDialog conferenceId={conferenceId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ScanCardDialog({ conferenceId, onClose }: { conferenceId?: string; onClose: () => void }) {
  const { d, save } = useData();
  const today = todayIn();
  const upcoming = d.conferences.filter((c) => c.end >= today).sort((a, b) => (a.start < b.start ? -1 : 1));
  const [conf, setConf] = useState(conferenceId || upcoming[0]?.id || "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState<{ tone: "" | "warn"; text: string } | null>(null);
  const [fields, setFields] = useState<CardFields | null>(null);
  const [owner, setOwner] = useState("");
  const [alsoNet, setAlsoNet] = useState(true);
  const [err, setErr] = useState<Partial<Record<keyof CardFields, string>>>({});
  const [busy, setBusy] = useState(false);
  const [needPass, setNeedPass] = useState(false);
  const [pass, setPass] = useState("");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f: File | null) => {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : "");
    setStatus(null);
  };

  const read = async () => {
    if (!file) return setStatus({ tone: "warn", text: "Choose a photo first." });
    setBusy(true);
    setStatus({ tone: "", text: "Reading the card…" });
    try {
      const img = await shrink(file);
      const { status: code, json: j } = await aiPost<{ fields?: CardFields }>("/api/read-card", { image: img.data, mediaType: img.mediaType });
      const off = gateMessage(j.error, "Card reading");
      if (off) {
        setStatus({ tone: "", text: `${off} Type the details from the card below.` });
        setFields({ ...EMPTY_CARD });
      } else if (code === 401) {
        setNeedPass(true);
        setStatus({ tone: "warn", text: "Enter the team passcode, then press Read card again." });
      } else if (j.error) setStatus({ tone: "warn", text: j.error });
      else if (j.fields) {
        setFields(j.fields);
        setStatus({ tone: "", text: "Check the details, then save. Nothing is sent to anyone." });
      }
    } catch {
      setStatus({ tone: "warn", text: "Couldn’t reach the card reader. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields) return;
    const e2 = cardErrors(fields);
    setErr(e2);
    if (Object.keys(e2).length) return;
    const { lead, contact } = cardToRecords(fields, d.conferences.find((c) => c.id === conf), owner, today);
    save("leads", lead);
    if (alsoNet) save("contacts", contact);
    onClose();
  };

  const set = (k: keyof CardFields, v: string) => setFields((f) => (f ? { ...f, [k]: v } : f));
  const text = (k: keyof CardFields, label: string) => (
    <label>
      {label}
      <input value={fields?.[k] ?? ""} onChange={(e) => set(k, e.target.value)} aria-invalid={!!err[k] || undefined} />
      {err[k] ? <small className="late">{err[k]}</small> : null}
    </label>
  );

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dlg" role="dialog" aria-modal="true" aria-label="Scan a business card" onSubmit={submit}>
        <div className="row"><h3 style={{ margin: 0 }}>Scan a business card</h3><span className="sp" /><button type="button" className="btn sm" onClick={onClose} aria-label="Close">✕</button></div>
        <p className="note warn">Professional contacts only (clinicians, distributors, researchers). Never photograph anything with patient or family information.</p>
        <div className="fgrid">
          <label>Met at
            <select value={conf} onChange={(e) => setConf(e.target.value)}>
              <option value="">—</option>
              {d.conferences.map((c) => <option key={c.id} value={c.id}>{c.short}</option>)}
            </select>
          </label>
          {!fields ? (
            <label>Photo of the card
              <input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
            </label>
          ) : null}
          {needPass && !fields ? (
            <label>Team passcode
              <input type="password" value={pass} autoComplete="current-password" onChange={(e) => { setPass(e.target.value); setPasscode(e.target.value.trim()); }} />
            </label>
          ) : null}
        </div>
        {preview ? <img src={preview} alt="Card preview" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 8, border: "1px solid var(--line)", display: "block", marginTop: 10 }} /> : null}
        {status ? <p className={`note ${status.tone}`}>{status.text}</p> : null}
        {fields ? (
          <>
            <div className="fgrid">
              {text("name", "Name")}
              {text("title", "Title")}
              {text("organization", "Organization")}
              {text("location", "Location")}
              <label>Lead type
                <select value={fields.type} onChange={(e) => set("type", e.target.value)}>{CARD_LEAD_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label>Owner
                <select value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">—</option>{d.settings.team.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label className="chk"><span>Also add to Networking</span><input type="checkbox" checked={alsoNet} onChange={(e) => setAlsoNet(e.target.checked)} style={{ width: 22, minHeight: 22 }} /></label>
            </div>
            {fields.email || fields.phone || fields.website ? (
              <p className="note">From the card, for the CRM (this app doesn’t store contact details): {[fields.email, fields.phone, fields.website].filter(Boolean).join(" · ")}</p>
            ) : null}
            <div className="row" style={{ marginTop: 12 }}><span className="sp" /><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn pri">Save lead</button></div>
          </>
        ) : (
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={() => { setFields({ ...EMPTY_CARD }); setStatus(null); }}>Type it in instead</button>
            <span className="sp" />
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn pri" onClick={read} disabled={busy}>{busy ? "Reading…" : "Read card"}</button>
          </div>
        )}
      </form>
    </div>
  );
}
