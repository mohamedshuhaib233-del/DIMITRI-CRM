'use client';

import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'olive' | 'success' | 'warning' | 'error';
  onClick?: () => void;
}

export function StatCard({ label, value, subtitle, icon: Icon, tone = 'olive', onClick }: StatCardProps) {
  const iconCls =
    tone === 'success'
      ? 'bg-emerald-50 text-status-success'
      : tone === 'warning'
        ? 'bg-amber-50 text-status-warning'
        : tone === 'error'
          ? 'bg-red-50 text-status-error'
          : 'bg-olive-light text-olive';

  const interactive = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      className={`dd-card p-5 flex items-start justify-between gap-4 ${
        interactive ? 'cursor-pointer hover:shadow-card-hover hover:-translate-y-0.5 hover:border-olive-muted' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{label}</p>
        <p className="mt-2 text-2xl font-bold text-ink truncate">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-ink-secondary">{subtitle}</p>}
      </div>
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${iconCls}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
