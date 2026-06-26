/**
 * Parámetros de la economía de Avalon (centralizados).
 * Todo en enteros: dinero en centavos, moneda en unidad mínima.
 */
export const ECONOMY = {
  /** Precio de 1 Gema en centavos de fiat (compra con dinero real). */
  GEM_PRICE_CENTS: 2,
  /** Valor bruto de 1 Corona en centavos al hacer cashout. */
  CORONA_CASHOUT_CENTS: 1,
  /** Spread del cashout en puntos básicos (1000 = 10%) — sink de la plataforma. */
  CASHOUT_SPREAD_BPS: 1000,
};

/** Calcula el fiat (centavos) a pagar por N Coronas, aplicando el spread. */
export function coronasToFiatCents(amountCoronas: number): number {
  const gross = amountCoronas * ECONOMY.CORONA_CASHOUT_CENTS;
  const afterSpread = gross * (10000 - ECONOMY.CASHOUT_SPREAD_BPS);
  return Math.floor(afterSpread / 10000);
}

/** Calcula el precio en fiat (centavos) de comprar N Gemas. */
export function gemasToFiatCents(gemasAmount: number): number {
  return gemasAmount * ECONOMY.GEM_PRICE_CENTS;
}
