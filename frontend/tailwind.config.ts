import type { Config } from "tailwindcss";

export default {
  // "class" (não "media"): o toggle de tema do CodeHub controla a classe `dark`
  // na tag <html> via JS (ver src/hooks/useTheme.ts), independente da preferência
  // do sistema operacional — dark mode é o padrão do produto, não uma herança do OS.
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Sora", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        // Paleta própria do CodeHub: base "ink" quase-preta (não o cinza puro
        // genérico de chat) + acento indigo/cyan, usado para CTAs, links e para
        // os badges de similaridade semântica.
        ink: {
          950: "#08090D",
          900: "#0D0F16",
          800: "#141722",
          700: "#1D2230",
          600: "#2A3142",
          500: "#454E63",
          400: "#6B7488",
          300: "#9CA3B5",
          200: "#CBD0DC",
          100: "#E8EAEF",
          50: "#F6F7F9",
        },
        brand: {
          50: "#EEF0FF",
          100: "#E0E3FF",
          300: "#B3B9FF",
          400: "#8B92FF",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
        },
        accent: {
          400: "#22D3EE",
          500: "#06B6D4",
          600: "#0891B2",
        },
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(99,102,241,0.15), 0 8px 24px -8px rgba(99,102,241,0.35)",
      },
    },
  },
  plugins: [],
} satisfies Config;
