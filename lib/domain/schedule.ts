import { addDays, daysBetween } from "./dates";
import { CONFERENCE_TASKS, OPPORTUNITY_TASKS, PROMO_SCHEDULE, ROADSHOW_TASKS, ORDER_PATHS } from "./templates";
import type { Conference, Department, ISODate, Task } from "./types";

/** Date for an offset: negative/zero counts from the start, positive from the end. */
export function offsetDate(c: Pick<Conference, "start" | "end">, offset: number): ISODate {
  return offset <= 0 ? addDays(c.start, offset) : addDays(c.end || c.start, offset);
}

export interface PlannedTask {
  title: string;
  due: ISODate;
  category: Department;
  offset: number;
}

/** The standard checklist for an event, picked by its kind. */
export function taskTemplateFor(c: Conference): PlannedTask[] {
  const t = c.kind === "Roadshow" ? ROADSHOW_TASKS : c.kind === "Opportunity" ? OPPORTUNITY_TASKS : CONFERENCE_TASKS;
  return t.map(([offset, title, category]) => ({ title, category, offset, due: offsetDate(c, offset) }));
}

/** T-minus in days from the event start (negative before the show). Matches the Airtable formula. */
export function tMinus(task: Pick<Task, "due">, c: Pick<Conference, "start">): number | null {
  return task.due ? daysBetween(c.start, task.due) : null;
}

export interface PromoStep {
  offset: number;
  label: string;
  date: ISODate;
  sent: boolean;
  state: "sent" | "late" | "soon" | "later";
}

export function promoSchedule(c: Conference, sentOffsets: ReadonlySet<number>, today: ISODate): PromoStep[] {
  return PROMO_SCHEDULE.map(([offset, label]) => {
    const date = addDays(c.start, offset);
    const sent = sentOffsets.has(offset);
    const state = sent ? "sent" : date < today ? "late" : date <= addDays(today, 14) ? "soon" : "later";
    return { offset, label, date, sent, state };
  });
}

export interface OrderProgress {
  steps: { name: string; done: boolean }[];
  done: number;
  total: number;
  next?: string;
}

/** Progress for an order path from the NAMES of completed steps. Unknown names are ignored. */
export function orderProgress(path: string, completed: readonly string[]): OrderProgress {
  const req = ORDER_PATHS[path] ?? [];
  const set = new Set(completed);
  const steps = req.map((name) => ({ name, done: set.has(name) }));
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: req.length, next: steps.find((s) => !s.done)?.name };
}
