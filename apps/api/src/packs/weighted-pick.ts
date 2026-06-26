/**
 * Selección ponderada: elige un elemento con probabilidad proporcional a su peso.
 * Función pura (se inyecta el RNG) para poder testearla de forma determinista.
 */
export function weightedPick<T extends { weight: number }>(
  candidates: T[],
  rng: () => number = Math.random,
): T {
  if (candidates.length === 0) {
    throw new Error("weightedPick: no hay candidatas");
  }
  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight <= 0) {
    // Sin pesos válidos: elección uniforme.
    return candidates[Math.floor(rng() * candidates.length)];
  }
  let roll = rng() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll < 0) return c;
  }
  // Borde por redondeo: devolver la última.
  return candidates[candidates.length - 1];
}
