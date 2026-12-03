import { DemosView } from "./view";

export const dynamic = "force-dynamic";

export default async function Demos({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  return <DemosView sp={await searchParams} />;
}
