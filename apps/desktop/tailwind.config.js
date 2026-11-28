/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/renderer/**/*.{ts,tsx,html}"],
  theme: {
    extend: {
      colors: {
        navy: { 50: "#f4f5fb", 100: "#e5e7f3", 500: "#30377f", 700: "#1b216b", 900: "#11164f" },
        "brand-red": { 50: "#fff1f2", 100: "#ffe4e6", 500: "#f20d20", 600: "#df0a1d", 700: "#bd0717" },
      },
    },
  },
  plugins: [],
};
