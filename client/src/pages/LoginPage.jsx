import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/client';
import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter both your email and password.');
      return;
    }

    try {
      setSubmitting(true);
      await login({ email: trimmedEmail, password });
      navigate('/status', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="safe-page mx-auto flex min-h-dvh w-full max-w-[390px] flex-col justify-center sm:max-w-[440px]">
      <div className="mb-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-sys-accent">
          Notification
        </p>
        <h1 className="mt-1 text-3xl font-bold uppercase tracking-[0.18em] text-sys-heading drop-shadow-[0_0_12px_rgba(57,180,255,0.45)]">
          System
        </h1>
        <p className="mt-1 text-sm font-medium text-sys-muted">
          Identify yourself to enter the Player Window.
        </p>
      </div>

      <SystemPanel title="Player Login" subtitle="SECURE ACCESS PROTOCOL">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-sys-boss/70 bg-sys-boss/10 px-3 py-2.5 text-sm font-medium text-sys-boss"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hunter@system.app"
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3.5 text-base text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3.5 text-base text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="system-btn w-full border border-sys-accent bg-sys-accent/20 px-4 text-base uppercase text-sys-text shadow-[0_0_16px_rgba(57,180,255,0.22)] hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Authenticating...' : 'Enter System'}
          </button>
        </form>

        <div className="mt-4 border-t border-sys-border/40 pt-3 text-center">
          <p className="text-sm text-sys-muted">
            New Hunter?{' '}
            <Link
              to="/register"
              className="font-bold uppercase tracking-wider text-sys-accent hover:text-sys-heading"
            >
              Awaken Account
            </Link>
          </p>
        </div>
      </SystemPanel>
    </div>
  );
}
