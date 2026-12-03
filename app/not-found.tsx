import Link from "next/link";
export default function NotFound() {
  return (<><h1>Not found</h1><p className="sub">That record isn’t in the base.</p><Link href="/">Back to the overview</Link></>);
}
