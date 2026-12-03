"use client";
import { useData } from "./data-provider";

/** Marks one promo step sent or not sent (saved in this browser). */
export function PromoToggle({ conferenceId, offset, sent, children, className, style, title }: { conferenceId: string; offset: number; sent: boolean; children: React.ReactNode; className?: string; style?: React.CSSProperties; title?: string }) {
  const { d, save } = useData();
  const id = `${conferenceId}|${offset}`;
  return (
    <button
      type="button"
      className={className}
      style={{ cursor: "pointer", font: "inherit", minHeight: 0, ...style }}
      title={title}
      aria-pressed={sent}
      onClick={() => {
        const cur = d.promoSends.find((p) => p.id === id || (p.conferenceId === conferenceId && p.offset === offset));
        save("promoSends", { ...(cur ?? {}), id: cur?.id ?? id, conferenceId, offset, sent: !sent });
      }}
    >
      {children}
    </button>
  );
}
