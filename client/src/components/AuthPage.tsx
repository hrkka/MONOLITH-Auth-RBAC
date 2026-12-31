import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Shield } from 'lucide-react';
import { api, ApiError } from '../api';
import type { User } from '../types';
import type { ResolvedScheme } from '../hooks/useColorScheme';
import { ThemeToggle } from './ThemeToggle';

interface AuthPageProps {
  scheme: ResolvedScheme;
  onToggleScheme: () => void;
  onAuthenticated: (token: string, user: User) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Admin', desc: 'Full RBAC', email: 'admin@monolith.dev', pass: 'Admin123!' },
  { label: 'Manager', desc: 'Team Ops', email: 'manager@monolith.dev', pass: 'Manager123!' },
  { label: 'Member', desc: 'Read Only', email: 'member@monolith.dev', pass: 'Member123!' },
];

export function AuthPage({ scheme, onToggleScheme, onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ fullName, email, password });
      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach authentication server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string, demoPass: string) {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
    setLoading(true);
    try {
      const result = await api.login(demoEmail, demoPass);
      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-viewport">
      <div className="auth-theme-float">
        <ThemeToggle scheme={scheme} onToggle={onToggleScheme} />
      </div>

      <section className="auth-card" aria-label="Authentication">
        <div className="auth-visual">
          <img
            src="/auth-hero.jpg"
            alt="Minimalist monochrome brutalist architecture"
            className="auth-visual-img"
          />
          <div className="auth-visual-scrim" />

          <div className="auth-visual-top">
            <div className="brand-lockup">
              <span className="brand-mark">
                <Shield size={16} strokeWidth={2.4} />
              </span>
              <span>MONOLITH</span>
            </div>
          </div>

          <div className="auth-visual-bottom">
            <p className="auth-visual-quote">
              Design your access, one role at a time.
              <br />
              Precision identity &amp; role governance built for modern teams.
            </p>
            <p className="auth-visual-sub">MONOLITH — Full-Stack React &amp; RBAC Architecture</p>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-header">
            <h1>{mode === 'login' ? 'Sign in to Monolith' : 'Create your account'}</h1>
            <p>
              {mode === 'login'
                ? 'Access the directory, permission matrix, and security audit trail.'
                : 'Register a new member account with instant JWT authentication.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-fullname">Full name *</label>
                <input
                  id="auth-fullname"
                  className="input"
                  type="text"
                  autoComplete="name"
                  placeholder="Andrew Thomas"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email address *</label>
              <input
                id="auth-email"
                className="input"
                type="email"
                autoComplete="email"
                placeholder="e.g. admin@monolith.dev"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {mode === 'register' ? (
              <>
                <div className="field-row-2">
                  <div className="field">
                    <label htmlFor="auth-password">Password *</label>
                    <div className="input-wrap">
                      <input
                        id="auth-password"
                        className="input input-with-icon"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="input-icon-btn"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="auth-confirm">Confirm password *</label>
                    <div className="input-wrap">
                      <input
                        id="auth-confirm"
                        className="input input-with-icon"
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••••••"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="input-icon-btn"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>
                <p className="field-hint">
                  Password must be at least 8 characters, including a number and a special character.
                </p>
              </>
            ) : (
              <div className="field">
                <label htmlFor="auth-password">Password *</label>
                <div className="input-wrap">
                  <input
                    id="auth-password"
                    className="input input-with-icon"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="input-icon-btn"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                >
                  Sign Up
                </button>
              </>
            ) : (
              <>
                Already have an account?
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                >
                  Sign In
                </button>
              </>
            )}
          </p>

          <div className="demo-box">
            <p className="demo-box-label">Instant Demo Roles (1-Click)</p>
            <div className="demo-grid">
              {DEMO_ACCOUNTS.map((demo) => (
                <button
                  key={demo.label}
                  type="button"
                  className="demo-pill"
                  onClick={() => handleDemoLogin(demo.email, demo.pass)}
                  disabled={loading}
                >
                  <strong>{demo.label}</strong>
                  <span>{demo.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
