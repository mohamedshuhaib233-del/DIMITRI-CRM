'use client';

import React from 'react';
import { CheckCircle2, Clock, AlertCircle, MinusCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  label?: string;
  showIcon?: boolean;
}

export function StatusBadge({ status, label, showIcon = false }: StatusBadgeProps) {
  const s = (status || '').toUpperCase();
  const display =
    label ??
    s
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  let cls = 'bg-olive-light text-olive border-border-olive';
  let Icon = MinusCircle;

  if (['PAID', 'ACTIVE', 'PRESENT', 'APPROVED', 'CONFIRMED', 'COMPLETED', 'INCOME'].includes(s)) {
    cls = 'bg-emerald-50 text-status-success border-emerald-200';
    Icon = CheckCircle2;
  } else if (s === 'HALF_DAY') {
    cls = 'bg-olive-light text-olive border-olive-pale';
    Icon = Clock;
  } else if (s === 'LATE') {
    cls = 'bg-orange-50 text-orange-700 border-orange-200';
    Icon = Clock;
  } else if (['PENDING', 'PENDING_APPROVAL', 'LEAVE', 'ONGOING', 'UPCOMING'].includes(s)) {
    cls = 'bg-amber-50 text-status-warning border-amber-200';
    Icon = Clock;
  } else if (['OVERDUE', 'ABSENT', 'DISABLED', 'REJECTED', 'EXPENSE', 'VOID'].includes(s)) {
    cls = 'bg-red-50 text-status-error border-red-200';
    Icon = AlertCircle;
  }

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cls}`}>
      {showIcon && <Icon className="h-3.5 w-3.5" />}
      {display}
    </span>
  );
}
