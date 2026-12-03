import { DeptHomeView } from "./view";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { asDept, DEPT_COOKIE } from "@/lib/domain/departments";

export const dynamic = "force-dynamic";

export default async function DeptHome({ searchParams }: { searchParams: Promise<{ me?: string }> }) {
  const dept = asDept(decodeURIComponent((await cookies()).get(DEPT_COOKIE)?.value ?? ""));
  if (!dept) redirect("/");
  return <DeptHomeView sp={await searchParams} cookieDept={dept} />;
}
