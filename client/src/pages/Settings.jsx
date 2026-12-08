import { useMemo, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, Moon, Send, SlidersHorizontal, Sun, User } from 'lucide-react';
import { Avatar, Button, Card, CardHeader, Input, Select, Switch } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppConfig } from '../context/ConfigContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { timezoneOptions } from '../lib/timezones.js';
import { formatTime } from '../lib/time.js';
import { cn } from '../lib/cn.js';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

// Shared save helper: PUT /user/profile, update the signed-in user, toast.
function useSaveProfile() {
  const { updateUser } = useAuth();
  const toast = useToast();
  return async (patch, message = 'Settings saved') => {
    try {
      const d = await api.put('/user/profile', patch);
      updateUser(d.user);
      toast.success(message);
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  };
}

function ProfileSection() {
  const { user } = useAuth();
  const save = useSaveProfile();
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const error = trimmed.length < 2 ? 'Name must be at least 2 characters' : trimmed.length > 80 ? 'Name must be 80 characters or fewer' : '';
  const dirty = trimmed !== user.name;

  const submit = async (e) => {
    e.preventDefault();
    if (error || !dirty) return;
    setSaving(true);
    await save({ name: trimmed }, 'Profile updated');
    setSaving(false);
  };

  return (
    <Card>
      <CardHeader title="Profile" subtitle="How you appear in TaskMe." />
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={user.name} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold text-ink">{user.name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
      </div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Full name" icon={User} value={name} onChange={(e) => setName(e.target.value)} error={dirty ? error : ''} autoComplete="name" />
        <Input label="Email" icon={Mail} value={user.email} disabled readOnly hint="Your email is your login and can’t be changed here." />
        <Button type="submit" loading={saving} disabled={!dirty || !!error}>Save profile</Button>
      </form>
    </Card>
  );
}

function PasswordSection() {
  const toast = useToast();
  const empty = { current: '', next: '', confirm: '' };
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => { setV((x) => ({ ...x, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: undefined, form: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!v.current) er.current = 'Enter your current password';
    if (v.next.length < 6) er.next = 'Use at least 6 characters';
    else if (v.next === v.current) er.next = 'Choose a password different from the current one';
    if (v.confirm !== v.next) er.confirm = 'Passwords do not match';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      await api.put('/user/password', { current_password: v.current, new_password: v.next }, { skipAuthRedirect: true });
      toast.success('Password updated');
      setV(empty);
    } catch (err) {
      if (/current password/i.test(err.message)) setErrors({ current: err.message });
      else setErrors({ form: err.message });
    } finally {
      setSaving(false);
    }
  };

  const eye = (
    <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide passwords' : 'Show passwords'} className="rounded-lg p-2 text-muted transition-colors hover:text-primary">
      {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
    </button>
  );
  const type = show ? 'text' : 'password';

  return (
    <Card>
      <CardHeader title="Change password" subtitle="Use a strong password you do not use elsewhere." />
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm font-medium text-ink">{errors.form}</p>}
        <Input label="Current password" type={type} icon={Lock} autoComplete="current-password" value={v.current} onChange={set('current')} error={errors.current} rightSlot={eye} />
        <Input label="New password" type={type} icon={KeyRound} autoComplete="new-password" value={v.next} onChange={set('next')} error={errors.next} hint="At least 6 characters." />
        <Input label="Confirm new password" type={type} icon={KeyRound} autoComplete="new-password" value={v.confirm} onChange={set('confirm')} error={errors.confirm} />
        <Button type="submit" loading={saving}>Update password</Button>
      </form>
    </Card>
  );
}

function PreferencesSection() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const save = useSaveProfile();
  const [tz, setTz] = useState(user.timezone);
  const [saving, setSaving] = useState(false);
  const options = useMemo(() => timezoneOptions(user.timezone), [user.timezone]);

  const saveTz = async (e) => {
    e.preventDefault();
    setSaving(true);
    await save({ timezone: tz }, 'Timezone saved');
    setSaving(false);
  };

  const pickTheme = async (t) => {
    if (t === theme) return;
    setTheme(t);
    await save({ theme: t }, `${t === 'dark' ? 'Dark' : 'Light'} theme saved`);
  };

  let nowThere = '';
  try { nowThere = formatTime(new Date(), tz); } catch { /* invalid zone while typing */ }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Timezone" subtitle="Used for “Today”, due times and your daily summary." />
        <form onSubmit={saveTz} className="space-y-4">
          <Select label="Timezone" value={tz} onChange={(e) => setTz(e.target.value)} options={options} />
          {nowThere && <p className="text-sm text-muted">Current time there: <strong className="text-ink">{nowThere}</strong></p>}
          <Button type="submit" loading={saving} disabled={tz === user.timezone}>Save timezone</Button>
        </form>
      </Card>

      <Card>
        <CardHeader title="Theme" subtitle="Applies instantly and is remembered on your account." />
        <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-2">
          {[{ id: 'light', label: 'Light', icon: Sun }, { id: 'dark', label: 'Dark', icon: Moon }].map(({ id, label, icon: Icon }) => (
            <button
              key={id} type="button" role="radio" aria-checked={theme === id} onClick={() => pickTheme(id)}
              className={cn('flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all duration-200',
                theme === id ? 'border-primary bg-primary/10 shadow-glow' : 'border-line bg-surface hover:border-primary/60')}
            >
              <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', theme === id ? 'bg-brand text-white' : 'bg-ink/10 text-ink')}><Icon aria-hidden className="h-5 w-5" /></span>
              <span className="font-bold text-ink">{label}</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

function NotificationSection() {
  const { user } = useAuth();
  const save = useSaveProfile();
  const toast = useToast();
  const orig = { reminders: !!user.email_reminders_enabled, summary: !!user.daily_summary_enabled, time: user.daily_summary_time };
  const [v, setV] = useState(orig);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok, message } stays on screen so the explanation can be read
  const dirty = v.reminders !== orig.reminders || v.summary !== orig.summary || v.time !== orig.time;
  const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time || '');

  const submit = async (e) => {
    e.preventDefault();
    if (!dirty || !timeOk) return;
    setSaving(true);
    await save({ email_reminders_enabled: v.reminders, daily_summary_enabled: v.summary, daily_summary_time: v.time }, 'Notification settings saved');
    setSaving(false);
  };

  const sendTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const d = await api.post('/user/test-email');
      setTestResult({ ok: true, message: d.message });
      toast.success(d.message);
    } catch (e) {
      // 503 = email not configured on the server, 502 = SMTP rejected it: the message explains what to fix
      setTestResult({ ok: false, message: e.message });
      toast.error(e.message, 8000);
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Email notifications" subtitle={`Emails go to ${user.email}.`} />
      <form onSubmit={submit} noValidate className="space-y-5">
        <Switch id="sw-reminders" label="Email reminders" description="Get an email when a task reminder is due." checked={v.reminders} onChange={(x) => setV((s) => ({ ...s, reminders: x }))} />
        <div className="h-px bg-line" />
        <Switch id="sw-summary" label="Daily summary email" description="A morning overview of what is due today." checked={v.summary} onChange={(x) => setV((s) => ({ ...s, summary: x }))} />
        <Input label="Send the summary at" type="time" value={v.time} disabled={!v.summary} onChange={(e) => setV((s) => ({ ...s, time: e.target.value }))}
          error={v.summary && !timeOk ? 'Enter a valid time' : ''} hint={`In your timezone (${user.timezone}).`} className="max-w-xs" />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={saving} disabled={!dirty || !timeOk}>Save notification settings</Button>
          <Button type="button" variant="secondary" loading={testing} onClick={sendTest}><Send className="h-4 w-4" /> Send test email</Button>
        </div>
        {testResult && (
          <div role={testResult.ok ? 'status' : 'alert'} data-testid="test-email-result"
            className={cn('flex items-start gap-3 rounded-xl border p-3.5 text-sm font-medium text-ink', testResult.ok ? 'border-success/40 bg-success/10' : 'border-danger/40 bg-danger/10')}>
            {testResult.ok ? <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <AlertCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-danger" />}
            <span>{testResult.message}</span>
          </div>
        )}
      </form>
    </Card>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('profile');
  const { demo } = useAppConfig();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Settings</h1>
        <p className="text-sm text-muted">Manage your profile, preferences and notifications.</p>
      </div>
      <div role="tablist" aria-label="Settings sections" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 shadow-card">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} onClick={() => setTab(id)}
            className={cn('flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-bold transition-all',
              tab === id ? 'bg-brand text-white shadow-glow' : 'text-ink hover:bg-primary/10 hover:text-primary')}
          >
            <Icon aria-hidden className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="max-w-2xl animate-fade-in space-y-6" key={tab}>
        {tab === 'profile' && (
          <>
            <ProfileSection />
            {demo ? (
              <Card data-testid="demo-password-note">
                <CardHeader title="Change password" />
                <p className="text-sm text-muted">Password changes are turned off in the demo, because everyone shares this account.</p>
              </Card>
            ) : <PasswordSection />}
          </>
        )}
        {tab === 'preferences' && <PreferencesSection />}
        {tab === 'notifications' && <NotificationSection />}
      </div>
    </div>
  );
}
