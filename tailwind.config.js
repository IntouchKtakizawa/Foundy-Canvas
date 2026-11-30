/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--fc-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './app/index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: token('bg'),
        surface: token('surface'),
        elevated: token('elevated'),
        line: token('border'),
        'line-strong': token('border-strong'),
        fg: token('fg'),
        muted: token('muted'),
        subtle: token('subtle'),
        hover: token('hover'),
        accent: {
          DEFAULT: token('accent'),
          fill: token('accent-fill'),
          on: token('on-accent'),
          text: token('accent-text'),
          soft: token('accent-soft'),
        },
        danger: token('danger'),
        success: token('success'),
        warning: token('warning'),
        info: token('info'),
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
        xl: '12px',
      },
      boxShadow: {
        pop: '0 1px 2px rgb(0 0 0 / 0.08), 0 8px 24px -4px rgb(0 0 0 / 0.18)',
        node: '0 1px 2px rgb(0 0 0 / 0.06), 0 2px 8px -2px rgb(0 0 0 / 0.12)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        'pop-in': {
          from: { opacity: '0', transform: 'scale(0.96) translateY(4px)' },
          to: { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 120ms ease-out',
        'slide-in': 'slide-in 180ms ease-out',
        'pop-in': 'pop-in 140ms cubic-bezier(0.2, 0.9, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
