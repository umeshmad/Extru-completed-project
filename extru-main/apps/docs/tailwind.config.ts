import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "oklch(0.12 0.01 250)",
        fg: "oklch(0.98 0.01 250)",
        card: "oklch(0.18 0.01 250 / 0.5)",
        primary: "oklch(0.70 0.15 250)",
        accent: "oklch(0.60 0.20 300)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
