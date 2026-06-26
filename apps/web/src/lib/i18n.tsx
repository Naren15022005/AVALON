"use client";

import { createContext, useContext, useState } from "react";

/**
 * Scaffolding de i18n. La UI nace en español; aquí queda la estructura para
 * internacionalizar de forma incremental: se añaden claves al diccionario y se
 * reemplazan textos por `t("clave")`. Para más idiomas, añadir su diccionario.
 *
 * TODO(i18n): extraer progresivamente los textos de los componentes a estas
 * claves y, si se necesita SSR localizado, mover el locale a la URL/cookie.
 */
export type Locale = "es" | "en";

const DICTIONARIES: Record<Locale, Record<string, string>> = {
  es: {
    "nav.discover": "Descubrir",
    "nav.trades": "Intercambios",
    "nav.marketplace": "Marketplace",
    "nav.store": "Tienda",
    "nav.wallet": "Wallet",
    "nav.studio": "Studio",
    "nav.leaderboard": "Ranking",
    "nav.profile": "Perfil",
    "nav.logout": "Salir",
    "common.loading": "Cargando…",
    "wallet.gemas": "Gemas",
    "wallet.coronas": "Coronas",
  },
  en: {
    "nav.discover": "Discover",
    "nav.trades": "Trades",
    "nav.marketplace": "Marketplace",
    "nav.store": "Store",
    "nav.wallet": "Wallet",
    "nav.studio": "Studio",
    "nav.leaderboard": "Leaderboard",
    "nav.profile": "Profile",
    "nav.logout": "Log out",
    "common.loading": "Loading…",
    "wallet.gemas": "Gems",
    "wallet.coronas": "Crowns",
  },
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("es");
  const t = (key: string) => DICTIONARIES[locale][key] ?? key;
  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslations(): I18nContextValue {
  const ctx = useContext(I18nContext);
  // Fallback sin provider: devuelve la clave (no rompe el render).
  if (!ctx) {
    return { locale: "es", setLocale: () => {}, t: (k) => k };
  }
  return ctx;
}
