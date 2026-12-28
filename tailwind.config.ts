import type { Config } from "tailwindcss";
import { serptrixTheme } from "./design-system/tailwind.serptrix";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      ...(serptrixTheme as unknown as Record<string, unknown>),
      screens: { xs: "480px" },
    },
  },
  plugins: [],
};

export default config;
