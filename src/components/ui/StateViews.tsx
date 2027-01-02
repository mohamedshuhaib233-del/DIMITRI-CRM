'use client';

import React from 'react';
import { Loader2, Inbox } from 'lucide-react';

export function LoadingState({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
      <div className="h-12 w-12 rounded-2xl bg-olive-light/70 flex items-center justify-center mb-3">
        <Loader2 className="h-6 w-6 text-olive animate-spin" />
      </div>
      <p className="text-sm font-medium text-ink-secondary">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center rounded-xl border border-dashed border-border-olive bg-cream-off/60">
      <div className="h-12 w-12 rounded-2xl bg-olive-light/80 text-olive flex items-center justify-center mb-3">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="text-sm text-ink-secondary mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const s = (status || '').toUpperCase();
  let cls = 'bg-olive-light text-olive border-olive-pale';
  if (['PAID', 'ACTIVE', 'PRESENT', 'APPROVED', 'CONFIRMED', 'COMPLETED'].includes(s)) {
    cls = 'bg-status-success/10 text-status-success border-status-success/30';
  } else if (s === 'HALF_DAY') {
    cls = 'bg-olive-light text-olive border-olive-pale';
  } else if (s === 'LATE') {
    cls = 'bg-orange-50 text-orange-700 border-orange-200';
  } else if (['PENDING', 'PENDING_APPROVAL', 'LEAVE', 'UPCOMING', 'NOT_MARKED', 'ONGOING'].includes(s)) {
    cls = 'bg-status-warning/10 text-status-warning border-status-warning/30';
  } else if (['OVERDUE', 'ABSENT', 'DISABLED', 'REJECTED', 'VOID', 'INACTIVE'].includes(s)) {
    cls = 'bg-status-error/10 text-status-error border-status-error/30';
  }

  const display =
    label ??
    s
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cls}`}>
      {display}
    </span>
  );
}

export function Avatar({
  photoFileId,
  name,
  size = 'md',
  className = '',
}: {
  photoFileId?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const dims =
    size === 'xs'
      ? 'h-7 w-7 text-[11px]'
      : size === 'sm'
        ? 'h-9 w-9 text-xs'
        : size === 'lg'
          ? 'h-16 w-16 text-xl'
          : size === 'xl'
            ? 'h-24 w-24 text-2xl'
            : 'h-11 w-11 text-sm';

  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (photoFileId) {
    return (
      <img
        src={`/api/files/${photoFileId}`}
        alt={name || 'Profile photo'}
        className={`${dims} rounded-full object-cover border-2 border-olive-pale bg-olive-light shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-olive text-cream font-semibold flex items-center justify-center border-2 border-olive-pale shrink-0 ${className}`}
      aria-label={name || 'User'}
    >
      {initials || 'DD'}
    </div>
  );
}
