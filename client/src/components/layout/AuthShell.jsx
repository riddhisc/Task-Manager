import { useEffect } from 'react';
import { BarChart3, Bell, CalendarCheck, Columns3 } from 'lucide-react';
import Logo from './Logo.jsx';

const FEATURES = [
  { icon: CalendarCheck, title: 'Plan your day', text: 'Today and Upcoming views show what is next.' },
  { icon: Columns3, title: 'Drag tasks across a board', text: 'Move work from To do to Done.' },
  { icon: Bell, title: 'Email reminders', text: 'A nudge at the right time, so nothing slips.' },
  { icon: BarChart3, title: 'Track your progress', text: 'Live charts of what you finished.' },
];

export default function AuthShell({ title, subtitle, children, footer }) {
  // Login and sign-up are always shown in the normal light look, whatever theme was used inside the app.
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    root.classList.remove('dark');
    return () => { root.classList.toggle('dark', wasDark); };
  }, []);

  return (
    <div className="grid min-h-screen bg-app lg:h-screen lg:grid-cols-2 lg:overflow-hidden">
      {/* Brand panel: fits the screen, never scrolls. The headline is static; only the feature lines slide in. */}
      <aside className="hidden flex-col justify-between bg-zinc-900 p-12 text-white lg:flex">
        <div />
        <div className="max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Plan your day.<br />Finish what matters.
          </h2>
          <p className="mt-4 text-base text-zinc-400">
            A calm, fast place for your daily tasks, reminders and progress.
          </p>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title: t, text }, i) => (
              <li key={t} style={{ animationDelay: `${0.3 + i * 0.35}s` }} className="flex animate-reveal items-start gap-4">
                <Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-zinc-300" />
                <span>
                  <span className="block text-sm font-semibold text-white">{t}</span>
                  <span className="mt-0.5 block text-sm text-zinc-400">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-zinc-500">© {new Date().getFullYear()} TaskMe</p>
      </aside>

      {/* Form side */}
      <main className="flex flex-col items-center justify-center px-5 py-10 sm:px-10 lg:overflow-y-auto">
        <div className="w-full max-w-md animate-slide-up">
          <Logo className="mb-10" />
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-center text-sm text-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
