import { ConsentView } from "./view";

export const dynamic = "force-dynamic";

export default async function Consent({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  return <ConsentView sp={await searchParams} />;
}
