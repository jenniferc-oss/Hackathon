import { addDays } from "./dates";
import type { ISODate, Task } from "./types";

export interface PersonDigest {
  person: string;
  tasks: (Task & { overdue: boolean })[];
}

/** Open tasks per person due within `days` (overdue included), earliest first. */
export function tasksByPerson(tasks: readonly Task[], team: readonly string[], today: ISODate, days = 14): PersonDigest[] {
  const horizon = addDays(today, days);
  const people = [...team];
  for (const t of tasks) if (t.owner && !people.includes(t.owner)) people.push(t.owner);
  const rows = people.map((person) => ({
    person,
    tasks: tasks
      .filter((t) => !t.done && t.owner === person && t.due && t.due <= horizon)
      .sort((a, b) => (a.due! < b.due! ? -1 : 1))
      .map((t) => ({ ...t, overdue: t.due! < today })),
  }));
  const unassigned = tasks.filter((t) => !t.done && !t.owner && t.due && t.due <= horizon);
  if (unassigned.length)
    rows.push({ person: "Unassigned", tasks: unassigned.map((t) => ({ ...t, overdue: t.due! < today })) });
  return rows;
}
