import Link from "next/link";
import type { Conference } from "@/lib/domain/types";
import { byCountry } from "@/lib/domain/countries";
import { fmtDate } from "@/lib/domain/format";
import { Flag } from "./flag";

/** One chip per country with its flag, first date and event count; clicking filters the Conferences list. */
export function CountryChips({ events, active, style }: { events: Conference[]; active?: string; style?: React.CSSProperties }) {
  return (
    <div className="fchips" style={style}>
      {byCountry(events).map((g) => {
        const on = (active ?? "").toLowerCase() === g.name.toLowerCase();
        return (
          <Link
            key={g.name}
            href={on ? "/conferences" : `/conferences?country=${encodeURIComponent(g.name)}`}
            className={`fchip${on ? " on" : ""}`}
            title={g.events.map((c) => c.short).join(", ")}
            aria-current={on ? "true" : undefined}
          >
            <Flag code={g.code} h={18} />
            <span>
              {g.name}
              <small>{g.from ? ` · from ${fmtDate(g.from)}` : ""}</small>
            </span>
            <b>{g.events.length}</b>
          </Link>
        );
      })}
    </div>
  );
}
