"use server";
import { revalidatePath } from "next/cache";
import { updateRecord } from "@/lib/airtable/client";
import { writesEnabled } from "@/lib/data";

// The only write the first version allows: ticking a task done or not done.
// Claims, clearances and literature are RA-owned and never written from this app.
export async function setTaskDone(id: string, done: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!writesEnabled()) return { ok: false, error: "Writes are off (sample data, or AIRTABLE_WRITES is not 1)." };
  if (typeof id !== "string" || typeof done !== "boolean") return { ok: false, error: "Bad input" };
  try {
    await updateRecord("tasks", id, { done });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Update failed" };
  }
}
