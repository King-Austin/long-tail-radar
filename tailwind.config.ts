import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#f4efe6",
        cream: "#fbf7ef",
        ink: "#14110f",
        taupe: "#6b6055",
        sand: "#d6cdb8",
        forest: {
          DEFAULT: "#0f3d2e",
          light: "#1f6a4a",
        },
        gold: {
          DEFAULT: "#c89a2a",
          dark: "#b08923",
          light: "#e6c764",
        },
        ember: "#ea580c",
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-instrument)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
