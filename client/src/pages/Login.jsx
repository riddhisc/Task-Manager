import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, Lock, LogIn, Mail, UserPlus } from 'lucide-react';
import AuthShell from '../components/layout/AuthShell.jsx';
import { Button, Input } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppConfig } from '../context/ConfigContext.jsx';
import { EMAIL_RE } from '../lib/validation.js';

export default function Login() {
  const { login, sessionExpired } = useAuth();
  const { demoAccount, allowSignup } = useAppConfig();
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
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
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

        {demoAccount && (
          <Button
            type="button" variant="secondary" size="md" className="w-full"
            onClick={() => { setForm({ email: 'demo@taskme.com', password: 'demo1234' }); setErrors({}); setServerError(''); }}
          >
            <LogIn aria-hidden className="h-4 w-4 text-primary" /> Fill in demo account
          </Button>
        )}

        {allowSignup && (
          <>
            <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-muted" aria-hidden>
              <span className="h-px flex-1 bg-line" />New here?<span className="h-px flex-1 bg-line" />
            </div>
            <Link
              to="/signup" data-testid="create-account"
              className="inline-flex h-10 w-full select-none items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink shadow-sm transition-all duration-200 hover:border-primary hover:text-primary"
            >
              <UserPlus aria-hidden className="h-4 w-4 text-primary" /> Create a free account
            </Link>
          </>
        )}
      </form>
    </AuthShell>
  );
}
