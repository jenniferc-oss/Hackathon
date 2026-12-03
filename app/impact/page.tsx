import { ImpactPageView } from "./view";

export const dynamic = "force-dynamic";

export default async function ImpactPage({ searchParams }: { searchParams: Promise<{ view?: string; year?: string; c?: string }> }) {
  return <ImpactPageView sp={await searchParams} />;
}
