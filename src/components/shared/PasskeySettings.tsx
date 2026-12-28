'use client';

import React, { useEffect, useState } from 'react';
import { startRegistration } from '@simplewebauthn/browser';
import { Fingerprint, ShieldCheck, Trash2, Plus } from 'lucide-react';
import { formatDateIST } from '@/lib/constants';

interface PasskeyItem {
  id: string;
  deviceName: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export function PasskeySettings() {
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [deviceName, setDeviceName] = useState('');
  const [loading, setLoading] = useState(false);
  const [supported, setSupported] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    const res = await fetch('/api/webauthn/credentials');
    if (res.ok) {
      const json = await res.json();
      if (json.ok) setPasskeys(json.data);
    }
  };

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && Boolean(window.PublicKeyCredential));
    load();
  }, []);

  const handleEnableBiometric = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const optRes = await fetch('/api/webauthn/register/options', { method: 'POST' });
      const optJson = await optRes.json();
      if (!optRes.ok || !optJson.ok) throw new Error(optJson.error || 'Could not start passkey setup.');

      const attestation = await startRegistration({ optionsJSON: optJson.data });

      const verRes = await fetch('/api/webauthn/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          response: attestation,
          deviceName: deviceName.trim() || 'This Device (Biometric)',
        }),
      });
      const verJson = await verRes.json();
      if (!verRes.ok || !verJson.ok) throw new Error(verJson.error || 'Biometric verification failed.');

      setDeviceName('');
      setMessage({ type: 'ok', text: verJson.data.message });
      load();
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Biometric registration cancelled or unavailable.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (id: string) => {
    await fetch(`/api/webauthn/credentials?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="dd-card p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-olive flex items-center gap-2">
            <Fingerprint className="h-5 w-5" />
            Face ID & Biometric Login (WebAuthn / Passkeys)
          </h3>
          <p className="text-xs text-ink-secondary mt-1">
            Use Face ID, Touch ID, Windows Hello, or Android biometrics to sign in securely without typing your password. No biometric images are stored on the server.
          </p>
        </div>
        <ShieldCheck className="h-6 w-6 text-olive shrink-0" />
      </div>

      {!supported ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-status-warning">
          This browser or device does not support WebAuthn Passkeys. Password login remains available as a fallback.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Device label (e.g. My iPhone / Office Laptop)"
            className="dd-input flex-1"
          />
          <button
            type="button"
            onClick={handleEnableBiometric}
            disabled={loading}
            className="dd-btn-primary shrink-0"
          >
            <Plus className="h-4 w-4" />
            {loading ? 'Waiting for Biometric...' : 'Enable Biometric Login'}
          </button>
        </div>
      )}

      {message && (
        <div
          className={`rounded-xl p-3 text-xs font-medium border ${
            message.type === 'ok'
              ? 'bg-emerald-50 text-status-success border-emerald-200'
              : 'bg-red-50 text-status-error border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-2.5">
          Registered Passkeys ({passkeys.length})
        </h4>
        {passkeys.length === 0 ? (
          <p className="text-xs text-ink-secondary bg-cream-off rounded-xl p-4 border border-border-olive">
            No passkeys registered yet. Click &ldquo;Enable Biometric Login&rdquo; above to link this device.
          </p>
        ) : (
          <div className="space-y-2">
            {passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-olive bg-cream-off px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{pk.deviceName}</p>
                  <p className="text-[11px] text-ink-secondary">
                    Added {formatDateIST(pk.createdAt)}
                    {pk.lastUsedAt ? ` · Last used ${formatDateIST(pk.lastUsedAt)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(pk.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-status-error hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
