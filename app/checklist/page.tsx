import { ChecklistView } from "./view";
import { cookies } from "next/headers";
import { DEPT_COOKIE } from "@/lib/domain/departments";

export const dynamic = "force-dynamic";

export default async function Checklist({ searchParams }: { searchParams: Promise<{ dept?: string }> }) {
  return <ChecklistView sp={await searchParams} cookieDept={decodeURIComponent((await cookies()).get(DEPT_COOKIE)?.value ?? "")} />;
}
