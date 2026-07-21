/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#eef4f0',
          100: '#d3e3d9',
          400: '#2f6b4f',
          600: '#1b4332',
          700: '#153729',
          900: '#0d211b',
        },
        ochre: {
          100: '#f6e9cf',
          400: '#c9982e',
          600: '#a87b1e',
        },
        rust: {
          100: '#f3ded8',
          500: '#a13d2b',
          600: '#872f20',
        },
        paper: '#f4f5f1',
        ink: '#1f2421',
        slate: {
          500: '#5c6b66',
        },
      },
      fontFamily: {
        display: ['"Source Serif 4"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
