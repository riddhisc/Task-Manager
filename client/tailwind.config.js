/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      // Tighter, more business-like corners than Tailwind's defaults.
      borderRadius: { lg: '6px', xl: '8px', '2xl': '12px' },
      colors: {
        // surfaces & text (values switch between light/dark in index.css)
        app: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        line: token('border'),
        ink: token('text'),
        muted: token('muted'),
        // brand
        primary: token('primary'),
        'primary-2': token('primary-2'),
        // semantic
        success: token('success'),
        warning: token('warning'),
        danger: token('danger'),
        info: token('info'),
      },
      boxShadow: {
        card: '0 1px 2px rgb(var(--shadow) / 0.05)',
        pop: '0 8px 24px rgb(var(--shadow) / 0.12), 0 2px 6px rgb(var(--shadow) / 0.06)',
        glow: '0 0 #0000', // intentionally flat: no glowing buttons
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'slide-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'slide-in-right': { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        reveal: { from: { opacity: 0, transform: 'translateY(16px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        grow: { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } },
        tick: { from: { opacity: 0, transform: 'scale(.4)' }, to: { opacity: 1, transform: 'scale(1)' } },
        drift: { '0%,100%': { transform: 'translate(0,0) scale(1)' }, '50%': { transform: 'translate(24px,-18px) scale(1.08)' } },
      },
      animation: {
        'fade-in': 'fade-in .2s ease-out',
        'slide-up': 'slide-up .25s ease-out',
        'slide-in-right': 'slide-in-right .25s ease-out',
        'slide-in-left': 'slide-in-left .25s ease-out',
        float: 'float 6s ease-in-out infinite',
        reveal: 'reveal .7s cubic-bezier(.2,.7,.2,1) both',
        grow: 'grow 1.2s cubic-bezier(.2,.7,.2,1) both',
        tick: 'tick .4s cubic-bezier(.3,1.6,.5,1) both',
        drift: 'drift 14s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
