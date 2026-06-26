"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import type { OpenedSticker, OpenPackResult, Rarity } from "@avalon/types";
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
import { Button } from "./ui";

const CONFETTI = ["var(--accent)", "#f6d98a", "var(--teal)", "var(--rar-epic)", "var(--rar-rare)"];

/**
 * Overlay de apertura de sobre estilo Avalon: revelado uno a uno con flash y
 * partículas en RARE+, y resumen final con confeti.
 */
export function PackOpening({
  result,
  onClose,
}: {
  result: OpenPackResult;
  onClose: () => void;
}) {
  const items = result.items;
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);

  const current = items[index];
  const isLast = index >= items.length - 1;

  function next() {
    if (isLast) setDone(true);
    else setIndex((i) => i + 1);
  }

  const glow = current
    ? `radial-gradient(900px 600px at 50% 40%, color-mix(in srgb, ${rarityColor(current.rarity)} 18%, transparent), var(--bg) 70%)`
    : "var(--bg)";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden backdrop-blur-md"
      style={{ background: glow }}
    >
      <button
        onClick={onClose}
        className="absolute right-6 top-6 z-10 flex h-10 w-10 items-center justify-center rounded-full"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M6 6l12 12M18 6L6 18" stroke="var(--text)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>

      {!done ? (
        <div className="w-full text-center">
          {/* Flash por revelado */}
          <div
            key={`flash-${index}`}
            className="av-flash pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 45%, color-mix(in srgb, ${rarityColor(current.rarity)} 30%, transparent), transparent 60%)`,
            }}
          />
          <div className="mb-6 text-xs uppercase tracking-[2px] text-faint">
            Estampilla {index + 1} de {items.length}
          </div>
          <div key={`rev-${index}`} className="av-reveal-in inline-block" onClick={next}>
            <RevealCard item={current} />
          </div>

          {/* Dots */}
          <div className="mt-7 flex justify-center gap-1.5">
            {items.map((it, i) => (
              <span
                key={it.userStickerId}
                className="h-2 w-2 rounded-full transition-all"
                style={{
                  background:
                    i <= index ? rarityColor(it.rarity) : "var(--border-2)",
                }}
              />
            ))}
          </div>

          <div className="mt-7">
            <Button onClick={next}>{isLast ? "Ver resumen" : "Siguiente"}</Button>
          </div>
        </div>
      ) : (
        <Summary items={items} result={result} onClose={onClose} />
      )}
    </div>
  );
}

function RevealCard({ item }: { item: OpenedSticker }) {
  const color = rarityColor(item.rarity);
  return (
    <div
      className="relative w-[280px] rounded-[20px] p-[2px]"
      style={{ background: rarityFrame(item.rarity), boxShadow: rarityGlow(item.rarity, true) }}
    >
      <div className="relative overflow-hidden rounded-[18px]" style={{ background: "var(--surface)" }}>
        <div
          className="relative flex aspect-[3/4] items-center justify-center"
          style={{ background: rarityArt(item.rarity) }}
        >
          {isFoil(item.rarity) && (
            <div className="av-holo pointer-events-none absolute inset-0" style={{ background: FOIL_OVERLAY }} />
          )}
          <Image src={item.imageUrl} alt={item.name} fill sizes="280px" className="object-cover" />
          <div
            className="absolute left-3 top-3 z-[3] rounded-md px-2 py-0.5 text-[11px] text-muted backdrop-blur-sm"
            style={{ background: "color-mix(in srgb, var(--bg) 60%, transparent)" }}
          >
            #{String(item.number).padStart(3, "0")}
          </div>
        </div>
        <div
          className="flex items-center justify-between px-4 py-3.5"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <span className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color }}>
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
            {rarityLabel(item.rarity)}
          </span>
          {item.isNew && (
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
              style={{ color: "var(--teal)", background: "var(--teal-soft)", border: "1px solid var(--teal-border)" }}
            >
              ¡NUEVA!
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Summary({
  items,
  result,
  onClose,
}: {
  items: OpenedSticker[];
  result: OpenPackResult;
  onClose: () => void;
}) {
  const confetti = useMemo(
    () =>
      Array.from({ length: 36 }).map((_, i) => ({
        left: `${(Math.random() * 100).toFixed(1)}%`,
        color: CONFETTI[i % CONFETTI.length],
        dur: `${(1.6 + Math.random() * 1.4).toFixed(2)}s`,
        delay: `${(Math.random() * 0.6).toFixed(2)}s`,
      })),
    [],
  );

  return (
    <div className="text-center">
      {confetti.map((c, i) => (
        <span
          key={i}
          className="av-rise absolute top-full w-2 rounded-sm"
          style={{ left: c.left, height: 14, background: c.color, animationDuration: c.dur, animationDelay: c.delay }}
        />
      ))}
      <div className="font-display text-3xl text-text">Sobre completo</div>
      <div className="mt-1.5 text-[13px] text-muted">
        {items.length} estampillas añadidas a tu colección
        {result.pityTriggered && " · ✨ garantía de rareza"}
      </div>
      <div className="my-7 flex flex-wrap justify-center gap-3">
        {items.map((p) => (
          <div
            key={p.userStickerId}
            className="w-24 rounded-xl p-[1.5px]"
            style={{ background: rarityFrame(p.rarity), boxShadow: rarityGlow(p.rarity) }}
          >
            <div className="overflow-hidden rounded-[10.5px]" style={{ background: "var(--surface)" }}>
              <div className="relative flex aspect-[3/4] items-center justify-center" style={{ background: rarityArt(p.rarity) }}>
                {isFoil(p.rarity) && (
                  <div className="av-holo pointer-events-none absolute inset-0" style={{ background: FOIL_OVERLAY }} />
                )}
                <Image src={p.imageUrl} alt={p.name} fill sizes="96px" className="object-cover" />
              </div>
            </div>
          </div>
        ))}
      </div>
      <Button onClick={onClose}>Ver colección</Button>
    </div>
  );
}
