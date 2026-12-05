import { useTheme } from '../../context/ThemeContext.jsx';

// Chart libraries need concrete colours, so keep one palette per theme (same hues as the CSS tokens).
const PALETTES = {
  light: { high: '#e11d48', medium: '#d97706', low: '#0284c7', todo: '#0284c7', in_progress: '#d97706', done: '#059669', primary: '#4f46e5', grid: '#cbd5e1', text: '#475569', tipBg: '#ffffff', tipText: '#0f172a', tipBorder: '#cbd5e1' },
  dark: { high: '#fb7185', medium: '#fbbf24', low: '#38bdf8', todo: '#38bdf8', in_progress: '#fbbf24', done: '#34d399', primary: '#818cf8', grid: '#374151', text: '#cbd5e1', tipBg: '#111827', tipText: '#f8fafc', tipBorder: '#374151' },
};

export function useChartColors() {
  const { theme } = useTheme();
  return PALETTES[theme] || PALETTES.light;
}
