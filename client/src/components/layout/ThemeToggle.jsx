import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';

export default function ThemeToggle({ className }) {
  const { theme, toggleTheme } = useTheme();
  const { user, updateUser } = useAuth();
  const isDark = theme === 'dark';

  const onClick = () => {
    const next = isDark ? 'light' : 'dark';
    toggleTheme();
    // Best-effort: remember the choice on the account too. The local choice always wins on this device.
    if (user) {
      api.put('/user/profile', { theme: next }).then(() => updateUser({ theme: next })).catch(() => {});
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={cn(
        'group flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-sm',
        'transition-all duration-200 hover:border-primary hover:text-primary hover:-translate-y-0.5',
        className,
      )}
    >
      {isDark
        ? <Sun className="h-5 w-5 transition-transform duration-300 group-hover:rotate-45" />
        : <Moon className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12" />}
    </button>
  );
}
