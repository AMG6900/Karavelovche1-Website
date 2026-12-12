/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#087443',
          ink: '#14251E',
          slate: '#4C6257',
          neutral: '#FFFFFF',
          white: '#FFFFFF',
          border: '#E4E4E7',
          field: '#F4F4F5',
        },
        sidebar: {
          DEFAULT: '#FFFFFF',
          foreground: '#14251E',
          accent: '#F4F4F5',
          'accent-foreground': '#14251E',
          border: '#E4E4E7',
          ring: '#087443',
        },
        background: '#FFFFFF',
        foreground: '#14251E',
        card: '#FFFFFF',
        'card-foreground': '#14251E',
        border: '#E4E4E7',
        input: '#D4D4D8',
        ring: '#087443',
        primary: { DEFAULT: '#087443', foreground: '#FFFFFF' },
        secondary: { DEFAULT: '#F4F4F5', foreground: '#205539' },
        accent: { DEFAULT: '#F4F4F5', foreground: '#175433' },
        muted: { DEFAULT: '#F4F4F5', foreground: '#4C6257' },
        destructive: { DEFAULT: '#A52B31', foreground: '#FFFFFF' },
      },
    },
  },
};
