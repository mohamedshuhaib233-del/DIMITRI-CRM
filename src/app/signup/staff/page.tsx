'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Briefcase, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BackButton } from '@/components/ui/BackButton';
import { PhotoUploader } from '@/components/ui/PhotoUploader';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { STAFF_CATEGORIES, STAFF_CATEGORY_LABELS } from '@/lib/constants';

interface Branch {
  id: string;
  name: string;
}

function StaffSignupForm() {
  const searchParams = useSearchParams();
  const initialBranchId = searchParams.get('branchId') ?? '';

  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [photoFileId, setPhotoFileId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [category, setCategory] = useState<string>('TEACHING');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!photoFileId) {
      setError('Please upload and crop your profile photo.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          dateOfBirth,
          registerNumber,
          branchId,
          category,
          photoFileId,
          password,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Registration failed.');
      setSuccessMsg(json.data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  if (successMsg) {
    return (
      <div className="max-w-md w-full dd-card p-8 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-full bg-emerald-50 text-status-success flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-olive">Staff Account Created</h2>
        <p className="text-sm text-ink-secondary leading-relaxed">{successMsg}</p>
        <div className="pt-2 flex flex-col gap-2">
          <Link href={`/login?branchId=${encodeURIComponent(branchId)}`} className="dd-btn-primary w-full">
            Go to Login
          </Link>
          <Link href="/" className="dd-btn-secondary w-full">
            Back to Branch Selection
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl w-full dd-card p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-12 w-12 rounded-xl bg-olive text-cream flex items-center justify-center">
          <Briefcase className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-bold text-olive">Staff Registration</h1>
          <p className="text-xs text-ink-secondary">Category determines your permissions · Instant login after registration</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <PhotoUploader value={photoFileId} onChange={setPhotoFileId} required />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="dd-label">Full Name *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter full name"
              required
              className="dd-input"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="dd-label">Phone Number * (Used for OTP Login)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit Indian mobile number"
              autoComplete="tel"
              required
              className="dd-input"
            />
            <p className="text-[11px] text-ink-secondary mt-1">
              Your profile &amp; details will be permanently linked to this mobile number for quick OTP login.
            </p>
          </div>

          <div>
            <label className="dd-label">Date of Birth *</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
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
              placeholder="e.g. STF-NLB-105"
              required
              className="dd-input uppercase"
            />
          </div>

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

          <div>
            <label className="dd-label">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
              className="dd-input"
            >
              {STAFF_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {STAFF_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="dd-label">Password *</label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="dd-input pr-10"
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
              required
              minLength={6}
              autoComplete="new-password"
              className="dd-input"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-status-error">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="dd-btn-primary w-full py-3">
          {loading ? 'Submitting Registration...' : 'Create Staff Account'}
        </button>
      </form>
    </div>
  );
}

function SignupHeaderBack() {
  const searchParams = useSearchParams();
  const qs = new URLSearchParams();
  const bid = searchParams.get('branchId');
  const bslug = searchParams.get('branchSlug');
  if (bid) qs.set('branchId', bid);
  if (bslug) qs.set('branchSlug', bslug);
  return <BackButton label="Back" fallbackHref={qs.toString() ? `/signup?${qs.toString()}` : '/signup'} />;
}

export default function StaffSignupPage() {
  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <header className="w-full border-b border-border-olive bg-cream-off/90 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <BrandLogo variant="dark" size="md" />
          <Suspense fallback={null}>
            <SignupHeaderBack />
          </Suspense>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense fallback={<LoadingSpinner />}>
          <StaffSignupForm />
        </Suspense>
      </main>
    </div>
  );
}
