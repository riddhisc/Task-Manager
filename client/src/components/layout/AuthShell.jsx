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
      <aside className="bg-brand-panel relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute -right-24 top-1/3 h-72 w-72 animate-float rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="absolute -left-16 bottom-10 h-56 w-56 animate-float rounded-full bg-sky-300/20 blur-2xl [animation-delay:-3s]" />
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
            Plan your day.<br />Finish what matters.
          </h2>
          <p className="mt-4 text-lg text-indigo-100">
            A calm, fast place for your daily tasks, reminders and progress.
          </p>
          <ul className="mt-10 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30 backdrop-blur">
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <span className="font-medium">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-indigo-200">© {new Date().getFullYear()} TaskMe</p>
      </aside>

      {/* Form side */}
      <main className="relative flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6"><ThemeToggle /></div>
        <div className="w-full max-w-md animate-slide-up">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-base text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-center text-sm text-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
