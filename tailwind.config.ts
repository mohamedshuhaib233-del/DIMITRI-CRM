import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        olive: {
          DEFAULT: '#455230',
          primary: '#455230',
          dark: '#303B22',
          hover: '#566541',
          light: '#DCE1CF',
          muted: '#82906D',
          pale: '#B5BF9F',
        },
        cream: {
          DEFAULT: '#EBEBD8',
          secondary: '#EBEBD8',
          off: '#F8F8F0',
        },
        ink: {
          DEFAULT: '#26301C',
          secondary: '#6B725E',
        },
        border: {
          olive: '#D2D5C1',
        },
        status: {
          success: '#16A34A',
          warning: '#D97706',
          error: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Cormorant Garamond', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 2px 10px -2px rgba(48, 59, 34, 0.08), 0 1px 3px -1px rgba(48, 59, 34, 0.05)',
        'card-hover': '0 14px 30px -8px rgba(48, 59, 34, 0.18), 0 4px 10px -4px rgba(48, 59, 34, 0.10)',
        modal: '0 24px 60px -12px rgba(38, 48, 28, 0.28)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
    },
  },
  plugins: [],
};

export default config;
