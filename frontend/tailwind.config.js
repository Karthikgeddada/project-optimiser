/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#F5F5F7',
        surface: '#FFFFFF',
        foreground: '#1D1D1F',
        muted: '#6E6E73',
        line: '#E5E5EA',
        primary: {
          50: '#EBF5FF',
          100: '#D6EBFF',
          200: '#AED4FF',
          300: '#7FBBFF',
          400: '#4DA3FF',
          500: '#1F8AFF',
          600: '#0066CC',
          700: '#0052A3',
          800: '#003F7D',
          900: '#002B54'
        },
        success: '#34C759',
        warning: '#D97706',
        danger: '#E5484D'
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif'
        ]
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.04), 0 1px 6px rgba(0, 0, 0, 0.04)',
        'card-hover': '0 2px 4px rgba(0, 0, 0, 0.06), 0 4px 12px rgba(0, 0, 0, 0.06)'
      }
    }
  },
  plugins: []
}