import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/client';
import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (trimmedUsername.length < 3 || trimmedUsername.length > 24) {
      setError('Hunter name must be between 3 and 24 characters.');
      return;
    }
    if (!trimmedEmail) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setSubmitting(true);
      await register({
        username: trimmedUsername,
        email: trimmedEmail,
        password,
      });
      navigate('/status', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to register account.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="safe-page mx-auto flex min-h-dvh w-full max-w-[390px] flex-col justify-center sm:max-w-[440px]">
      <div className="mb-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-sys-accent">
          System Initialization
        </p>
        <h1 className="mt-1 text-3xl font-bold uppercase tracking-[0.18em] text-sys-heading drop-shadow-[0_0_12px_rgba(57,180,255,0.45)]">
          Awakening
        </h1>
        <p className="mt-1 text-sm font-medium text-sys-muted">
          Accept the System to begin tracking your quests.
        </p>
      </div>

      <SystemPanel title="Create Hunter" subtitle="NEW PLAYER REGISTRATION">
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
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
              htmlFor="register-username"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Hunter Name
            </label>
            <input
              id="register-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="SungJinwoo"
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3.5 text-base text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Email
            </label>
            <input
              id="register-email"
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
              htmlFor="register-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Password (min 8 chars)
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3.5 text-base text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="register-confirm"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Confirm Password
            </label>
            <input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3.5 text-base text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="system-btn mt-1 w-full border border-sys-accent bg-sys-accent/20 px-4 text-base uppercase text-sys-text shadow-[0_0_16px_rgba(57,180,255,0.22)] hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Registering Hunter...' : 'Accept Awakening'}
          </button>
        </form>

        <div className="mt-4 border-t border-sys-border/40 pt-3 text-center">
          <p className="text-sm text-sys-muted">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-bold uppercase tracking-wider text-sys-accent hover:text-sys-heading"
            >
              Sign In
            </Link>
          </p>
        </div>
      </SystemPanel>
    </div>
  );
}
