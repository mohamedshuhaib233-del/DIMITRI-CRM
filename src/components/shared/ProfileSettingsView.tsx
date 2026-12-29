'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, LogOut, Save } from 'lucide-react';
import { PhotoUploader } from '@/components/ui/PhotoUploader';
import { PasskeySettings } from './PasskeySettings';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateIST, ROLE_LABELS, STAFF_CATEGORY_LABELS, type StaffCategory, type UserRole } from '@/lib/constants';
import type { ClientUser } from '@/components/layout/AppShell';

interface ProfileSettingsViewProps {
  user: ClientUser;
  mode: 'profile' | 'settings';
  onUpdated?: () => void;
  extraProfile?: {
    dateOfBirth?: string | null;
    createdAt?: string | null;
    status?: string;
    courseName?: string;
    courseDuration?: string;
    courseStartDate?: string;
    courseEndDate?: string;
  };
}

export function ProfileSettingsView({ user, mode, onUpdated, extraProfile }: ProfileSettingsViewProps) {
  const router = useRouter();
  const [photoFileId, setPhotoFileId] = useState<string | null>(user.photoFileId);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [email, setEmail] = useState(user.email ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const payload: Record<string, unknown> = { photoFileId, email };
      if (user.role !== 'FOUNDER' && phone.trim()) {
        payload.phone = phone.trim();
      }
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not update profile.');
      setProfileMsg({ type: 'ok', text: 'Profile saved successfully.' });
      onUpdated?.();
      router.refresh();
    } catch (err) {
      setProfileMsg({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    setPwdMsg(null);
    try {
      const res = await fetch('/api/auth/password/change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Password change failed.');
      setPwdMsg({ type: 'ok', text: json.data.message });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwdMsg({ type: 'err', text: err instanceof Error ? err.message : 'Password change failed.' });
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Full Profile Card */}
      <div className="dd-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <Avatar name={user.fullName} photoFileId={photoFileId} size="xl" />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-olive">{user.fullName}</h2>
              <StatusBadge status={extraProfile?.status ?? 'ACTIVE'} />
            </div>
            <p className="text-sm font-medium text-ink-secondary mt-1">
              {ROLE_LABELS[user.role as UserRole]}
              {user.staffCategory ? ` · ${STAFF_CATEGORY_LABELS[user.staffCategory as StaffCategory] ?? user.staffCategory}` : ''}
              {' · '}
              {user.branchName ? `${user.branchName} Branch` : 'All Branches (Institution-Wide)'}
            </p>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-cream-off rounded-lg px-3 py-2 border border-border-olive">
                <span className="text-ink-secondary block">Register Number</span>
                <span className="font-semibold text-ink">{user.registerNumber ?? '—'}</span>
              </div>
              <div className="bg-cream-off rounded-lg px-3 py-2 border border-border-olive">
                <span className="text-ink-secondary block">Phone (OTP Login)</span>
                <span className="font-semibold text-ink">{user.phone ? `+91 ${user.phone}` : 'Not linked'}</span>
              </div>
              <div className="bg-cream-off rounded-lg px-3 py-2 border border-border-olive">
                <span className="text-ink-secondary block">Date of Birth</span>
                <span className="font-semibold text-ink">{formatDateIST(extraProfile?.dateOfBirth)}</span>
              </div>
              <div className="bg-cream-off rounded-lg px-3 py-2 border border-border-olive">
                <span className="text-ink-secondary block">Joined Date</span>
                <span className="font-semibold text-ink">{formatDateIST(extraProfile?.createdAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {mode === 'profile' && (
        <form onSubmit={saveProfile} className="dd-card p-6 space-y-5">
          <h3 className="text-base font-semibold text-olive">Update Profile Photo & Contact</h3>
          <PhotoUploader value={photoFileId} onChange={setPhotoFileId} label="Profile Photo" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div>
              <label className="dd-label">
                Phone Number (OTP Login){user.role === 'FOUNDER' ? ' · Locked' : ''}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit Indian mobile number"
                disabled={user.role === 'FOUNDER'}
                className="dd-input disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <p className="text-[11px] text-ink-secondary mt-1">
                {user.role === 'FOUNDER'
                  ? 'Authorized Founder phone number cannot be changed here.'
                  : 'Link your mobile number to log in anytime with a 6-digit OTP.'}
              </p>
            </div>
            <div>
              <label className="dd-label">Email Address (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="dd-input"
              />
            </div>
          </div>
          {profileMsg && (
            <p className={`text-xs font-medium ${profileMsg.type === 'ok' ? 'text-status-success' : 'text-status-error'}`}>
              {profileMsg.text}
            </p>
          )}
          <button type="submit" disabled={savingProfile} className="dd-btn-primary">
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      )}

      {mode === 'settings' && (
        <>
          <form onSubmit={saveProfile} className="dd-card p-6 space-y-4">
            <h3 className="text-base font-semibold text-olive">Profile Photo</h3>
            <PhotoUploader value={photoFileId} onChange={setPhotoFileId} label="Profile Photo" />
            {profileMsg && (
              <p className={`text-xs font-medium ${profileMsg.type === 'ok' ? 'text-status-success' : 'text-status-error'}`}>
                {profileMsg.text}
              </p>
            )}
            <button type="submit" disabled={savingProfile} className="dd-btn-primary">
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Photo'}
            </button>
          </form>

          <form onSubmit={changePassword} className="dd-card p-6 space-y-4">
            <h3 className="text-base font-semibold text-olive flex items-center gap-2">
              <KeyRound className="h-5 w-5" /> Change Password
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="dd-label">Current Password</label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="dd-input"
                />
              </div>
              <div>
                <label className="dd-label">New Password</label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  className="dd-input"
                />
              </div>
              <div>
                <label className="dd-label">Confirm Password</label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  className="dd-input"
                />
              </div>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                className="dd-btn-ghost text-xs"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showPwd ? 'Hide Passwords' : 'Show Passwords'}
              </button>
              <button type="submit" disabled={savingPwd} className="dd-btn-primary">
                {savingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </div>
            {pwdMsg && (
              <p className={`text-xs font-medium ${pwdMsg.type === 'ok' ? 'text-status-success' : 'text-status-error'}`}>
                {pwdMsg.text}
              </p>
            )}
          </form>

          <PasskeySettings />

          <div className="dd-card p-6 flex items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold text-ink">Sign Out</h4>
              <p className="text-xs text-ink-secondary">End your active session on this device.</p>
            </div>
            <button type="button" onClick={handleLogout} className="dd-btn-danger">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </>
      )}
    </div>
  );
}
