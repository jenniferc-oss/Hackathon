"use client";
// Ctrl/Cmd+K (or "/") search across pages and records, as in the prototype.
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { searchIndex, searchRun, type SearchItem } from "@/lib/domain/search";
import { TABS } from "@/lib/domain/departments";
import { useData } from "./data-provider";
import { Flag } from "./flag";

const EVT = "ccc-search";
export const useSearch = () => ({ openSearch: () => window.dispatchEvent(new Event(EVT)) });
export const SEARCH_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.6-3.6" />
  </svg>
);
const PAGES = { ...TABS, "/tools": ["Conference tools", "Conference box inventory tracker"] as [string, string] };

export function GlobalSearch() {
  const { d, openForm } = useData();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const items = useMemo(() => (open ? searchIndex(d, PAGES) : []), [open, d]);
  const hits = useMemo(() => searchRun(items, q), [items, q]);

  useEffect(() => {
    const show = () => { setQ(""); setSel(0); setOpen(true); setTimeout(() => input.current?.focus(), 10); };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => { if (!o) show(); return !o; }); }
      else if (e.key === "/" && !typing && !document.querySelector(".modal")) { e.preventDefault(); show(); }
    };
    window.addEventListener(EVT, show);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener(EVT, show); window.removeEventListener("keydown", key); };
  }, []);

  const go = (h?: SearchItem) => {
    if (!h) return;
    setOpen(false);
    router.push(h.href);
    if (h.edit) setTimeout(() => openForm(h.edit!.k, h.edit!.id), 60);
  };

  if (!open) return null;
  let i = 0;
  const groups: string[] = [];
  for (const h of hits) if (!groups.includes(h.group)) groups.push(h.group);
  return (
    <div className="gsx" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="gsbox" role="dialog" aria-modal="true" aria-label="Search the dashboard">
        <div className="gshead">
          {SEARCH_ICON}
          <input
            ref={input}
            autoFocus
            type="search"
            value={q}
            placeholder="Search conferences, tasks, leads, contacts, devices, posts…"
            aria-label="Search the dashboard"
            aria-controls="gs-results"
            aria-activedescendant={hits.length ? `gs-${sel}` : undefined}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            onKeyDown={(e) => {
              const n = hits.length;
              if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (n) setSel((s) => (s + (e.key === "ArrowDown" ? 1 : n - 1)) % n); }
              else if (e.key === "Enter") { e.preventDefault(); go(hits[sel]); }
              else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
            }}
          />
        </div>
        <div className="gsres" id="gs-results" role="listbox">
          {hits.length === 0 && <p className="gsg" style={{ fontWeight: 500 }}>Nothing matches “{q}”.</p>}
          {groups.map((g) => (
            <div key={g}>
              <div className="gsg">{g}</div>
              {hits.filter((h) => h.group === g).map((h) => {
                const idx = i++;
                return (
                  <button key={`${g}-${idx}`} id={`gs-${idx}`} type="button" role="option" aria-selected={idx === sel} className={`gsi${idx === sel ? " on" : ""}`} onMouseEnter={() => setSel(idx)} onClick={() => go(h)}>
                    <b>{h.flag !== undefined && <Flag code={h.flag} />}{h.title}</b>
                    <small>{h.sub}</small>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="gsft">↑ ↓ to move · Enter to open · Esc to close · Ctrl K or / to search from anywhere</div>
      </div>
    </div>
  );
}
