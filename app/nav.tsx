"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEPTS, sharedFor } from "@/lib/domain/departments";
import type { Department } from "@/lib/domain/types";
import { DeptPicker } from "./dept-picker";
import { useData } from "./data-provider";
import { alerts } from "@/lib/domain/alerts";
import { useSearch, SEARCH_ICON } from "./global-search";
import { EVENT_SUBTABS, TABS } from "@/lib/domain/departments";


export function Nav({ mode, dept }: { mode: string; dept: Department | "" }) {
  const path = usePathname();
  const { d, today } = useData();
  const alertCount = alerts(d, today).filter((a) => !dept || a.dept === dept).length;
  const { openSearch } = useSearch();
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const tabs = dept ? DEPTS[dept].tabs : [];
  const link = (href: string, label = TABS[href][0], tip = TABS[href][1]) => (
    <Link key={href} href={href} title={tip} className={EVENT_SUBTABS.includes(href) && tabs.includes("/events") ? "subtab" : undefined} aria-current={on(href) ? "page" : undefined}>
      <i />
      {label}
      {href === "/checklist" && alertCount > 0 && <b>{alertCount}</b>}
    </Link>
  );
  const shared = dept ? sharedFor(dept) : [];
  return (
    <nav className="rail" aria-label="Modules">
      <div className="brand logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/device.png" alt="" />
        <span>
          Conference Command Center<small>Trexo events team</small>
        </span>
      </div>
      <button type="button" className="navsearch" onClick={openSearch}>
        {SEARCH_ICON}
        <span>Search</span>
        <kbd>Ctrl K</kbd>
      </button>
      <DeptPicker value={dept} />
      {dept ? (
        <>
          <div className="grp" style={{ color: DEPTS[dept].colour }}>{dept}</div>
          {link("/home", `${dept} home`, DEPTS[dept].blurb)}
          {DEPTS[dept].tabs.map((t) => link(t))}
          {shared.length > 0 && <div className="grp">Shared</div>}
          {shared.map((t) => link(t))}
          {link("/tools", "Conference tools", "Box inventory tracker and other tools for shows")}
        </>
      ) : (
        <>
          {link("/")}
          {link("/tools", "Conference tools", "Box inventory tracker and other tools for shows")}
          <p className="nohint">Choose your department above to open its tools.</p>
        </>
      )}
      <div className="mode">Data: {mode}</div>
    </nav>
  );
}
