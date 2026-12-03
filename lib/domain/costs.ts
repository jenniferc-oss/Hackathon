// Event costs, country and year: ported from the prototype's "costs, conversion and ROI by country".
import { confRegion } from "./logistics";
import type { Conference, Expense, ExpenseCategory } from "./types";

/** Category groups used for the cost summary tiles and the all-events table. */
export const COST_GROUPS: readonly (readonly [string, readonly ExpenseCategory[]])[] = [
  ["Travel", ["Flights", "Hotels", "Meals & per diem", "Cabs & ground transport"]],
  ["Event fees & booth", ["Registration & booth fee", "Booth build, furniture & AV"]],
  ["Shipping, print & devices", ["Shipping & freight", "Printing & swag", "Device & demo costs"]],
  ["Other", ["Other"]],
];

export function expensesFor(c: Pick<Conference, "id">, expenses: readonly Expense[]): Expense[] {
  return expenses.filter((x) => x.conferenceId === c.id);
}

/** Cost entered on the event record itself (the five legacy cost fields). */
export function legacyCost(c: Conference): number {
  return [c.costRegistration, c.costBooth, c.costTravel, c.costShipping, c.costPrint].reduce<number>((s, v) => s + (v ?? 0), 0);
}

/** Itemised lines win: once an event has any expense line, only the lines count. */
export function costOf(c: Conference, expenses: readonly Expense[]): number {
  const lines = expensesFor(c, expenses);
  return lines.length ? lines.reduce((s, x) => s + (x.amount || 0), 0) : legacyCost(c);
}

export function groupSum(c: Conference, expenses: readonly Expense[], cats: readonly ExpenseCategory[]): number {
  return expensesFor(c, expenses).filter((x) => cats.includes(x.category)).reduce((s, x) => s + (x.amount || 0), 0);
}

/** Line total: the entered amount, or people × units × unit cost (missing people/units count as 1). */
export function lineAmount(x: Pick<Expense, "people" | "units" | "unitCost"> & { amount?: number | null }): number {
  if (x.amount != null && !Number.isNaN(x.amount)) return x.amount;
  return (x.people || 1) * (x.units || 1) * (x.unitCost || 0);
}

/** Country for ROI grouping: the event's own value, else derived from its regulatory region / city. */
export function countryOf(c: Conference): string {
  if (c.country) return c.country;
  const r = confRegion(c);
  if (r === "United States (FDA)") return "USA";
  if (r === "Canada (Health Canada)") return "Canada";
  if (r.startsWith("United Kingdom")) return "United Kingdom";
  if (r.startsWith("Mexico")) return "Mexico";
  if (r.startsWith("European")) return (c.city.split(",").pop() ?? "").trim() || "Europe";
  return "Not set";
}

export const yearOf = (c: Pick<Conference, "start">) => (c.start ?? "").slice(0, 4);

export interface TripInput {
  people: number;
  nights: number;
  days: number;
  flight: number; // per person, return
  hotel: number; // per room per night
  rooms: number; // rooms per person (1 = own room, 0.5 = sharing)
  meals: number; // per person per day
  cab: number; // team total per day
  transfers: number; // total
}

export interface TripLine {
  category: ExpenseCategory;
  description: string;
  people?: number;
  units?: number;
  unitCost?: number;
  amount: number;
}

/** Trip budget calculator: estimate travel lines for an event. Lines with no cost are left out. */
export function tripBudget(t: TripInput): TripLine[] {
  const P = Math.max(1, Math.floor(t.people || 1));
  const out: TripLine[] = [];
  const add = (l: TripLine) => {
    if (l.amount > 0) out.push({ ...l, amount: Math.round(l.amount) });
  };
  add({ category: "Flights", description: `Return flights × ${P}`, people: P, units: 1, unitCost: t.flight, amount: P * t.flight });
  add({ category: "Hotels", description: `${t.rooms * P} room(s) × ${t.nights} nights`, people: P, units: t.nights, unitCost: t.hotel * t.rooms, amount: P * t.rooms * t.nights * t.hotel });
  add({ category: "Meals & per diem", description: `Meals for ${P} × ${t.days} days`, people: P, units: t.days, unitCost: t.meals, amount: P * t.days * t.meals });
  add({ category: "Cabs & ground transport", description: `Cabs × ${t.days} days`, units: t.days, unitCost: t.cab, amount: t.days * t.cab });
  add({ category: "Cabs & ground transport", description: "Airport transfers", amount: t.transfers });
  return out;
}
