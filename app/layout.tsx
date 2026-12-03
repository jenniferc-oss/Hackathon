import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { Nav } from "./nav";
import { dataSource, writesEnabled } from "@/lib/data";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "800"], variable: "--font-figtree" });

export const metadata: Metadata = { title: "Conference Command Center", description: "Conference, roadshow and booth operations" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const src = dataSource();
  return (
    <html lang="en" className={figtree.variable}>
      <body>
        <div className="app">
          <Nav mode={src === "airtable" ? (writesEnabled() ? "Airtable (live, writes on)" : "Airtable (live, read only)") : "Sample data (synthetic)"} />
          <main>
            {src === "sample" && <div className="banner">Showing synthetic sample data. Set DATA_SOURCE=airtable to read the base.</div>}
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
