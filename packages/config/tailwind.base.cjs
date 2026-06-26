/**
 * Preset base de TailwindCSS para Avalon.
 * Define la paleta de rarezas y el tema oscuro por defecto.
 * Las apps lo importan vía `presets: [require("@avalon/config/tailwind.base.cjs")]`.
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Colores por rareza (usados por StickerCard y badges)
        rarity: {
          common: "#9ca3af", // gris
          rare: "#3b82f6", // azul
          epic: "#a855f7", // púrpura
          legendary: "#f59e0b", // dorado
          special: "#ec4899", // foil / holográfico (base)
        },
      },
      boxShadow: {
        "glow-rare": "0 0 12px 0 rgba(59,130,246,0.5)",
        "glow-epic": "0 0 16px 2px rgba(168,85,247,0.55)",
        "glow-legendary": "0 0 22px 4px rgba(245,158,11,0.6)",
        "glow-special": "0 0 26px 6px rgba(236,72,153,0.65)",
      },
    },
  },
  plugins: [],
};
