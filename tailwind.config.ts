import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#f1f5f9",
        surface: "#ffffff",
        border: "#e2e8f0",
        navy: {
          950: "#0f172a",
          900: "#1e293b",
          800: "#1e3a8a",
        },
        brand: {
          DEFAULT: "#2563eb",
          dark: "#1d4ed8",
          cyan: "#0284c7",
        },
        success: "#16a34a",
        warning: "#d97706",
        muted: "#475569",
      },
      boxShadow: {
        card: "0 4px 6px -1px rgba(15, 23, 42, 0.05), 0 2px 4px -2px rgba(15, 23, 42, 0.05)",
        elevated: "0 10px 15px -3px rgba(15, 23, 42, 0.08), 0 4px 6px -4px rgba(15, 23, 42, 0.08)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      keyframes: {
        spin_slow: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        progressBar: {
          "0%": { width: "0%" },
          "100%": { width: "100%" },
        },
        scanline: {
          "0%, 100%": { top: "6%" },
          "50%": { top: "94%" },
        },
      },
      animation: {
        fadeIn: "fadeIn 0.25s ease-out",
        progressBar: "progressBar 1s ease-in-out",
      },
    },
  },
  plugins: [],
};

export default config;
