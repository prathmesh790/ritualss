import React, { useEffect, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { useRituals } from '../store/RitualsContext';

const MAX_RESENDS = 3;

export function RegisterPage() {
  const { navigate, requestRegistrationOtp, resendRegistrationOtp, verifyRegistrationOtp } = useRituals();
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [fullName, setFullName] = useState('');
  const [publicId, setPublicId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [otpInput, setOtpInput] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [otpExpiresInSec, setOtpExpiresInSec] = useState(600);
  const [resendCount, setResendCount] = useState(0);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (step !== 'otp' || verified) return;
    const id = window.setInterval(() => {
      setOtpExpiresInSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, verified]);

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDetailsError(null);

    if (!fullName.trim()) {
      setDetailsError('Please enter your full name.');
      return;
    }
    if (!publicId.trim() || publicId.trim().length < 3) {
      setDetailsError('Public User ID must be at least 3 characters.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setDetailsError('Please enter a valid email address.');
      return;
    }
    if (password.trim().length < 6) {
      setDetailsError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    const res = await requestRegistrationOtp({
      name: fullName.trim(),
      handle: publicId.trim(),
      email: email.trim(),
      password,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setDetailsError(res.error || 'Could not send verification OTP.');
      return;
    }

    setOtpInput('');
    setDevOtpPreview(res.devOtp ?? null);
    setOtpExpiresInSec(res.expiresInSeconds ?? 600);
    setResendCount(0);
    setOtpError(null);
    setOtpNotice(
      res.devOtp
        ? `SMTP is not configured locally—use the development OTP below to verify ${email.trim()}.`
        : `A 6-digit verification OTP has been emailed to ${email.trim()}.`
    );
    setStep('otp');
  };

  const handleResend = async () => {
    if (resendCount >= MAX_RESENDS || isSubmitting) return;
    setIsSubmitting(true);
    setOtpError(null);
    const res = await resendRegistrationOtp(email.trim());
    setIsSubmitting(false);

    if (!res.ok) {
      setOtpError(res.error || 'Could not resend OTP.');
      return;
    }

    setDevOtpPreview(res.devOtp ?? null);
    setOtpExpiresInSec(600);
    setResendCount((c) => c + 1);
    setOtpNotice(
      res.devOtp
        ? `New development OTP generated (${res.resendsRemaining ?? Math.max(0, MAX_RESENDS - (resendCount + 1))} resends remaining).`
        : `New OTP sent (${res.resendsRemaining ?? Math.max(0, MAX_RESENDS - (resendCount + 1))} resends remaining).`
    );
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);

    if (otpExpiresInSec <= 0) {
      setOtpError('This OTP has expired. Please request a fresh OTP using Resend OTP.');
      return;
    }
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setOtpError('Please enter the 6-digit numeric OTP.');
      return;
    }

    setIsSubmitting(true);
    const res = await verifyRegistrationOtp({
      email: email.trim(),
      otp: otpInput.trim(),
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setOtpError(res.error || 'OTP verification failed.');
      return;
    }

    setVerified(true);
  };

  const minsLeft = Math.floor(otpExpiresInSec / 60);
  const secsLeft = otpExpiresInSec % 60;

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-md md:p-page-margin bg-light-surface">
      <header className="max-w-[1200px] w-full mx-auto flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => navigate('customer-home')}
          className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-DEFAULT cursor-pointer group"
        >
          <BrandMark className="w-10 h-10 transition-transform duration-200 group-hover:scale-105" />
          <div className="flex items-center gap-2">
            <span className="font-headline text-title-lg text-light-on-surface">Rituals</span>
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
            onClick={() => navigate('login')}
            className="px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-primary hover:border-light-primary whitespace-nowrap cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </header>

      <main className="w-full max-w-[1040px] mx-auto my-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left Brand Showcase */}
        <aside className="hidden lg:flex lg:col-span-5 rituals-hero-gradient text-white rounded-xl p-gutter-xl flex-col justify-between gap-gutter-xl shadow-md">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <BrandMark className="w-12 h-12 ring-2 ring-white/25" />
              <span className="px-3 py-1 rounded-full bg-white/10 text-[#F7A81B] font-label text-label-sm">
                Join Rituals Campus
              </span>
            </div>
            <h2 className="font-headline text-headline-lg text-white text-balance">
              Create your campus handle and start ordering with friends.
            </h2>
            <p className="font-body text-body-md text-white/80 text-pretty">
              Your public User ID lets classmates follow your group runs without ever exposing your email address.
            </p>
          </div>

          <div className="rounded-lg bg-white/8 border border-white/12 p-4 flex flex-col gap-2">
            <span className="font-label text-label-sm text-[#F7A81B]">Privacy-first social ordering</span>
            <p className="font-body text-body-sm text-white/80">
              Only people who follow your handle receive live alerts when you open a group order. Delivery OTPs stay
              private to you as the host.
            </p>
          </div>
        </aside>

        {/* Right Registration Card */}
        <section className="lg:col-span-7 rituals-card p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <span
              className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${
                step === 'details'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              1. Account details
            </span>
            <span className="material-symbols-outlined text-light-outline text-label-lg" aria-hidden="true">
              chevron_right
            </span>
            <span
              className={`px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${
                step === 'otp'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container text-light-on-surface-variant'
              }`}
            >
              2. Email OTP
            </span>
          </div>

          {step === 'details' ? (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
                  Create your account
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  You will receive a unique public user ID so friends can follow you.
                </p>
              </div>

              <form className="flex flex-col gap-gutter-md" onSubmit={handleDetailsSubmit}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">Full name</span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Pranav Bachhav"
                      className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">Public User ID</span>
                    <input
                      type="text"
                      required
                      value={publicId}
                      onChange={(e) => setPublicId(e.target.value)}
                      placeholder="@your_handle"
                      className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu"
                    className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                {detailsError && (
                  <div
                    role="alert"
                    className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3.5 py-2.5 font-body text-body-sm"
                  >
                    {detailsError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {isSubmitting ? 'Sending OTP...' : 'Send verification OTP'}
                </button>
              </form>
            </section>
          ) : (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
                  Verify your email
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Enter the 6-digit OTP for <strong className="font-medium text-light-on-surface">{email}</strong>.
                </p>
              </div>

              {otpNotice && (
                <div className="rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-sm text-light-on-surface-variant">
                  {otpNotice}
                </div>
              )}

              {devOtpPreview && (
                <div className="rounded-DEFAULT bg-light-secondary-container/20 border border-light-secondary-container px-4 py-3 flex items-center justify-between gap-gutter-sm">
                  <div>
                    <span className="font-label text-label-sm text-light-secondary block">
                      Local Dev OTP Preview
                    </span>
                    <span className="font-mono text-mono-lg text-light-on-surface tracking-widest">
                      {devOtpPreview}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpInput(devOtpPreview)}
                    className="px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container cursor-pointer"
                  >
                    Auto-fill OTP
                  </button>
                </div>
              )}

              <form className="flex flex-col gap-gutter-md" onSubmit={handleVerifyOtp}>
                <label className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface">6-digit email OTP</span>
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                      Expires in {String(minsLeft).padStart(2, '0')}:{String(secsLeft).padStart(2, '0')}
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="000000"
                    className="w-full text-center tracking-widest rounded-DEFAULT bg-light-surface-container-low border border-light-outline-variant px-4 py-3 font-mono text-mono-lg text-light-primary tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                {otpError && (
                  <div
                    role="alert"
                    className="rounded-DEFAULT bg-light-error-container text-light-on-error-container px-3.5 py-2.5 font-body text-body-sm"
                  >
                    {otpError}
                  </div>
                )}

                {verified && (
                  <div className="rounded-DEFAULT bg-success-container text-on-success-container px-3.5 py-2.5 font-body text-body-sm">
                    Email verified! Routing to Campus Stores...
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verified || isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {isSubmitting ? 'Verifying...' : 'Verify & continue'}
                </button>

                <div className="flex items-center justify-between pt-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setStep('details')}
                    className="font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    ← Edit email
                  </button>
                  <button
                    type="button"
                    disabled={resendCount >= MAX_RESENDS || verified || isSubmitting}
                    onClick={handleResend}
                    className="font-label text-label-sm text-light-primary hover:underline disabled:text-light-on-surface-variant disabled:no-underline cursor-pointer"
                  >
                    {resendCount >= MAX_RESENDS
                      ? 'Resend limit reached'
                      : `Resend OTP (${MAX_RESENDS - resendCount} left)`}
                  </button>
                </div>
              </form>
            </section>
          )}
        </section>
      </main>

      <footer className="max-w-[1200px] w-full mx-auto text-center font-body text-body-sm text-light-on-surface-variant">
        Rituals Campus Pilot · Email OTP Verification
      </footer>
    </div>
  );
}
