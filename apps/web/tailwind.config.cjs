/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{ts,tsx}",
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Colores semánticos → variables CSS (cambian con el tema).
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        "surface-3": "var(--surface-3)",
        text: "var(--text)",
        muted: "var(--muted)",
        faint: "var(--faint)",
        faintest: "var(--faintest)",
        accent: "var(--accent)",
        "accent-deep": "var(--accent-deep)",
        "on-accent": "var(--on-accent)",
        teal: "var(--teal)",
        line: "var(--border)",
        "line-2": "var(--border-2)",
        rarity: {
          common: "var(--rar-common)",
          rare: "var(--rar-rare)",
          epic: "var(--rar-epic)",
          legendary: "var(--rar-legendary)",
          foil: "var(--rar-foil)",
        },
      },
      fontFamily: {
        display: ["var(--font-marcellus)", "serif"],
        sans: ["var(--font-sora)", "sans-serif"],
      },
      boxShadow: {
        sm: "var(--sh-sm)",
        md: "var(--sh-md)",
        lg: "var(--sh-lg)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
