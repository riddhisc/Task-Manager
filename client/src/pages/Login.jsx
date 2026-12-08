import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, Lock, Loader, Mail, Sparkles } from 'lucide-react';
import AuthShell from '../components/layout/AuthShell.jsx';
import { Button, Input } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppConfig } from '../context/ConfigContext.jsx';
import { EMAIL_RE } from '../lib/validation.js';

export default function Login() {
  const { login, sessionExpired } = useAuth();
  const { demo, allowSignup, slow } = useAppConfig();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
    setServerError('');
  };

  const validate = () => {
    const er = {};
    if (!form.email.trim()) er.email = 'Enter your email address';
    else if (!EMAIL_RE.test(form.email.trim())) er.email = 'Enter a valid email address';
    if (!form.password) er.password = 'Enter your password';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validate()) return;
    setLoading(true);
    setServerError('');
    try {
      await login(form.email.trim(), form.password);
      // PublicOnlyRoute redirects once the user is set
    } catch (err) {
      setServerError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to pick up where you left off."
      footer={allowSignup ? <>New to TaskMe? <Link to="/signup" className="font-bold text-primary hover:underline">Create an account</Link></> : null}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {slow && (
          <div role="status" data-testid="waking-notice" className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-sm font-medium text-ink">
            <Loader aria-hidden className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-warning" />
            The server is waking up. Free hosting sleeps when idle, so this first load can take up to a minute.
          </div>
        )}
        {demo && (
          <div data-testid="demo-hint" className="rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm text-ink">
            <p className="font-extrabold">Live demo</p>
            <p className="mt-1">Log in with the demo account:</p>
            <p className="mt-1 font-mono text-sm font-bold">demo@taskme.com &nbsp;/&nbsp; demo1234</p>
            <p className="mt-2 text-muted">It is a shared sandbox with sample tasks. Changes reset when the server restarts.</p>
          </div>
        )}
        {sessionExpired && !serverError && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-info/40 bg-info/10 p-3.5 text-sm font-medium text-ink">
            <Info aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-info" />
            Your session expired. Please log in again.
          </div>
        )}
        {serverError && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm font-medium text-ink">
            <AlertCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            {serverError}
          </div>
        )}

        <Input
          label="Email" type="email" autoComplete="email" icon={Mail} placeholder="you@example.com"
          value={form.email} onChange={set('email')} error={errors.email} autoFocus
        />
        <Input
          label="Password" type={showPw ? 'text' : 'password'} autoComplete="current-password" icon={Lock}
          placeholder="Your password" value={form.password} onChange={set('password')} error={errors.password}
          rightSlot={
            <button
              type="button" onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="rounded-lg p-2 text-muted transition-colors hover:text-primary"
            >
              {showPw ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          }
        />

        <Button type="submit" size="lg" loading={loading} className="w-full">
          {loading ? 'Logging in…' : 'Log in'}
        </Button>

        <Button
          type="button" variant="secondary" size="md" className="w-full"
          onClick={() => { setForm({ email: 'demo@taskme.com', password: 'demo1234' }); setErrors({}); setServerError(''); }}
        >
          <Sparkles aria-hidden className="h-4 w-4 text-primary" /> Fill in demo account
        </Button>
      </form>
    </AuthShell>
  );
}
