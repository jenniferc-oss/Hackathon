import { ShippingView } from "./view";

export const dynamic = "force-dynamic";

export default async function Shipping({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  return <ShippingView sp={await searchParams} />;
}
