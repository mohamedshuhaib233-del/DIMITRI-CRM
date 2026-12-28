'use client';

import React from 'react';

interface AvatarProps {
  name: string;
  photoFileId?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

export function Avatar({ name, photoFileId, size = 'md', className = '' }: AvatarProps) {
  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  if (photoFileId) {
    return (
      <img
        src={`/api/files/${photoFileId}`}
        alt={name}
        className={`${SIZE_MAP[size]} rounded-full object-cover border-2 border-olive-light bg-cream shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} rounded-full bg-olive-light text-olive border-2 border-border-olive font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
      aria-label={name}
    >
      {initials || 'U'}
    </div>
  );
}
