import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { Nav } from "./nav";
import { cookies } from "next/headers";
import { dataSource, getDataset, writesEnabled } from "@/lib/data";
import { alerts } from "@/lib/domain/alerts";
import { todayIn } from "@/lib/domain/dates";
import { asDept, DEPT_COOKIE } from "@/lib/domain/departments";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "800"], variable: "--font-figtree" });

export const metadata: Metadata = { title: "Conference Command Center", description: "Conference, roadshow and booth operations" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const src = dataSource();
  const dept = asDept(decodeURIComponent((await cookies()).get(DEPT_COOKIE)?.value ?? ""));
  const due = alerts(await getDataset(), todayIn()).filter((a) => !dept || a.dept === dept).length;
  return (
    <html lang="en" className={figtree.variable}>
      <body>
        <div className="app">
          <Nav dept={dept} alertCount={due} mode={src === "airtable" ? (writesEnabled() ? "Airtable (live, writes on)" : "Airtable (live, read only)") : "Sample data (synthetic)"} />
          <main>
            {src === "sample" && <div className="banner">Showing synthetic sample data. Set DATA_SOURCE=airtable to read the base.</div>}
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
