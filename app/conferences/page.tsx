import { ConferencesView } from "./view";

export const dynamic = "force-dynamic";

export default async function Conferences({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  return <ConferencesView sp={await searchParams} />;
}
