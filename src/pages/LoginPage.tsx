import React, { useState } from 'react';
import { useRituals } from '../store/RitualsContext';
import { UserRole } from '../types';

const ROLE_EMAILS: Record<UserRole, string> = {
  customer: 'customer@rituals.local',
  restaurant: 'manager@rituals.local',
  delivery: 'delivery@rituals.local',
  admin: 'admin@rituals.local',
};

export function LoginPage() {
  const { navigate, loginAsRole, resetDemoData } = useRituals();
  const [role, setRole] = useState<UserRole>('customer');
  const [email, setEmail] = useState<string>(ROLE_EMAILS.customer);
  const [password, setPassword] = useState<string>('DemoPass#2026');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState(false);

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setEmail(ROLE_EMAILS[nextRole]);
    setAuthError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!email.trim() || !email.includes('@')) {
      setAuthError('Please enter a valid account email address.');
      return;
    }
    if (password.trim().length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    const res = loginAsRole(role, email);
    setIsSubmitting(false);
    if (!res.ok) {
      setAuthError(res.error || 'Unable to sign in with these credentials.');
    }
  };

  const handleQuickPortal = (targetRole: UserRole) => {
    setAuthError(null);
    const res = loginAsRole(targetRole, ROLE_EMAILS[targetRole]);
    if (!res.ok) {
      setAuthError(res.error || 'Account is currently unavailable.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-md md:p-page-margin bg-light-surface">
      {/* Minimal Auth Header */}
      <header className="max-w-[1280px] w-full mx-auto flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => navigate('customer-home')}
          className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-DEFAULT cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md">
            R
          </span>
          <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">Rituals</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('register')}
          className="font-label text-label-md text-light-primary hover:underline whitespace-nowrap cursor-pointer"
        >
          Create customer account
        </button>
      </header>

      {/* Centered Auth Card */}
      <main className="w-full max-w-md mx-auto my-gutter-xl">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Sign in to Rituals
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Access your campus orders, follower groups, or partner panel.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setAuthError(null);
                }}
                placeholder="you@college.edu"
                className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="login-password" className="font-label text-label-md text-light-on-surface">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setAuthError(null);
                  }}
                  className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant pl-3.5 pr-11 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 p-1 text-light-outline hover:text-light-on-surface rounded-DEFAULT cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Account role</span>
              <select
                value={role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="customer">Customer / Host</option>
                <option value="restaurant">Restaurant Manager</option>
                <option value="delivery">Delivery Boy</option>
                <option value="admin">Admin</option>
              </select>
            </label>

            {authError && (
              <div
                role="alert"
                className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3.5 py-2.5 font-body text-body-sm"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {/* Quick Role Portals */}
          <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Quick role access (Demo)
            </span>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => handleQuickPortal('customer')}
                className="inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-label-lg text-light-primary" aria-hidden="true">
                  shopping_bag
                </span>
                <span>Customer</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickPortal('restaurant')}
                className="inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-label-lg text-light-primary" aria-hidden="true">
                  storefront
                </span>
                <span>Restaurant</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickPortal('delivery')}
                className="inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-label-lg text-light-primary" aria-hidden="true">
                  two_wheeler
                </span>
                <span>Delivery Boy</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickPortal('admin')}
                className="inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-label-lg text-light-primary" aria-hidden="true">
                  admin_panel_settings
                </span>
                <span>Admin</span>
              </button>
            </div>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant text-center">
            New to campus?{' '}
            <button
              type="button"
              onClick={() => navigate('register')}
              className="text-light-primary font-medium hover:underline cursor-pointer"
            >
              Register with email OTP
            </button>
          </p>
        </div>
      </main>

      <footer className="max-w-[1280px] w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
        <span>Rituals Campus Pilot · JWT + Email OTP Authentication</span>
        <div className="flex items-center gap-gutter-md">
          {resetMessage && <span className="text-success font-label text-label-sm">Demo data reset!</span>}
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              setResetMessage(true);
            }}
            className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline cursor-pointer"
          >
            Reset demo data
          </button>
        </div>
      </footer>
    </div>
  );
}
