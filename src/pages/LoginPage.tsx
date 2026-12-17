import React, { useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { ROLE_HOME_ROUTE, useRituals } from '../store/RitualsContext';
import { UserRole } from '../types';

const ROLE_EMAILS: Record<UserRole, string> = {
  customer: 'customer@rituals.local',
  restaurant: 'manager@rituals.local',
  delivery: 'delivery@rituals.local',
  admin: 'admin@rituals.local',
};

type RoleSelection = UserRole | 'auto';

export function LoginPage() {
  const { session, navigate, loginWithCredentials } = useRituals();
  const [role, setRole] = useState<RoleSelection>('auto');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRoleChange = (nextRole: RoleSelection) => {
    setRole(nextRole);
    if (nextRole !== 'auto') {
      setEmail(ROLE_EMAILS[nextRole]);
    }
    setAuthError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
    const res = await loginWithCredentials({
      email,
      password,
      role: role === 'auto' ? undefined : role,
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setAuthError(res.error || 'Unable to sign in with these credentials.');
    }
  };

  const handleQuickPortal = (targetRole: UserRole) => {
    setRole(targetRole);
    setEmail(ROLE_EMAILS[targetRole]);
    setAuthError(null);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-md md:p-page-margin bg-light-surface">
      {/* Minimal Auth Header */}
      <header className="max-w-[1200px] w-full mx-auto flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => navigate(session.authenticated ? ROLE_HOME_ROUTE[session.role] : 'customer-home')}
          className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-DEFAULT cursor-pointer group"
        >
          <BrandMark className="w-10 h-10 transition-transform duration-200 group-hover:scale-105" />
          <div className="flex items-center gap-2">
            <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">Rituals</span>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-light-secondary-container/25 text-light-secondary font-label text-[10px] uppercase tracking-wider">
              Campus
            </span>
          </div>
        </button>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('customer-home')}
            className="hidden sm:inline-flex px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary cursor-pointer"
          >
            Browse Stores
          </button>
          <button
            type="button"
            onClick={() => navigate('register')}
            className="px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-primary hover:border-light-primary whitespace-nowrap cursor-pointer"
          >
            Create account
          </button>
        </div>
      </header>

      {/* Split Showcase + Auth Card */}
      <main className="w-full max-w-[1040px] mx-auto my-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left Brand Showcase */}
        <aside className="hidden lg:flex lg:col-span-5 rituals-hero-gradient text-white rounded-xl p-gutter-xl flex-col justify-between gap-gutter-xl shadow-md">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <BrandMark className="w-12 h-12 ring-2 ring-white/25" />
              <span className="px-3 py-1 rounded-full bg-white/10 text-[#F7A81B] font-label text-label-sm">
                Campus Group Ordering
              </span>
            </div>
            <h2 className="font-headline text-headline-lg text-white text-balance">
              Order together across campus. Split every delivery fee fairly.
            </h2>
            <p className="font-body text-body-md text-white/80 text-pretty">
              Join live follower runs from Canteen Express, Juice &amp; Fruit Bar, and Campus Mart with zero online
              payment fees.
            </p>
          </div>

          <ul className="flex flex-col gap-gutter-sm">
            {[
              { icon: 'groups', title: 'Follower-only group alerts', desc: 'Get notified the moment friends start a run.' },
              { icon: 'splitscreen', title: 'Exact delivery fee split', desc: 'Every rupee divided fairly at server closure.' },
              { icon: 'verified_user', title: '4-digit OTP handoff', desc: 'Private host verification at your meeting spot.' },
            ].map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-gutter-sm rounded-lg bg-white/8 border border-white/12 p-3"
              >
                <span className="material-symbols-outlined text-[#F7A81B] text-title-lg shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <p className="font-title text-label-lg text-white">{item.title}</p>
                  <p className="font-body text-body-sm text-white/75">{item.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        {/* Right Sign-In Form */}
        <section className="lg:col-span-7 rituals-card p-gutter-lg md:p-gutter-xl flex flex-col justify-center gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Sign in to Rituals
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Access your campus orders, follower groups, or partner dashboard.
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
                className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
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
                  placeholder="Enter your password"
                  className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant pl-3.5 pr-11 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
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
                onChange={(e) => handleRoleChange(e.target.value as RoleSelection)}
                className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              >
                <option value="auto">Auto-detect from account (Recommended)</option>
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
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {/* Quick Role Portals */}
          <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Quick-fill seeded role email
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-xs">
              {(
                [
                  ['customer', 'shopping_bag', 'Customer'],
                  ['restaurant', 'storefront', 'Restaurant'],
                  ['delivery', 'two_wheeler', 'Delivery'],
                  ['admin', 'admin_panel_settings', 'Admin'],
                ] as [UserRole, string, string][]
              ).map(([targetRole, icon, label]) => (
                <button
                  key={targetRole}
                  type="button"
                  onClick={() => handleQuickPortal(targetRole)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-DEFAULT border font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
                    role === targetRole
                      ? 'bg-light-surface-container border-light-primary text-light-primary'
                      : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:border-light-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-label-lg text-light-primary" aria-hidden="true">
                    {icon}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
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
        </section>
      </main>

      <footer className="max-w-[1200px] w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
        <span>Rituals Campus Pilot · JWT + Email OTP Authentication</span>
        <span className="font-mono text-mono-sm">Connected to live API</span>
      </footer>
    </div>
  );
}
