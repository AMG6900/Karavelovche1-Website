/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Бранд палитра от branding/branding.md
        brand: {
          green: '#008A47', // Основно градско зелено — CTA, активни състояния
          ink: '#0B0F13', // Rich Ink Black — заглавия, навигация
          slate: '#111827', // Dark Slate — вторичен текст
          mint: '#E6F4EA', // Soft Mint — фонове на карти, success баджове
          neutral: '#F8F9FA', // Neutral Light — фон на страниците
          white: '#FFFFFF', // Pure White — контейнери
          border: '#E5E7EB', // Border & Muted
          field: '#E9EDF1', // Фон на полетата за търсене и въвеждане
        },
        ink: '#0B0F13',
        muted: '#111827',
        surface: '#F8F9FA',
        border: '#E5E7EB',
        success: '#008A47',
        warning: '#B45309',
        primary: {
          DEFAULT: '#008A47',
          foreground: '#FFFFFF',
        },
      },
    },
  },
  plugins: [],
};