'use client';

import React from 'react';

export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="h-9 w-9 rounded-full border-olive-light border-t-olive animate-spin" style={{ borderWidth: '3px' }} />
      <p className="text-xs font-medium text-ink-secondary tracking-wide">{label}</p>
    </div>
  );
}
