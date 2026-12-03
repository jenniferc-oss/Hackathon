"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// [href, label, tooltip]: tooltips follow the prototype's tab descriptions.
const GROUPS: [string, [string, string, string][]][] = [
  ["Season", [
    ["/", "Overview", "The season map and what is due at a glance"],
    ["/conferences", "Conferences", "Every conference, filterable by country"],
    ["/checklist", "Checklist", "Everything due, by conference"],
    ["/impact", "Impact", "Full event costs, lead-to-sale conversion and ROI by country"],
  ]],
  ["Booth", [
    ["/demos", "Demo bookings", "Booth demo slots"],
    ["/screener", "Booth screener", "Pre-demo eligibility questions"],
    ["/devices", "Devices", "Where each device is and if it is free"],
    ["/shipping", "Shipping & print", "Shipments and print orders"],
  ]],
  ["Marketing", [["/social", "Social", "Strategy, phased post plans, compliance checks and results"]]],
  ["Sales", [
    ["/leads", "Leads", "Leads by stage"],
    ["/orders", "Order readiness", "What a lead needs before ordering"],
    ["/network", "Network", "Distributors, clinicians, partners"],
  ]],
  ["Regulatory", [["/claims", "Claims & clearances", "Approved claims and where each device is cleared"]]],
];

export function Nav({ mode }: { mode: string }) {
  const path = usePathname();
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav className="rail" aria-label="Modules">
      <div className="brand logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/device.png" alt="" />
        <span>
          Conference Command Center<small>Trexo events team</small>
        </span>
      </div>
      {GROUPS.map(([g, links]) => (
        <div key={g} style={{ display: "contents" }}>
          <div className="grp">{g}</div>
          {links.map(([href, label, tip]) => (
            <Link key={href} href={href} title={tip} aria-current={on(href) ? "page" : undefined}>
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
