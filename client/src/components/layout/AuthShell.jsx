import { BarChart3, Bell, CalendarCheck, Columns3 } from 'lucide-react';
import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const FEATURES = [
  { icon: CalendarCheck, text: 'Plan your day with Today and Upcoming views' },
  { icon: Columns3, text: 'Drag tasks across a Kanban board' },
  { icon: Bell, text: 'Email reminders so nothing slips' },
  { icon: BarChart3, text: 'Track your progress with live charts' },
];

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-app lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="bg-brand-panel relative hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Plan your day.<br />Finish what matters.
          </h2>
          <p className="mt-3 text-base text-slate-300">
            A calm, fast place for your daily tasks, reminders and progress.
          </p>
          <ul className="mt-10 space-y-3.5">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <span className="text-sm text-slate-200">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-400">© {new Date().getFullYear()} TaskMe</p>
      </aside>

      {/* Form side */}
      <main className="relative flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6"><ThemeToggle /></div>
        <div className="w-full max-w-md animate-slide-up">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-center text-sm text-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
