// Claims pack assembly. Deterministic: it only arranges rows RA owns. It never writes claim wording.
import { confRegion } from "./logistics";
import type { Claim, Clearance, Conference, ISODate, Literature } from "./types";

export interface ClaimsPack {
  region: string;
  clearances: Clearance[];
  claims: (Claim & { literature: Literature[] })[];
  unapproved: number;
  exportable: boolean;
  text: string;
}

export interface PackOptions {
  /** Once real RA data lands, set true: a pack holding any unapproved claim is refused. */
  requireApproved?: boolean;
}

export function assembleClaimsPack(
  c: Conference,
  clearances: readonly Clearance[],
  claims: readonly Claim[],
  literature: readonly Literature[],
  today: ISODate,
  opts: PackOptions = {},
): ClaimsPack {
  const region = confRegion(c);
  const litById = new Map(literature.map((l) => [l.id, l]));
  const cl = clearances.filter((x) => x.region === region);
  const cm = claims
    .filter((x) => x.jurisdiction === region && x.status !== "Withdrawn")
    .map((x) => ({ ...x, literature: x.literatureIds.map((id) => litById.get(id)).filter((l): l is Literature => !!l) }));
  const unapproved = cm.filter((x) => x.status !== "RA approved").length;
  const exportable = !opts.requireApproved || unapproved === 0;

  const L: string[] = [
    `CLAIMS PACK — ${c.short} · ${c.city} · ${c.start} to ${c.end}`,
    `Jurisdiction: ${region}`,
    `Assembled ${today} from the claims matrix. Not an RA release.`,
    "",
    "CLEARANCE STATUS",
  ];
  for (const x of cl)
    L.push(
      `• ${x.product}: ${x.status}${x.reference ? ` (${x.reference})` : ""}${x.signage && x.signage !== "None required" ? ` — signage: ${x.signage}` : ""}${x.lastConfirmed ? ` — confirmed ${x.lastConfirmed}` : " — not confirmed"}`,
    );
  if (!cl.length) L.push("• No clearance rows for this jurisdiction.");
  L.push("", "CLAIMS");
  for (const x of cm) {
    L.push(`• [${x.status}] ${x.product}: ${x.claim}`);
    if (x.disclaimer) L.push(`   Disclaimer: ${x.disclaimer}`);
    for (const l of x.literature) L.push(`   Literature: ${l.title}${l.docNo ? ` (${l.docNo}${l.rev ? ` rev ${l.rev}` : ""})` : ""}`);
  }
  if (!cm.length) L.push("• No claims for this jurisdiction.");
  L.push("", "Confirm with regulatory, and run promotional pieces through the advertising review in the QMS before use.");

  return { region, clearances: cl, claims: cm, unapproved, exportable, text: exportable ? L.join("\n") : "" };
}
