'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { startAuthentication } from '@simplewebauthn/browser';
import {
  Briefcase,
  Crown,
  Eye,
  EyeOff,
  Fingerprint,
  GraduationCap,
  KeyRound,
  Shield,
  Smartphone,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BackButton } from '@/components/ui/BackButton';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ROLE_LABELS, type UserRole } from '@/lib/constants';
import {
  clearRememberedAccount,
  loadRememberedAccount,
  saveRememberedAccount,
  type SavedAccount,
} from '@/lib/saved-account';

interface Branch {
  id: string;
  name: string;
  slug: string;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialBranchId = searchParams.get('branchId') ?? '';

  const [branches, setBranches] = useState<Branch[]>([]);
  const [savedAccount, setSavedAccount] = useState<SavedAccount | null>(null);
  const [quickPassword, setQuickPassword] = useState('');
  const [loginMode, setLoginMode] = useState<'QUICK' | 'OTP' | 'PASSWORD'>('OTP');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [branchId, setBranchId] = useState(initialBranchId);

  // OTP Login state
  const [otpPhone, setOtpPhone] = useState('');
  const [otpStep, setOtpStep] = useState<'PHONE' | 'OTP'>('PHONE');
  const [otpCode, setOtpCode] = useState('');
  const [otpDevCode, setOtpDevCode] = useState<string | null>(null);
  const [otpAccountInfo, setOtpAccountInfo] = useState<{
    normalizedPhone: string;
    fullName: string;
    role: string;
    branchName: string;
  } | null>(null);
  const [otpRememberMe, setOtpRememberMe] = useState(true);
  const [otpLoading, setOtpLoading] = useState(false);

  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPwd, setShowPwd] = useState(false);

  const [loading, setLoading] = useState(false);
  const [bioLoading, setBioLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recovery modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [recStep, setRecStep] = useState<'PHONE' | 'OTP'>('PHONE');
  const [recPhone, setRecPhone] = useState('');
  const [recOtp, setRecOtp] = useState('');
  const [recPassword, setRecPassword] = useState('');
  const [recConfirm, setRecConfirm] = useState('');
  const [recDevOtp, setRecDevOtp] = useState<string | null>(null);
  const [recMsg, setRecMsg] = useState<string | null>(null);
  const [recErr, setRecErr] = useState<string | null>(null);

  useEffect(() => {
    const remembered = loadRememberedAccount();
    if (remembered) {
      setSavedAccount(remembered);
      setLoginMode('QUICK');
    }
  }, []);

  useEffect(() => {
    fetch('/api/branches')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) {
          setBranches(j.data);
          if (!branchId && j.data.length > 0) setBranchId(j.data[0].id);
        }
      });
  }, [branchId]);

  const handleOtpInitiate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setOtpLoading(true);
    setError(null);
    setOtpDevCode(null);
    try {
      const res = await fetch('/api/auth/login/otp/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: otpPhone }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not send OTP.');
      setOtpAccountInfo({
        normalizedPhone: json.data.normalizedPhone,
        fullName: json.data.fullName,
        role: json.data.role,
        branchName: json.data.branchName,
      });
      if (json.data.devOtp) setOtpDevCode(json.data.devOtp);
      setOtpCode('');
      setOtpStep('OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: otpAccountInfo?.normalizedPhone ?? otpPhone,
          otp: otpCode,
          rememberMe: otpRememberMe,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'OTP verification failed.');
      if (json.data.user) saveRememberedAccount(json.data.user);
      router.push(json.data.redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleQuickUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!savedAccount) return;
    setLoading(true);
    setError(null);
    try {
      const payload =
        savedAccount.role === 'FOUNDER'
          ? {
              role: 'FOUNDER',
              phone: savedAccount.phone ?? '',
              password: quickPassword,
              rememberMe: true,
            }
          : {
              role: savedAccount.role,
              branchId: savedAccount.branchId ?? '',
              fullName: savedAccount.fullName,
              registerNumber: savedAccount.registerNumber ?? '',
              password: quickPassword,
              rememberMe: true,
            };

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Incorrect password.');
      if (json.data.user) saveRememberedAccount(json.data.user);
      router.push(json.data.redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = () => {
    clearRememberedAccount();
    setSavedAccount(null);
    setQuickPassword('');
    setError(null);
    setLoginMode('OTP');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload =
        role === 'FOUNDER'
          ? { role: 'FOUNDER', phone, password, rememberMe }
          : { role, branchId, fullName, registerNumber, password, rememberMe };

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Login failed.');

      if (json.data.user) saveRememberedAccount(json.data.user);
      router.push(json.data.redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setBioLoading(true);
    setError(null);
    try {
      const optRes = await fetch('/api/webauthn/login/options', { method: 'POST' });
      const optJson = await optRes.json();
      if (!optRes.ok || !optJson.ok) throw new Error(optJson.error || 'Could not start biometric login.');

      const assertion = await startAuthentication({ optionsJSON: optJson.data });

      const verRes = await fetch('/api/webauthn/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response: assertion }),
      });
      const verJson = await verRes.json();
      if (!verRes.ok || !verJson.ok) throw new Error(verJson.error || 'Biometric login failed.');

      if (verJson.data.user) saveRememberedAccount(verJson.data.user);
      router.push(verJson.data.redirectTo);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Biometric login cancelled or no passkey registered on this device.'
      );
    } finally {
      setBioLoading(false);
    }
  };

  const handleFounderRecoveryInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecErr(null);
    setRecMsg(null);
    const res = await fetch('/api/auth/password/recovery/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: recPhone }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setRecErr(json.error || 'Failed to initiate recovery.');
      return;
    }
    if (json.data.devOtp) setRecDevOtp(json.data.devOtp);
    setRecStep('OTP');
  };

  const handleFounderRecoveryVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecErr(null);
    const res = await fetch('/api/auth/password/recovery/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: recPhone,
        otp: recOtp,
        newPassword: recPassword,
        confirmPassword: recConfirm,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setRecErr(json.error || 'Recovery failed.');
      return;
    }
    setRecMsg(json.data.message);
  };

  const roleCards: Array<{ key: UserRole; label: string; icon: typeof Crown }> = [
    { key: 'FOUNDER', label: 'Founder', icon: Crown },
    { key: 'ADMIN', label: 'Admins', icon: Shield },
    { key: 'STAFF', label: 'Staffs', icon: Briefcase },
    { key: 'STUDENT', label: 'Students', icon: GraduationCap },
  ];

  return (
    <div className="max-w-xl w-full dd-card p-6 sm:p-8">
      <div className="text-center mb-6">
        <h1 className="font-serif text-3xl font-bold text-olive">
          {loginMode === 'QUICK' && savedAccount ? 'Welcome Back' : 'Portal Login'}
        </h1>
        <p className="text-xs text-ink-secondary mt-1">
          {loginMode === 'QUICK' && savedAccount
            ? 'Enter your signup password to open your dashboard'
            : 'Sign in to DIMITRI DESIGN using your mobile number & OTP or password'}
        </p>
      </div>

      {/* Login Mode Toggle */}
      {loginMode === 'QUICK' && savedAccount ? (
        <form onSubmit={handleQuickUnlock} className="space-y-4">
          <div className="flex items-center gap-3.5 rounded-2xl bg-cream-off border border-border-olive p-4">
            <Avatar name={savedAccount.fullName} photoFileId={savedAccount.photoFileId} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-base text-olive truncate">{savedAccount.fullName}</p>
              <p className="text-xs text-ink-secondary mt-0.5">
                {ROLE_LABELS[savedAccount.role]}
                {savedAccount.branchName ? ` · ${savedAccount.branchName} Branch` : ' · All Branches'}
              </p>
              <p className="text-[11px] font-mono text-ink-secondary mt-0.5">
                {savedAccount.phone ? `+91 ${savedAccount.phone}` : savedAccount.registerNumber}
              </p>
            </div>
          </div>

          <div>
            <label className="dd-label">Password *</label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={quickPassword}
                onChange={(e) => setQuickPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                autoFocus
                required
                className="dd-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                className="absolute right-3 top-2.5 text-ink-secondary hover:text-olive"
                aria-label={showPwd ? 'Hide password' : 'Show password'}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="dd-btn-primary w-full py-3">
            {loading ? 'Unlocking...' : 'Enter Dashboard'}
          </button>

          <button
            type="button"
            onClick={handlePasskeyLogin}
            disabled={bioLoading}
            className="dd-btn-secondary w-full py-2.5"
          >
            <Fingerprint className="h-4 w-4" />
            {bioLoading ? 'Waiting for Face ID / Passkey...' : 'Login with Face ID / Passkey'}
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setLoginMode('OTP');
                setError(null);
              }}
              className="font-semibold text-olive hover:underline"
            >
              Use Phone + OTP
            </button>
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="text-ink-secondary hover:text-olive font-medium"
            >
              Switch Account
            </button>
          </div>
        </form>
      ) : (
        <>
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-cream-off border border-border-olive mb-6">
        <button
          type="button"
          onClick={() => {
            setLoginMode('OTP');
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs font-semibold transition-all ${
            loginMode === 'OTP'
              ? 'bg-olive text-cream shadow-sm'
              : 'text-olive hover:bg-olive-light'
          }`}
        >
          <Smartphone className="h-4 w-4" />
          Phone + OTP Login
        </button>
        <button
          type="button"
          onClick={() => {
            setLoginMode('PASSWORD');
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs font-semibold transition-all ${
            loginMode === 'PASSWORD'
              ? 'bg-olive text-cream shadow-sm'
              : 'text-olive hover:bg-olive-light'
          }`}
        >
          <KeyRound className="h-4 w-4" />
          Password Login
        </button>
      </div>

      {loginMode === 'OTP' ? (
        <div className="space-y-4">
          {otpStep === 'PHONE' ? (
            <form onSubmit={handleOtpInitiate} className="space-y-4">
              <div>
                <label className="dd-label">Registered Phone Number *</label>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-3 py-2.5 rounded-xl border border-border-olive bg-cream-off text-sm font-semibold text-olive">
                    +91
                  </span>
                  <input
                    type="tel"
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    placeholder="Enter 10-digit mobile number"
                    autoComplete="tel"
                    required
                    className="dd-input flex-1"
                  />
                </div>
                <p className="text-[11px] text-ink-secondary mt-1.5">
                  Works for Founder, Admin, Staff &amp; Student accounts linked to a mobile number.
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={otpRememberMe}
                  onChange={(e) => setOtpRememberMe(e.target.checked)}
                  className="rounded border-border-olive accent-[#455230]"
                />
                Remember me (30 days)
              </label>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
                  {error}
                </div>
              )}

              <button type="submit" disabled={otpLoading} className="dd-btn-primary w-full py-3">
                {otpLoading ? 'Sending OTP...' : 'Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleOtpVerify} className="space-y-4">
              {otpAccountInfo && (
                <div className="rounded-xl bg-cream-off border border-border-olive p-3.5 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-olive truncate">{otpAccountInfo.fullName}</p>
                    <p className="text-ink-secondary mt-0.5">
                      {otpAccountInfo.role} · {otpAccountInfo.branchName} · +91 {otpAccountInfo.normalizedPhone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('PHONE');
                      setOtpCode('');
                      setOtpDevCode(null);
                      setError(null);
                    }}
                    className="text-xs font-semibold text-olive hover:underline shrink-0"
                  >
                    Change
                  </button>
                </div>
              )}

              {otpDevCode && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-status-warning flex items-center justify-between gap-2">
                  <span>
                    Dev Mode OTP: <strong className="font-mono text-sm text-ink tracking-widest">{otpDevCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOtpCode(otpDevCode)}
                    className="text-[11px] font-semibold underline text-olive shrink-0"
                  >
                    Auto-fill
                  </button>
                </div>
              )}

              <div>
                <label className="dd-label">Enter 6-Digit OTP *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  autoComplete="one-time-code"
                  required
                  className="dd-input font-mono text-center text-lg tracking-[0.4em]"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
                  {error}
                </div>
              )}

              <button type="submit" disabled={otpLoading || otpCode.length !== 6} className="dd-btn-primary w-full py-3">
                {otpLoading ? 'Verifying OTP...' : 'Verify & Login'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('PHONE');
                    setOtpCode('');
                    setOtpDevCode(null);
                    setError(null);
                  }}
                  className="text-ink-secondary hover:text-olive font-medium"
                >
                  ← Change Number
                </button>
                <button
                  type="button"
                  disabled={otpLoading}
                  onClick={() => handleOtpInitiate()}
                  className="font-semibold text-olive hover:underline"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border-olive" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="bg-white px-3 text-ink-secondary">Or Biometric</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePasskeyLogin}
            disabled={bioLoading}
            className="dd-btn-secondary w-full py-2.5"
          >
            <Fingerprint className="h-4 w-4" />
            {bioLoading ? 'Waiting for Face ID / Passkey...' : 'Login with Face ID / Passkey'}
          </button>
        </div>
      ) : (
        <>
          {/* 4 Role Options */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
        {roleCards.map((rc) => {
          const Icon = rc.icon;
          const active = role === rc.key;
          return (
            <button
              key={rc.key}
              type="button"
              onClick={() => {
                setRole(rc.key);
                setError(null);
              }}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all ${
                active
                  ? 'bg-olive text-cream border-olive shadow-sm'
                  : 'bg-cream-off text-olive border-border-olive hover:bg-olive-light'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{rc.label}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleLogin} className="space-y-4">
        {role === 'FOUNDER' ? (
          <div>
            <label className="dd-label">Authorized Phone Number *</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter founder mobile number"
              autoComplete="tel"
              required
              className="dd-input"
            />
          </div>
        ) : (
          <>
            <div>
              <label className="dd-label">Branch *</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                required
                className="dd-input"
              >
                <option value="">Select Branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="dd-label">Full Name *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Registered full name"
                  autoComplete="name"
                  required
                  className="dd-input"
                />
              </div>

              <div>
                <label className="dd-label">Register Number *</label>
                <input
                  type="text"
                  value={registerNumber}
                  onChange={(e) => setRegisterNumber(e.target.value)}
                  placeholder="e.g. STU-NLB-2026-01"
                  autoComplete="username"
                  required
                  className="dd-input uppercase"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="dd-label">Password *</label>
          <div className="relative">
            <input
              type={showPwd ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              className="dd-input pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPwd((s) => !s)}
              className="absolute right-3 top-2.5 text-ink-secondary hover:text-olive"
              aria-label={showPwd ? 'Hide password' : 'Show password'}
            >
              {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-border-olive accent-[#455230]"
            />
            Remember me (30 days)
          </label>
          <button
            type="button"
            onClick={() => {
              setForgotOpen(true);
              setRecStep('PHONE');
              setRecErr(null);
              setRecMsg(null);
            }}
            className="font-semibold text-olive hover:underline"
          >
            Forgot password?
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="dd-btn-primary w-full py-3">
          {loading ? 'Signing In...' : 'Login'}
        </button>

        <div className="relative py-2">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border-olive" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
            <span className="bg-white px-3 text-ink-secondary">Or Biometric</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePasskeyLogin}
          disabled={bioLoading}
          className="dd-btn-secondary w-full py-2.5"
        >
          <Fingerprint className="h-4 w-4" />
          {bioLoading ? 'Waiting for Face ID / Passkey...' : 'Login with Face ID / Passkey'}
        </button>
      </form>
        </>
      )}
        </>
      )}

      <div className="mt-6 pt-5 border-t border-border-olive text-center text-xs text-ink-secondary">
        Don&apos;t have an account yet?{' '}
        <Link
          href={branchId ? `/signup?branchId=${encodeURIComponent(branchId)}` : '/signup'}
          className="font-semibold text-olive hover:underline"
        >
          Sign Up
        </Link>
      </div>

      {/* Forgot Password / Founder Recovery Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Account Recovery"
        subtitle={
          role === 'FOUNDER'
            ? 'Verify authorized founder mobile number via OTP to reset password'
            : 'Password recovery instructions'
        }
        size="sm"
      >
        {role !== 'FOUNDER' ? (
          <div className="space-y-3 text-xs text-ink-secondary leading-relaxed">
            <p>
              For security of Student, Staff, and Admin records, please contact your{' '}
              <strong className="text-ink">Branch Administrator</strong> or the{' '}
              <strong className="text-ink">Founder</strong> to verify your identity and reset your password.
            </p>
            <button type="button" onClick={() => setForgotOpen(false)} className="dd-btn-primary w-full">
              Close
            </button>
          </div>
        ) : recMsg ? (
          <div className="space-y-4 text-center">
            <p className="text-sm font-semibold text-status-success">{recMsg}</p>
            <button type="button" onClick={() => setForgotOpen(false)} className="dd-btn-primary w-full">
              Return to Login
            </button>
          </div>
        ) : recStep === 'PHONE' ? (
          <form onSubmit={handleFounderRecoveryInitiate} className="space-y-4">
            <div>
              <label className="dd-label">Authorized Founder Phone</label>
              <input
                type="tel"
                value={recPhone}
                onChange={(e) => setRecPhone(e.target.value)}
                required
                className="dd-input"
              />
            </div>
            {recErr && <p className="text-xs text-status-error">{recErr}</p>}
            <button type="submit" className="dd-btn-primary w-full">
              Send Recovery OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleFounderRecoveryVerify} className="space-y-3">
            {recDevOtp && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-status-warning">
                Dev Mode OTP: <strong className="font-mono text-ink">{recDevOtp}</strong>
              </div>
            )}
            <div>
              <label className="dd-label">6-Digit OTP</label>
              <input
                type="text"
                maxLength={6}
                value={recOtp}
                onChange={(e) => setRecOtp(e.target.value)}
                required
                className="dd-input font-mono text-center"
              />
            </div>
            <div>
              <label className="dd-label">New Password</label>
              <input
                type="password"
                minLength={6}
                value={recPassword}
                onChange={(e) => setRecPassword(e.target.value)}
                required
                className="dd-input"
              />
            </div>
            <div>
              <label className="dd-label">Confirm Password</label>
              <input
                type="password"
                minLength={6}
                value={recConfirm}
                onChange={(e) => setRecConfirm(e.target.value)}
                required
                className="dd-input"
              />
            </div>
            {recErr && <p className="text-xs text-status-error">{recErr}</p>}
            <button type="submit" className="dd-btn-primary w-full">
              Reset Password
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}

function LoginHeaderBack() {
  const searchParams = useSearchParams();
  const branchSlug = searchParams.get('branchSlug');
  return <BackButton label="Back" fallbackHref={branchSlug ? `/branch/${branchSlug}` : '/'} />;
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <header className="w-full border-b border-border-olive bg-cream-off/90 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <BrandLogo variant="dark" size="md" />
          <Suspense fallback={null}>
            <LoginHeaderBack />
          </Suspense>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense fallback={<LoadingSpinner />}>
          <LoginFormContent />
        </Suspense>
      </main>
    </div>
  );
}
