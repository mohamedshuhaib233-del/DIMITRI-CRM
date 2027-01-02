'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Crown, Eye, EyeOff, KeyRound, Phone, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BackButton } from '@/components/ui/BackButton';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { saveRememberedAccount } from '@/lib/saved-account';

function FounderSignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const branchId = searchParams.get('branchId');
  const branchSlug = searchParams.get('branchSlug');
  const backQs = new URLSearchParams();
  if (branchId) backQs.set('branchId', branchId);
  if (branchSlug) backQs.set('branchSlug', branchSlug);
  const signupBackHref = backQs.toString() ? `/signup?${backQs.toString()}` : '/signup';
  const [step, setStep] = useState<'PHONE' | 'OTP'>('PHONE');
  const [phone, setPhone] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setDevOtp(null);
    try {
      const res = await fetch('/api/auth/signup/founder/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Unauthorized founder number.');
      }
      setNormalizedPhone(json.data.normalizedPhone);
      if (json.data.devOtp) setDevOtp(json.data.devOtp);
      setStep('OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/signup/founder/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalizedPhone || phone,
          otp,
          password,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Verification failed.');
      }
      if (json.data.user) saveRememberedAccount(json.data.user);
      router.push(json.data.redirectTo || '/dashboard/founder');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <header className="w-full border-b border-border-olive bg-cream-off/90 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <BrandLogo variant="dark" size="md" />
          <BackButton
            label={step === 'OTP' ? 'Back to Phone' : 'Back'}
            fallbackHref={signupBackHref}
            onClick={step === 'OTP' ? () => setStep('PHONE') : undefined}
          />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full dd-card p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-xl bg-olive text-cream flex items-center justify-center">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-olive">Founder Registration</h1>
              <p className="text-xs text-ink-secondary">Restricted to the authorized institution founder</p>
            </div>
          </div>

          {step === 'PHONE' ? (
            <form onSubmit={handleInitiate} className="space-y-4">
              <div>
                <label className="dd-label">
                  Phone Number <span className="text-status-error">*</span>
                </label>
                <div className="relative">
                  <Phone className="h-4 w-4 text-ink-secondary absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter authorized mobile number"
                    required
                    className="dd-input pl-10"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-ink-secondary">
                  Supports Indian formats (e.g. 10-digit or +91). Verified via OTP.
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="dd-btn-primary w-full py-3">
                {loading ? 'Verifying Number...' : 'Verify & Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4">
              <div className="rounded-xl bg-olive-light/70 border border-border-olive p-3 text-xs text-olive flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>OTP issued for +91 {normalizedPhone}</span>
              </div>

              {devOtp && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-status-warning">
                  <strong>Dev Mode OTP:</strong> No SMS provider configured. Use code{' '}
                  <span className="font-mono font-bold text-sm text-ink">{devOtp}</span>
                </div>
              )}

              <div>
                <label className="dd-label">6-Digit OTP *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit OTP"
                  required
                  className="dd-input tracking-[0.3em] font-mono text-center text-base"
                />
              </div>

              <div>
                <label className="dd-label">Create Password *</label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-ink-secondary absolute left-3.5 top-3" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="dd-input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-3 top-2.5 text-ink-secondary hover:text-olive"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="dd-label">Confirm Password *</label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="dd-input"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
                  {error}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('PHONE')}
                  className="dd-btn-secondary"
                  disabled={loading}
                >
                  Back
                </button>
                <button type="submit" disabled={loading} className="dd-btn-primary flex-1">
                  {loading ? 'Creating Account...' : 'Verify OTP & Activate'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

export default function FounderSignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-cream">
          <LoadingSpinner />
        </div>
      }
    >
      <FounderSignupContent />
    </Suspense>
  );
}
