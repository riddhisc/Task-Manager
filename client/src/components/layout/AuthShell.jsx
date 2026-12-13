import { useEffect } from 'react';
import { BarChart3, Bell, CalendarCheck, Check, Columns3 } from 'lucide-react';
import Logo from './Logo.jsx';

const FEATURES = [
  { icon: CalendarCheck, title: 'Plan your day', text: 'Today and Upcoming views show exactly what is next.' },
  { icon: Columns3, title: 'Drag tasks across a board', text: 'Move work from To do to Done on a Kanban board.' },
  { icon: Bell, title: 'Email reminders', text: 'A nudge at the right time, so nothing slips.' },
  { icon: BarChart3, title: 'Track your progress', text: 'Live charts show what you finished this week.' },
];

const PREVIEW = [
  { label: 'Send the project update', done: true },
  { label: 'Book dentist appointment', done: true },
  { label: 'Plan next week', done: false },
];

// Everything on the brand panel appears one piece at a time. `at` is the delay in seconds.
const reveal = (at) => ({ animationDelay: `${at}s` });

export default function AuthShell({ title, subtitle, children, footer }) {
  // Login and sign-up are always shown in the normal light look, whatever theme was used inside the app.
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    root.classList.remove('dark');
    return () => { root.classList.toggle('dark', wasDark); };
  }, []);

  return (
    <div className="grid min-h-screen bg-app lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="bg-brand-panel relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 animate-drift rounded-full bg-blue-500/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 animate-drift rounded-full bg-indigo-400/15 blur-3xl" style={{ animationDelay: '-7s' }} />

        <Logo light className="relative animate-reveal" />

        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            <span className="block animate-reveal" style={reveal(0.15)}>Plan your day.</span>
            <span className="block animate-reveal bg-gradient-to-r from-sky-300 to-indigo-300 bg-clip-text text-transparent" style={reveal(0.6)}>
              Finish what matters.
            </span>
          </h2>
          <p className="mt-4 animate-reveal text-base text-slate-300" style={reveal(1.0)}>
            A calm, fast place for your daily tasks, reminders and progress.
          </p>

          <ul className="mt-9 space-y-3">
            {FEATURES.map(({ icon: Icon, title: t, text }, i) => (
              <li
                key={t} style={reveal(1.4 + i * 0.4)}
                className="flex animate-reveal items-start gap-4 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10 backdrop-blur-sm"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon aria-hidden className="h-5 w-5 text-sky-200" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{t}</span>
                  <span className="mt-0.5 block text-sm text-slate-300">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          {/* Little "today" card: items tick off and the bar fills */}
          <div aria-hidden className="mt-6 animate-reveal rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10" style={reveal(3.2)}>
            <div className="flex items-center justify-between text-xs font-medium text-slate-300">
              <span>Today</span><span>2 of 3 done</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full origin-left animate-grow rounded-full bg-gradient-to-r from-sky-400 to-indigo-400" style={{ width: '66%', animationDelay: '3.5s' }} />
            </div>
            <ul className="mt-3 space-y-2">
              {PREVIEW.map(({ label, done }, i) => (
                <li key={label} className="flex items-center gap-2.5 text-sm text-slate-200">
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full ${done ? 'bg-emerald-400/90' : 'ring-1 ring-white/30'}`}>
                    {done && <Check className="h-3 w-3 animate-tick text-slate-900" strokeWidth={3} style={reveal(3.7 + i * 0.5)} />}
                  </span>
                  <span className={done ? 'text-slate-400 line-through' : ''}>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="relative animate-reveal text-xs text-slate-400" style={reveal(4.6)}>© {new Date().getFullYear()} TaskMe</p>
      </aside>

      {/* Form side */}
      <main className="relative flex flex-col items-center justify-center px-5 py-10 sm:px-10">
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
