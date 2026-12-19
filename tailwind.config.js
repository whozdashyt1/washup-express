/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        wu: {
          blue: "#0B4F9C",
          navy: "#0D2B56",
          green: "#6BC048",
          sky: "#38BDF8",
        },
      },
      boxShadow: {
        phone: "0 28px 60px -24px rgba(13, 43, 86, 0.55)",
      },
    },
  },
  plugins: [],
};
