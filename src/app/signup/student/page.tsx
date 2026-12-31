'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BackButton } from '@/components/ui/BackButton';
import { PhotoUploader } from '@/components/ui/PhotoUploader';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import {
  computeSuggestedEndDate,
  COURSE_DURATION_LABELS,
  COURSE_DURATIONS,
  formatINR,
  type CourseDuration,
} from '@/lib/constants';

interface Branch {
  id: string;
  name: string;
}

interface CourseItem {
  id: string;
  name: string;
  code: string;
  duration: CourseDuration;
  startDate: string;
  endDate: string;
  admissionFee: number;
  monthlyFee: number;
  otherFee: number;
}

function StudentSignupForm() {
  const searchParams = useSearchParams();
  const initialBranchId = searchParams.get('branchId') ?? '';

  const [branches, setBranches] = useState<Branch[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [courseId, setCourseId] = useState('');
  const [courseDuration, setCourseDuration] = useState<CourseDuration>('1_YEAR');
  const [courseStartDate, setCourseStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [courseEndDate, setCourseEndDate] = useState(() =>
    computeSuggestedEndDate(new Date().toISOString().slice(0, 10), '1_YEAR')
  );

  const [photoFileId, setPhotoFileId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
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

  useEffect(() => {
    if (!branchId) return;
    fetch(`/api/courses/public?branchId=${encodeURIComponent(branchId)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) {
          setCourses(j.data);
          if (j.data.length > 0) {
            const first: CourseItem = j.data[0];
            setCourseId(first.id);
            setCourseDuration(first.duration);
            setCourseEndDate(computeSuggestedEndDate(courseStartDate, first.duration));
          } else {
            setCourseId('');
          }
        }
      });
  }, [branchId]);

  const handleCourseSelect = (id: string) => {
    setCourseId(id);
    const c = courses.find((item) => item.id === id);
    if (c) {
      setCourseDuration(c.duration);
      setCourseEndDate(computeSuggestedEndDate(courseStartDate, c.duration));
    }
  };

  const handleDurationChange = (dur: CourseDuration) => {
    setCourseDuration(dur);
    setCourseEndDate(computeSuggestedEndDate(courseStartDate, dur));
  };

  const handleStartDateChange = (val: string) => {
    setCourseStartDate(val);
    setCourseEndDate(computeSuggestedEndDate(val, courseDuration));
  };

  const selectedCourse = courses.find((c) => c.id === courseId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!photoFileId) {
      setError('Please upload and crop your profile photo.');
      return;
    }
    if (!courseId) {
      setError('Please select a course available in your branch.');
      return;
    }
    if (new Date(courseEndDate) <= new Date(courseStartDate)) {
      setError('Course end date must be after start date.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup/student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          dateOfBirth,
          registerNumber,
          branchId,
          courseId,
          courseDuration,
          courseStartDate,
          courseEndDate,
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
        <h2 className="font-serif text-2xl font-bold text-olive">Enrollment Successful</h2>
        <p className="text-sm text-ink-secondary leading-relaxed">{successMsg}</p>
        <div className="pt-2 flex flex-col gap-2">
          <Link href={`/login?branchId=${encodeURIComponent(branchId)}`} className="dd-btn-primary w-full">
            Login to Student Dashboard
          </Link>
          <Link href="/" className="dd-btn-secondary w-full">
            Back to Branch Selection
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl w-full dd-card p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-12 w-12 rounded-xl bg-olive text-cream flex items-center justify-center">
          <GraduationCap className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-2xl font-bold text-olive">Student Registration</h1>
          <p className="text-xs text-ink-secondary">
            Automatically links your profile, course list, attendance roster &amp; fee schedule
          </p>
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
              placeholder="Enter student full name"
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
              Your profile, course progress, attendance &amp; fees are permanently linked to this mobile number for OTP login.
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
              placeholder="e.g. STU-NLB-2026-10"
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
            <label className="dd-label">Course Name *</label>
            <select
              value={courseId}
              onChange={(e) => handleCourseSelect(e.target.value)}
              required
              className="dd-input"
            >
              <option value="">{courses.length ? 'Select Course' : 'No active courses in branch'}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="dd-label">
              Course Duration * {selectedCourse ? '(Auto-filled)' : ''}
            </label>
            <select
              value={selectedCourse ? selectedCourse.duration : courseDuration}
              onChange={(e) => handleDurationChange(e.target.value as CourseDuration)}
              disabled={Boolean(selectedCourse)}
              required
              className={`dd-input ${
                selectedCourse ? 'bg-cream-off font-semibold text-olive cursor-not-allowed' : ''
              }`}
            >
              {COURSE_DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {COURSE_DURATION_LABELS[d]}
                </option>
              ))}
            </select>
            {selectedCourse && (
              <p className="text-[11px] text-ink-secondary mt-1">
                Automatically set to <strong className="text-olive">{COURSE_DURATION_LABELS[selectedCourse.duration]}</strong> for {selectedCourse.name}.
              </p>
            )}
          </div>

          <div>
            <label className="dd-label">Course Start Date *</label>
            <input
              type="date"
              value={courseStartDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              required
              className="dd-input"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="dd-label">Course End Date * (Auto-suggested, editable)</label>
            <input
              type="date"
              value={courseEndDate}
              onChange={(e) => setCourseEndDate(e.target.value)}
              required
              className="dd-input"
            />
          </div>

          {selectedCourse && (
            <div className="sm:col-span-2 rounded-xl bg-cream-off border border-border-olive p-3.5 text-xs grid grid-cols-3 gap-2">
              <div>
                <span className="text-ink-secondary block">Admission Fee</span>
                <span className="font-bold text-olive">{formatINR(selectedCourse.admissionFee)}</span>
              </div>
              <div>
                <span className="text-ink-secondary block">Monthly Fee (Due 10th)</span>
                <span className="font-bold text-olive">{formatINR(selectedCourse.monthlyFee)}</span>
              </div>
              <div>
                <span className="text-ink-secondary block">Other Fee</span>
                <span className="font-bold text-olive">{formatINR(selectedCourse.otherFee)}</span>
              </div>
            </div>
          )}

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
          {loading ? 'Enrolling Student...' : 'Complete Student Registration'}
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

export default function StudentSignupPage() {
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
          <StudentSignupForm />
        </Suspense>
      </main>
    </div>
  );
}
