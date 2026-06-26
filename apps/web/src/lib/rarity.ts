import type { Rarity } from "@avalon/types";

/**
 * Estilos por rareza basados en variables CSS (cambian con el tema) y color-mix,
 * replicando los marcos, glows y foil de los mockups de Avalon.
 * La rareza SPECIAL del dominio se representa visualmente como "Foil".
 */

const VAR: Record<Rarity, string> = {
  COMMON: "var(--rar-common)",
  RARE: "var(--rar-rare)",
  EPIC: "var(--rar-epic)",
  LEGENDARY: "var(--rar-legendary)",
  SPECIAL: "var(--rar-foil)",
};

const LABEL: Record<Rarity, string> = {
  COMMON: "Común",
  RARE: "Rara",
  EPIC: "Épica",
  LEGENDARY: "Legendaria",
  SPECIAL: "Foil",
};

// Profundidad del glow por rareza (porcentaje de opacidad del color).
const GLOW_PCT: Record<Rarity, number> = {
  COMMON: 16,
  RARE: 26,
  EPIC: 32,
  LEGENDARY: 40,
  SPECIAL: 40,
};

export function rarityLabel(r: Rarity): string {
  return LABEL[r];
}

export function rarityColor(r: Rarity): string {
  return VAR[r];
}

export function isFoil(r: Rarity): boolean {
  return r === "SPECIAL";
}

/** Marco (borde con degradado) de la tarjeta. */
export function rarityFrame(r: Rarity, owned = true): string {
  if (!owned) return "var(--frame-empty)";
  const c = VAR[r];
  return `linear-gradient(150deg, color-mix(in srgb, ${c} 55%, transparent), color-mix(in srgb, ${c} 12%, transparent) 55%, var(--frame-tail))`;
}

/** Sombra/glow de la tarjeta. */
export function rarityGlow(r: Rarity, big = false, owned = true): string {
  if (!owned) return "0 2px 10px var(--card-shadow)";
  const c = VAR[r];
  return `0 4px 18px var(--card-shadow), 0 0 ${big ? 34 : 18}px color-mix(in srgb, ${c} ${GLOW_PCT[r]}%, transparent)`;
}

/** Fondo de la ilustración (con tinte por rareza si se posee). */
export function rarityArt(r: Rarity, owned = true): string {
  if (!owned) return "var(--card-art-empty)";
  const c = VAR[r];
  return `radial-gradient(120% 90% at 50% 18%, color-mix(in srgb, ${c} 20%, transparent), transparent 60%), var(--card-art-base)`;
}

/** Overlay holográfico para foil. */
export const FOIL_OVERLAY = "var(--foil-overlay)";
