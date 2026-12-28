'use client';

import React from 'react';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export function BrandLogo({ variant = 'dark', size = 'md', showSubtitle = true }: BrandLogoProps) {
  const isLight = variant === 'light';
  const markSize = size === 'sm' ? 32 : size === 'lg' ? 52 : 40;
  const titleClass =
    size === 'sm'
      ? 'text-base tracking-[0.14em]'
      : size === 'lg'
        ? 'text-2xl md:text-3xl tracking-[0.18em]'
        : 'text-lg tracking-[0.16em]';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        style={{ width: markSize, height: markSize }}
        className={`flex items-center justify-center rounded-xl border transition-colors ${
          isLight
            ? 'bg-cream text-olive border-cream/60'
            : 'bg-olive text-cream border-olive-dark'
        } shadow-sm shrink-0`}
      >
        <svg
          width={Math.round(markSize * 0.62)}
          height={Math.round(markSize * 0.62)}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 6H16.5C22.299 6 27 10.477 27 16C27 21.523 22.299 26 16.5 26H6V6Z"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          <path
            d="M11 10.5H15.8C19.224 10.5 22 12.962 22 16C22 19.038 19.224 21.5 15.8 21.5H11V10.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M11 6V26" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </div>
      <div className="flex flex-col leading-tight">
        <span
          className={`font-serif font-bold uppercase ${titleClass} ${
            isLight ? 'text-cream' : 'text-olive'
          }`}
        >
          DIMITRI DESIGN
        </span>
        {showSubtitle && (
          <span
            className={`text-[10px] font-medium uppercase tracking-[0.22em] mt-0.5 ${
              isLight ? 'text-cream/80' : 'text-ink-secondary'
            }`}
          >
            Education Management System
          </span>
        )}
      </div>
    </div>
  );
}
