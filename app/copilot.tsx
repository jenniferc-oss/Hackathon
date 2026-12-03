"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useData } from "./data-provider";
import { aiPost, gateMessage, getPasscode, setPasscode } from "./ai-client";
import { todayIn } from "@/lib/domain/dates";
import { SUGGESTIONS, questionBlock, snapshot, type CopilotAction } from "@/lib/domain/copilot";
import type { Department } from "@/lib/domain/types";

/** local: shown in the chat but never sent to Claude (refusals, passcode prompts, errors). */
type Msg = { role: "user" | "assistant" | "tool"; content: string; local?: boolean };
const GREETING = "Hi! Ask me anything about your conferences, tasks, leads, demos or social posts. I can also add tasks and post ideas, or update leads.";

export function Copilot({ dept }: { dept: Department | "" }) {
  const { d, save } = useData();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [chat, setChat] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [needPass, setNeedPass] = useState(false);
  const [q, setQ] = useState("");
  const [pass, setPass] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    if (!status) fetch("/api/copilot").then((r) => r.json()).then((j) => setStatus(j.status ?? "not_configured")).catch(() => setStatus("not_configured"));
    setTimeout(() => input.current?.focus(), 50);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, status]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [chat, busy]);
  useEffect(() => { if (status === "on" && !getPasscode()) setNeedPass(true); }, [status]);

  const apply = (a: CopilotAction) => {
    if (a.kind === "add") save(a.coll, a.rec);
    else if (a.kind === "update") {
      const cur = d.leads.find((l) => l.id === a.id);
      if (cur) save("leads", { ...cur, ...a.patch });
    } else router.push(a.href);
  };

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const off = gateMessage(status);
    const block = questionBlock(question);
    if (off || block) {
      setChat((c) => [...c, { role: "user", content: question, local: true }, { role: "assistant", content: off || block, local: true }]);
      return;
    }
    const history = chat.filter((m) => m.role !== "tool" && !m.local).map((m) => ({ role: m.role, content: m.content }));
    setChat((c) => [...c, { role: "user", content: question }]);
    const fail = (content: string) => setChat((c) => [...c.slice(0, -1), { role: "user", content: question, local: true }, { role: "assistant", content, local: true }]);
    setQ("");
    setBusy(true);
    try {
      const { status: code, json } = await aiPost<{ text?: string; actions?: CopilotAction[] }>("/api/copilot", { question, history, snapshot: snapshot(d, todayIn()), dept });
      if (code === 401) {
        setNeedPass(true);
        fail("Enter the team passcode first, then ask again.");
      } else if (json.error) {
        const g = gateMessage(json.error);
        if (g) setStatus(json.error);
        fail(g || json.error!);
      } else {
        const acts = json.actions ?? [];
        acts.forEach(apply);
        setChat((c) => [...c, ...acts.map((a) => ({ role: "tool" as const, content: `✓ ${a.label}` })), { role: "assistant", content: json.text ?? "" }]);
      }
    } catch {
      fail("Sorry, I couldn’t reach Copilot just now.");
    } finally {
      setBusy(false);
    }
  };

  const off = gateMessage(status);
  return (
    <>
      {!open ? <button type="button" className="cpbtn" onClick={() => setOpen(true)} aria-controls="cp">✦ Copilot</button> : null}
      <aside id="cp" className={`cp ${open ? "open" : ""}`} aria-label="Copilot" aria-hidden={!open} inert={!open}>
        <div className="cph">
          <b>✦ Copilot</b><span className="sp" />
          <button type="button" className="btn sm" onClick={() => setChat([])}>New chat</button>
          <button type="button" className="btn sm" onClick={() => setOpen(false)}>Close</button>
        </div>
        <div className="cplog" ref={log} aria-live="polite">
          {!chat.length ? <div className="msg assistant">{GREETING}{off ? `\n\n${off}` : ""}</div> : null}
          {chat.map((m, i) => <div key={i} className={`msg ${m.role}`}>{m.content}</div>)}
          {busy ? <div className="msg assistant">Thinking…</div> : null}
        </div>
        {needPass && !off ? (
          <form className="cppass" onSubmit={(e) => { e.preventDefault(); setPasscode(pass.trim()); setPass(""); setNeedPass(false); }}>
            <label>Team passcode<input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" /></label>
            <button className="btn pri sm">Save</button>
          </form>
        ) : null}
        {!chat.length ? <div className="cpsug">{SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}</div> : null}
        <form className="cpform" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <textarea ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about conferences, tasks, leads…" aria-label="Ask Copilot"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(q); } }} />
          <button className="btn pri" disabled={busy}>Ask</button>
        </form>
        <p className="cpnote">Answers come from this dashboard’s data. Changes are saved in this browser only. Never type patient details here.</p>
      </aside>
    </>
  );
}
