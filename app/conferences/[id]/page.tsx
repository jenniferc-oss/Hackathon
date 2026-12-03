import { ConferencePageView } from "./view";

export const dynamic = "force-dynamic";

export default async function ConferencePage({ params }: { params: Promise<{ id: string }> }) {
  return <ConferencePageView id={(await params).id} />;
}
