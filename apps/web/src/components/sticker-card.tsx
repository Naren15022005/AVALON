import Image from "next/image";
import type { Rarity } from "@avalon/types";
import { cn } from "@/lib/utils";
import {
  FOIL_OVERLAY,
  isFoil,
  rarityArt,
  rarityColor,
  rarityFrame,
  rarityGlow,
  rarityLabel,
} from "@/lib/rarity";

export interface StickerCardProps {
  name: string;
  number: number;
  imageUrl: string;
  rarity: Rarity;
  owned?: boolean;
  ownedCount?: number;
  className?: string;
}

/** Tarjeta de estampilla con marco/glow por rareza y foil holográfico. */
export function StickerCard({
  name,
  number,
  imageUrl,
  rarity,
  owned = true,
  ownedCount = 0,
  className,
}: StickerCardProps) {
  const color = rarityColor(rarity);
  const serie = `#${String(number).padStart(3, "0")}`;

  return (
    <div
      className={cn(
        "av-card group relative cursor-pointer rounded-[15px] p-[1.5px] transition-transform duration-300 hover:-translate-y-1.5",
        className,
      )}
      style={{
        background: rarityFrame(rarity, owned),
        boxShadow: rarityGlow(rarity, false, owned),
      }}
    >
      <div
        className="relative overflow-hidden rounded-[13.5px]"
        style={{ background: "var(--surface)" }}
      >
        {/* Ilustración */}
        <div
          className="relative flex aspect-[3/4] items-center justify-center"
          style={{ background: rarityArt(rarity, owned) }}
        >
          {isFoil(rarity) && owned && (
            <div
              className="av-holo pointer-events-none absolute inset-0"
              style={{ background: FOIL_OVERLAY }}
            />
          )}

          {owned ? (
            <Image
              src={imageUrl}
              alt={name}
              fill
              sizes="(max-width: 768px) 33vw, 200px"
              className="object-cover"
            />
          ) : (
            <div className="relative z-[2] text-center">
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                className="mx-auto mb-1"
              >
                <path
                  d="M12 3l2.2 5.8L20 9l-4.4 3.8L17 18.8 12 15.6 7 18.8l1.4-6L4 9l5.8-.2L12 3z"
                  fill="var(--frame-empty)"
                />
              </svg>
              <div className="font-display text-2xl text-faintest">?</div>
            </div>
          )}

          {/* Número */}
          <div
            className="absolute left-2.5 top-2.5 z-[3] rounded-md px-1.5 py-0.5 text-[10.5px] tabular-nums backdrop-blur-sm"
            style={{ color: "var(--muted)", background: "color-mix(in srgb, var(--bg) 60%, transparent)" }}
          >
            {serie}
          </div>

          {/* Repetidas */}
          {owned && ownedCount > 1 && (
            <div
              className="absolute right-2.5 top-2.5 z-[3] rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
              style={{
                color: "var(--teal)",
                background: "var(--teal-soft)",
                border: "1px solid var(--teal-border)",
              }}
            >
              x{ownedCount}
            </div>
          )}
        </div>

        {/* Pie */}
        <div
          className="flex items-center justify-between px-2.5 py-2.5"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <span
            className="flex items-center gap-1.5 text-[11px] font-medium"
            style={{ color }}
          >
            <span
              className="h-[7px] w-[7px] rounded-[2px]"
              style={{ background: color, boxShadow: `0 0 6px ${color}` }}
            />
            {rarityLabel(rarity)}
          </span>
          <span className="truncate pl-2 font-display text-[11px] text-muted">
            {owned ? name : "???"}
          </span>
        </div>
      </div>
    </div>
  );
}
