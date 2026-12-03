"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (<><h1>Couldn’t load the data</h1><p className="note warn">{error.message.startsWith("Airtable") || error.message.includes("AIRTABLE") ? error.message : "Something went wrong reading the base."}</p><button onClick={reset}>Try again</button></>);
}
