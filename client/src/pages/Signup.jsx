import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import AuthShell from '../components/layout/AuthShell.jsx';
import { Button, Input } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppConfig } from '../context/ConfigContext.jsx';
import { EMAIL_RE } from '../lib/validation.js';

const detectTimezone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined; } catch { return undefined; }
};

export default function Signup() {
  const { signup } = useAuth();
  const { allowSignup, loaded } = useAppConfig();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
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
    if (form.name.trim().length < 2) er.name = 'Enter your name (at least 2 characters)';
    if (!form.email.trim()) er.email = 'Enter your email address';
    else if (!EMAIL_RE.test(form.email.trim())) er.email = 'Enter a valid email address';
    if (form.password.length < 6) er.password = 'Use at least 6 characters';
    if (form.confirm !== form.password) er.confirm = 'Passwords do not match';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validate()) return;
    setLoading(true);
    setServerError('');
    try {
      await signup({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        timezone: detectTimezone(),
      });
    } catch (err) {
      if (err.status === 409) setErrors({ email: err.message });
      else setServerError(err.message);
      setLoading(false);
    }
  };

  const eye = (
    <button
      type="button" onClick={() => setShowPw((s) => !s)}
      aria-label={showPw ? 'Hide password' : 'Show password'}
      className="rounded-lg p-2 text-muted transition-colors hover:text-primary"
    >
      {showPw ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
    </button>
  );

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start organizing your day in under a minute."
      footer={<>Already have an account? <Link to="/login" className="font-bold text-primary hover:underline">Log in</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {loaded && !allowSignup && (
          <p role="status" data-testid="signup-closed" className="rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-sm font-medium text-ink">
            Sign-ups are turned off on this server. If you already have an account, <Link to="/login" className="font-bold text-primary hover:underline">log in here</Link>.
          </p>
        )}
        {serverError && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm font-medium text-ink">
            <AlertCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            {serverError}
          </div>
        )}
        <Input label="Full name" autoComplete="name" icon={User} placeholder="Your name"
          value={form.name} onChange={set('name')} error={errors.name} autoFocus />
        <Input label="Email" type="email" autoComplete="email" icon={Mail} placeholder="you@example.com"
          value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Password" type={showPw ? 'text' : 'password'} autoComplete="new-password" icon={Lock}
          placeholder="At least 6 characters" value={form.password} onChange={set('password')}
          error={errors.password} rightSlot={eye} />
        <Input label="Confirm password" type={showPw ? 'text' : 'password'} autoComplete="new-password" icon={Lock}
          placeholder="Repeat your password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        <Button type="submit" size="lg" loading={loading} className="w-full">
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}
