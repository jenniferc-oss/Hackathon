# Conference Command Center

A Next.js front end for running a med-device events season: conferences, T-minus task lists, promo
schedule, booth kit and shipping, demo devices, booth demo bookings, leads, order readiness, and the
regulatory claims pack. Airtable is the database; the app reads it server-side.

## Run it

```bash
npm install
cp .env.example .env.local   # leave DATA_SOURCE=sample to use synthetic data
npm run dev                  # http://localhost:3000
npm test                     # domain logic, mappers, PHI-boundary and repo-hygiene tests
```

To read the live base set `DATA_SOURCE=airtable`, `AIRTABLE_TOKEN` and `AIRTABLE_BASE_ID` in `.env.local`.
Reads are cached for 60 s and throttled to Airtable's 5 requests/second.

## Layout

| Path | What it holds |
|---|---|
| `lib/domain/` | Pure, tested business rules: task templates and T-minus, promo schedule, booth kit, region inference, destination checklist, THEO/TRO device rule, device clashes, claims-pack assembly, itemised event costs and the trip budget calculator, impact and ROI (by event, by country, and a world map over time), demo grid, booth screener, alerts |
| `lib/airtable/` | Table and field ids (`schema.ts`), record → domain mappers (`map.ts`), the server-only REST client (`client.ts`) |
| `lib/data/` | `getDataset()` switches between Airtable and the synthetic sample |
| `app/` | One route per module; all pages are server components except the screener and task checkboxes |
| `tests/` | Vitest suites |

## Rules built into the code

- **No PHI.** The app stores and shows lead ids, stages and values, never patient names, contact
  details, diagnoses or gait data. Families appear only as reference codes. Free-text notes fields on
  Leads and Order Readiness are never requested from Airtable (`lib/airtable/schema.ts`), and a test
  fails if they are added. Demo bookings hold a reference, age band and screening result only.
- **Token stays on the server.** `lib/airtable/client.ts` imports `server-only`; the browser never sees it.
- **Claims and clearances are RA-owned.** The app displays them and assembles the claims pack; it never
  writes claim wording. Promotional output still goes through the advertising review in the QMS.
- **The booth screener is a triage aid, not a clinical tool.** It decides whether to offer a demo slot,
  flag the on-site clinician, or decline; it stores nothing.
- **Writes are opt-in.** The only write to Airtable is ticking a task done, and only with `AIRTABLE_WRITES=1`.
- **Edits stay in the browser.** Adding, editing and deleting records (and settings) works on top of the sample data or a read-only base, saved in that viewer's `localStorage` (`ccc-edits-v1`). Nobody else sees them; Setup and the banner have a Reset. Forms have no notes fields, families are reference codes only, and text that looks like a phone number, email, date of birth, record number, health or gait detail is refused.

## Known gaps

- The Airtable Conferences table has no *kind* (conference / roadshow / opportunity) or *region* column
  yet, so every row is treated as a conference and the region is inferred from the city.
- Itemised expenses, a country override on events, and the actual sale amount and close date on leads exist in
  the app and the sample data, but not yet as Airtable columns or tables. Against Airtable, costs come from the
  event record and won revenue from the lead's estimated value.
- The trip budget calculator shows estimate lines but cannot save them until expenses are stored.
- Settings (team, demo hours, transit days) are code defaults until a Settings table exists.
- No sign-in or roles yet, and no audit log beyond Airtable's own record history. Add both before
  anyone other than the core team gets write access.
