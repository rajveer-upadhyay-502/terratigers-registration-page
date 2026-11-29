import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        terra: {
          bg: "#0b0f17",
          dark: "#070a10",
          card: "#121724",
          cardHover: "#171e2e",
          border: "rgba(255, 255, 255, 0.08)",
          borderHover: "rgba(255, 255, 255, 0.18)",
          brand: "#C97B36", // Official Terra Tigers ochre bronze
          brandHover: "#B86D2B",
          brandLight: "#E08D48",
          brandDark: "#A55F22",
          gold: "#D6904E",
        },
        rally: {
          dark: "#0b0f17",
          darker: "#070a10",
          card: "#121724",
          cardBorder: "rgba(255, 255, 255, 0.08)",
          orange: "#C97B36",
          amber: "#D6904E",
          yellow: "#E5A96A",
          accent: "#C97B36",
        },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
