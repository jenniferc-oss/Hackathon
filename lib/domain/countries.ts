// Country codes, names and season grouping: ported from the prototype's "countries & flags".
import type { Conference } from "./types";

export type CountryCode = "US" | "CA" | "MX" | "GR" | "IE" | "DE" | "GB" | "FR" | "JP" | "EU";

export const COUNTRY_NAMES: Record<CountryCode, string> = {
  US: "United States", CA: "Canada", MX: "Mexico", GR: "Greece", IE: "Ireland",
  DE: "Germany", GB: "United Kingdom", FR: "France", JP: "Japan", EU: "Europe (city TBC)",
};
export const COUNTRY_TBC = "Country TBC";

// Order matters: Canadian provinces are checked before the generic ", XX" US-state rule.
const RULES: [RegExp, CountryCode][] = [
  [/mexico|guadalajara/, "MX"],
  [/canada|toronto|halifax|montreal|vancouver|ottawa|calgary|mississauga|,[ ]?(ab|bc|mb|nb|nl|ns|nt|nu|on|pe|qc|sk|yt)\b/, "CA"],
  [/greece|athens/, "GR"],
  [/ireland|galway|dublin/, "IE"],
  [/germany|düsseldorf|dusseldorf|berlin|munich/, "DE"],
  [/united kingdom|\buk\b|london|england|scotland/, "GB"],
  [/france|paris/, "FR"],
  [/japan|tokyo/, "JP"],
  [/europe/, "EU"],
  [/usa|united states|\bus\b|new york|,[ ]?[a-z]{2}\b/, "US"],
];

export function countryCode(text?: string | null): CountryCode | "" {
  const t = String(text ?? "").toLowerCase();
  for (const [re, c] of RULES) if (re.test(t)) return c;
  return "";
}

/** The event's country code: its own country field, else derived from the city. */
export const confCountry = (c: Pick<Conference, "city"> & { country?: string | null }) => countryCode(c.country || c.city);

export const countryName = (code: CountryCode | "") => (code ? COUNTRY_NAMES[code] : COUNTRY_TBC);

export interface CountryGroup {
  code: CountryCode | "";
  name: string;
  events: Conference[];
  from?: string; // earliest start date
}

/** Events grouped by country: most events first, then by name. */
export function byCountry(list: Conference[]): CountryGroup[] {
  const g = new Map<string, Conference[]>();
  for (const c of list) {
    const k = confCountry(c);
    g.set(k, [...(g.get(k) ?? []), c]);
  }
  return [...g.entries()]
    .map(([code, events]) => ({
      code: code as CountryCode | "",
      name: countryName(code as CountryCode | ""),
      events,
      from: events.map((c) => c.start).filter(Boolean).sort()[0],
    }))
    .sort((a, b) => b.events.length - a.events.length || a.name.localeCompare(b.name));
}
