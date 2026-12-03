import { ClaimsView } from "./view";

export const dynamic = "force-dynamic";

export default async function Claims({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  return <ClaimsView sp={await searchParams} />;
}
