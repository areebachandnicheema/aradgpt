import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#050508',
        midnight: '#0B0F2E',
        panel: '#0E1330',
        purple: { DEFAULT: '#7C3AED', dim: '#4C1D95' },
        cyan: { DEFAULT: '#22E1FF', dim: '#0E7490' },
        highlight: '#F7F7FF',
        border: 'rgba(247,247,255,0.08)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'sans-serif'],
        body: ['var(--font-body)', 'sans-serif'],
      },
      borderRadius: {
        panel: '28px',
      },
      backgroundImage: {
        aurora: 'linear-gradient(135deg, #7C3AED 0%, #22E1FF 60%, #0B0F2E 100%)',
        'aurora-soft': 'radial-gradient(circle at 30% 20%, rgba(124,58,237,0.35), transparent 55%), radial-gradient(circle at 75% 65%, rgba(34,225,255,0.25), transparent 50%)',
      },
      keyframes: {
        drift: {
          '0%, 100%': { transform: 'translate(0,0) scale(1)' },
          '50%': { transform: 'translate(2%,-3%) scale(1.05)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.7' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        drift: 'drift 12s ease-in-out infinite',
        pulseGlow: 'pulseGlow 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
