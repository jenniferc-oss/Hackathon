// Country flags drawn as SVG so they look the same on every computer (ported from the prototype).
import { COUNTRY_TBC, countryName, type CountryCode } from "@/lib/domain/countries";

const stripes = (n: number, h: number, col: string, alt: string) =>
  Array.from({ length: n }, (_, i) => <rect key={`s${i}`} y={(i * h) / n} width="30" height={h / n + 0.05} fill={i % 2 ? alt : col} />);
const v3 = (a: string, b: string, c: string) => [
  <rect key="a" width="10" height="20" fill={a} />, <rect key="b" x="10" width="10" height="20" fill={b} />, <rect key="c" x="20" width="10" height="20" fill={c} />,
];

const FLAGS: Record<CountryCode, React.ReactNode> = {
  US: [
    ...stripes(13, 20, "#b22234", "#fff"),
    <rect key="u" width="13" height="10.77" fill="#3c3b6e" />,
    ...Array.from({ length: 12 }, (_, i) => <circle key={`d${i}`} cx={1.8 + (i % 4) * 3.1} cy={1.9 + Math.floor(i / 4) * 3.4} r=".55" fill="#fff" />),
  ],
  CA: [
    <rect key="w" width="30" height="20" fill="#fff" />, <rect key="l" width="7.5" height="20" fill="#d52b1e" />, <rect key="r" x="22.5" width="7.5" height="20" fill="#d52b1e" />,
    <path key="m" d="M15 3.6l1.1 2.1 1.5-.6-.5 3.4 1.9-1.8.5 1.3 2-.4-.8 2.3 1 .6-3.3 2.6.4 1.3-3.3-.4V16.7h-1v-2.8l-3.3.4.4-1.3-3.3-2.6 1-.6-.8-2.3 2 .4.5-1.3 1.9 1.8-.5-3.4 1.5.6z" fill="#d52b1e" />,
  ],
  MX: [...v3("#006847", "#fff", "#ce1126"), <circle key="e" cx="15" cy="10" r="2.2" fill="#8c5a2b" />, <circle key="f" cx="15" cy="10" r="1.1" fill="#6a8f3a" />],
  GR: [
    ...stripes(9, 20, "#0d5eaf", "#fff"),
    <rect key="c" width="11.1" height="11.1" fill="#0d5eaf" />, <rect key="v" x="4.45" width="2.2" height="11.1" fill="#fff" />, <rect key="h" y="4.45" width="11.1" height="2.2" fill="#fff" />,
  ],
  IE: v3("#169b62", "#fff", "#ff883e"),
  FR: v3("#0055a4", "#fff", "#ef4135"),
  DE: [<rect key="a" width="30" height="6.67" fill="#000" />, <rect key="b" y="6.67" width="30" height="6.67" fill="#dd0000" />, <rect key="c" y="13.33" width="30" height="6.67" fill="#ffce00" />],
  GB: [
    <rect key="b" width="30" height="20" fill="#012169" />,
    <path key="x1" d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />, <path key="x2" d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" />,
    <path key="p1" d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" />, <path key="p2" d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" />,
  ],
  JP: [<rect key="w" width="30" height="20" fill="#fff" />, <circle key="s" cx="15" cy="10" r="6" fill="#bc002d" />],
  EU: [
    <rect key="b" width="30" height="20" fill="#003399" />,
    ...Array.from({ length: 12 }, (_, i) => <circle key={`s${i}`} cx={15 + 5.4 * Math.sin((i * Math.PI) / 6)} cy={10 - 5.4 * Math.cos((i * Math.PI) / 6)} r=".8" fill="#ffcc00" />),
  ],
};

export function Flag({ code, h = 13 }: { code: CountryCode | ""; h?: number }) {
  const label = code ? countryName(code) : "Country not set";
  return (
    <svg className="flag" viewBox="0 0 30 20" width={Math.round(h * 1.5)} height={h} role="img" aria-label={label}>
      <title>{label}</title>
      {code ? FLAGS[code] : [<rect key="g" width="30" height="20" fill="#c9ced6" />, <path key="p" d="M11 10h8M15 6v8" stroke="#fff" strokeWidth="1.4" />]}
    </svg>
  );
}

export function CountryTag({ code }: { code: CountryCode | "" }) {
  return (
    <span className="ctry">
      <Flag code={code} />
      {code ? countryName(code) : COUNTRY_TBC}
    </span>
  );
}
