// Booth triage aid. NOT a clinical tool: it only decides whether to offer a demo slot today,
// flag it for the on-site clinician, or decline politely. It stores nothing.
export const AGE_BANDS = ["Under 2", "2–5", "6–10", "11–17", "18+"] as const;

export interface ScreenerQuestion {
  key: string;
  text: string;
  options: readonly string[];
  /** The answer that rules out a demo today. */
  bad?: string;
}

export const SCREENER_QUESTIONS: readonly ScreenerQuestion[] = [
  { key: "age", text: "Age of the child who would try the device", options: AGE_BANDS },
  { key: "size", text: "Within the device’s height and weight range (per the current IFU)?", options: ["Yes", "No", "Not sure"], bad: "No" },
  { key: "stand", text: "Tolerates supported standing (e.g. in a stander) for 20+ minutes?", options: ["Yes", "No", "Not sure"], bad: "No" },
  { key: "contr", text: "Fixed hip or knee contractures that prevent upright standing?", options: ["No", "Yes", "Not sure"], bad: "Yes" },
  { key: "surg", text: "Lower-limb surgery, fracture or injections in the last 3 months?", options: ["No", "Yes", "Not sure"], bad: "Yes" },
  { key: "hip", text: "Hip instability flagged by their clinician?", options: ["No", "Yes", "Not sure"], bad: "Yes" },
  { key: "seiz", text: "Uncontrolled seizures?", options: ["No", "Yes", "Not sure"], bad: "Yes" },
  { key: "skin", text: "Open wounds or skin breakdown where straps would sit?", options: ["No", "Yes", "Not sure"], bad: "Yes" },
  { key: "guard", text: "Parent or guardian present and agrees to the demo?", options: ["Yes", "No"], bad: "No" },
];

export type Verdict =
  | { kind: "decline"; title: string; action: string }
  | { kind: "review"; title: string; action: string; screening: "Clinician review" }
  | { kind: "eligible"; title: string; action: string; screening: "Likely eligible" };

/** null until every question is answered. Same rules as the prototype. */
export function screenerVerdict(a: Readonly<Record<string, string | undefined>>): Verdict | null {
  if (SCREENER_QUESTIONS.some((q) => !a[q.key])) return null;
  if (SCREENER_QUESTIONS.some((q) => q.bad && a[q.key] === q.bad) || a.age === "18+")
    return { kind: "decline", title: "Not suitable for a demo today", action: "Thank the family, offer the brochure, and suggest they talk to their treating clinician." };
  if (SCREENER_QUESTIONS.some((q) => a[q.key] === "Not sure") || a.age === "Under 2")
    return { kind: "review", title: "Clinician review at the booth", action: "Book a slot and flag it so the on-site clinician checks suitability before the demo.", screening: "Clinician review" };
  return { kind: "eligible", title: "Likely eligible — book a demo", action: "Book the next open slot.", screening: "Likely eligible" };
}
