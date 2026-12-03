"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPS: [string, [string, string][]][] = [
  ["Season", [["/", "Overview"], ["/conferences", "Conferences"], ["/checklist", "Checklist"], ["/impact", "Impact"]]],
  ["Booth", [["/demos", "Demo bookings"], ["/screener", "Booth screener"], ["/devices", "Devices"], ["/shipping", "Shipping & print"]]],
  ["Marketing", [["/social", "Social"]]],
  ["Sales", [["/leads", "Leads"], ["/orders", "Order readiness"], ["/network", "Network"]]],
  ["Regulatory", [["/claims", "Claims & clearances"]]],
];

export function Nav({ mode }: { mode: string }) {
  const path = usePathname();
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav className="rail" aria-label="Modules">
      <div className="brand">
        Conference Command Center<small>Events, booths and follow-up</small>
      </div>
      {GROUPS.map(([g, links]) => (
        <div key={g} style={{ display: "contents" }}>
          <div className="grp">{g}</div>
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}>
              <i />
              {label}
            </Link>
          ))}
        </div>
      ))}
      <div className="mode">Data: {mode}</div>
    </nav>
  );
}
