import { useTheme } from '../../context/ThemeContext.jsx';

// Chart libraries need concrete colours, so keep one palette per theme (same hues as the CSS tokens).
const PALETTES = {
  light: { high: '#dc2626', medium: '#d97706', low: '#64748b', todo: '#64748b', in_progress: '#d97706', done: '#059669', primary: '#2563eb', grid: '#e2e8f0', text: '#475569', tipBg: '#ffffff', tipText: '#0f172a', tipBorder: '#cbd5e1' },
  dark: { high: '#f87171', medium: '#fbbf24', low: '#94a3b8', todo: '#94a3b8', in_progress: '#fbbf24', done: '#34d399', primary: '#60a5fa', grid: '#334155', text: '#cbd5e1', tipBg: '#111827', tipText: '#f8fafc', tipBorder: '#374151' },
};

export function useChartColors() {
  const { theme } = useTheme();
  return PALETTES[theme] || PALETTES.light;
}
