import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { cookies } from "next/headers";
import { Nav } from "./nav";
import { DataProvider } from "./data-provider";
import { EditBanner } from "./edit-banner";
import { GlobalSearch } from "./global-search";
import { Copilot } from "./copilot";
import { dataSource, getDataset, writesEnabled, writesOffReason } from "@/lib/data";
import { asDept, DEPT_COOKIE } from "@/lib/domain/departments";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "800"], variable: "--font-figtree" });

export const metadata: Metadata = { title: "Conference Command Center", description: "Conference, roadshow and booth operations" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const src = dataSource();
  const writes = writesEnabled();
  const dept = asDept(decodeURIComponent((await cookies()).get(DEPT_COOKIE)?.value ?? ""));
  const base = await getDataset();
  return (
    <html lang="en" className={figtree.variable}>
      <body>
        <DataProvider base={base} source={src} writes={writes} offReason={writesOffReason()}>
          <div className="app">
            <Nav dept={dept} mode={src === "airtable" ? (writes ? "Airtable (live, writes on)" : "Airtable (live, read only)") : "Sample data (synthetic)"} />
            <main>
              <EditBanner />
              {children}
            </main>
          </div>
          <GlobalSearch />
          <Copilot dept={dept} />
        </DataProvider>
      </body>
    </html>
  );
}
