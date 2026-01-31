import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        sage: {
          DEFAULT: '#8B9D83',
          light: '#A8B9A0',
          dark: '#6B7D63',
        },
        cream: '#F5F3EE',
        sand: '#E8E4DC',
        charcoal: {
          DEFAULT: '#2D3436',
          light: '#636E72',
        },
        ocean: {
          DEFAULT: '#4A7C89',
          light: '#6B9DAA',
        },
        amber: '#D4A574',
        mint: '#9BC4BC',
        blush: '#E8B4B8',
      },
      fontFamily: {
        spectral: ['Spectral', 'serif'],
        'work-sans': ['Work Sans', 'sans-serif'],
      },
      animation: {
        'float': 'float 20s ease-in-out infinite',
        'float-reverse': 'float 25s ease-in-out infinite reverse',
        'icon-pulse': 'iconPulse 3s ease-in-out infinite',
        'ripple': 'ripple 2s ease-out infinite',
        'fade-in': 'fadeIn 0.8s ease-out',
        'fade-in-text': 'fadeInText 0.6s ease-out forwards',
        'pulse-ring': 'pulseRing 2s ease-out infinite',
        'pulse-ring-delay-1': 'pulseRing 2s ease-out 0.5s infinite',
        'pulse-ring-delay-2': 'pulseRing 2s ease-out 1s infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(-30px, 40px) scale(1.05)' },
        },
        iconPulse: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.03)' },
        },
        ripple: {
          '0%': { transform: 'scale(1)', opacity: '0.5' },
          '100%': { transform: 'scale(1.4)', opacity: '0' },
        },
        fadeIn: {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fadeInText: {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        pulseRing: {
          '0%': { width: '200px', height: '200px', opacity: '0.6' },
          '100%': { width: '300px', height: '300px', opacity: '0' },
        },
      },
      boxShadow: {
        'soft': '0 2px 20px rgba(45, 52, 54, 0.06)',
        'medium': '0 8px 40px rgba(45, 52, 54, 0.12)',
      },
      transitionTimingFunction: {
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
}

export default config
