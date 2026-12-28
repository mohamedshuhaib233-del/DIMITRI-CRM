'use client';

import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  align?: 'left' | 'center';
}

export function BrandLogo({
  variant = 'dark',
  size = 'md',
  showSubtitle = false,
  align = 'left',
}: BrandLogoProps) {
  const isLight = variant === 'light';
  const src = isLight ? '/images/dimitri-logo-cream.png' : '/images/dimitri-logo-olive.png';
  const heightClass =
    size === 'sm'
      ? 'h-7 sm:h-8'
      : size === 'lg'
        ? 'h-10 sm:h-12'
        : 'h-8 sm:h-9';

  return (
    <div
      className={`inline-flex flex-col select-none leading-none ${
        align === 'center' ? 'items-center text-center' : 'items-start'
      }`}
    >
      <img
        src={src}
        alt="DIMITRI DESIGN SCHOOL"
        className={`${heightClass} w-auto object-contain block`}
      />
      {showSubtitle && (
        <span
          className={`text-[10px] font-medium uppercase tracking-[0.22em] mt-1.5 ${
            isLight ? 'text-cream/80' : 'text-ink-secondary'
          }`}
        >
          Education Management System
        </span>
      )}
    </div>
  );
}
