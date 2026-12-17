/** @type {import('tailwindcss').Config} */

// Colours are CSS variables (src/app/globals.css) holding "R G B", so every existing
// `gray-*` / `brand-*` class follows the design tokens and opacity modifiers still work.
const scale = (name, steps) =>
  Object.fromEntries(steps.map(s => [s, `rgb(var(--${name}-${s}) / <alpha-value>)`]))
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        gray: scale('gray', STEPS),
        brand: scale('brand', STEPS),
      },
      fontFamily: {
        sans: ['var(--font-latin)', 'var(--font-georgian)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
      },
    },
  },
  plugins: [],
}
