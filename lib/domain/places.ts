// Map helpers for the "Where we're going" overview map. Ported from the prototype.
import type { Conference, Device, DeviceType, ISODate } from "./types";

/** Home base: routes on the map start here. */
export const HOME = { name: "Toronto area", lat: 43.65, lon: -79.38 } as const;

/** Where a device is stored when it isn't out at an event: [name, lat, lon]. */
export const PLACES: readonly (readonly [string, number, number])[] = [
  ["Trexo (Toronto)", 43.65, -79.38],
  ["New York, US", 40.71, -74.01],
  ["Chicago, US", 41.88, -87.63],
  ["London, UK", 51.51, -0.13],
  ["Paris, France", 48.86, 2.35],
  ["Berlin, Germany", 52.52, 13.4],
  ["Boston, US", 42.36, -71.06],
  ["Denver, US", 39.74, -104.99],
];

/** Map views: [[west, south], [east, north]] boxes the projection is fitted to. */
export const MAP_VIEWS = {
  na: { label: "North America", box: [[-125, 18], [-58, 56]] },
  eu: { label: "Europe", box: [[-12, 33], [32, 60]] },
  world: { label: "World", box: [[-170, -50], [170, 72]] },
} as const;
export type MapView = keyof typeof MAP_VIEWS;

export const STATUS_COLOUR: Record<string, string> = { Booked: "#00a05a", Planned: "#0a5cff", Considering: "#ffb400", Done: "#9aa1aa" };

export interface DevicePin {
  lat: number;
  lon: number;
  names: string[];
}

/**
 * Where to label devices on the map. A device booked for an event that hasn't ended is shown at that
 * event; otherwise at its storage place (Toronto if unknown). Devices at the same spot share one label.
 */
export function devicePins(devices: readonly Device[], conferences: readonly Conference[], show: ReadonlySet<DeviceType>, today: ISODate): DevicePin[] {
  const byId = new Map(conferences.map((c) => [c.id, c]));
  const groups = new Map<string, DevicePin>();
  for (const d of devices) {
    if (!show.has(d.type)) continue;
    const c = d.bookedForId ? byId.get(d.bookedForId) : undefined;
    let key: string, lat: number | undefined, lon: number | undefined;
    if (c && c.end >= today) {
      key = `c:${c.id}`;
      lat = c.lat;
      lon = c.lon;
    } else {
      const place = PLACES.find((p) => p[0] === (d.place || "Trexo (Toronto)"));
      key = `p:${place?.[0] ?? d.place}`;
      lat = place?.[1];
      lon = place?.[2];
    }
    if (lat == null || lon == null) continue;
    const g = groups.get(key) ?? { lat, lon, names: [] };
    g.names.push(d.name);
    groups.set(key, g);
  }
  return [...groups.values()];
}
