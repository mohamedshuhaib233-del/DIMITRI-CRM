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
  showSubtitle = true,
  align = 'left',
}: BrandLogoProps) {
  const isLight = variant === 'light';

  const markSize = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const titleSize =
    size === 'sm'
      ? 'text-base tracking-[0.14em]'
      : size === 'lg'
        ? 'text-2xl sm:text-3xl tracking-[0.18em]'
        : 'text-lg tracking-[0.16em]';
  const subtitleSize =
    size === 'sm'
      ? 'text-[10px] tracking-[0.16em]'
      : size === 'lg'
        ? 'text-xs tracking-[0.22em]'
        : 'text-[11px] tracking-[0.18em]';

  const wrapperAlign = align === 'center' ? 'flex-col items-center text-center' : 'items-center gap-3';

  return (
    <div className={`inline-flex ${wrapperAlign} gap-2.5 select-none`}>
      {/* Monogram Crest */}
      <div
        className={`${markSize} rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ${
          isLight
            ? 'bg-cream text-olive shadow-sm'
            : 'bg-olive text-cream shadow-card'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 40 40" className="w-[70%] h-[70%]" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="3"
            y="3"
            width="34"
            height="34"
            rx="6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.45"
          />
          <path
            d="M11 11H18.5C23.7467 11 28 15.0294 28 20C28 24.9706 23.7467 29 18.5 29H11V11Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M16 15.5H19C21.7614 15.5 24 17.5147 24 20C24 22.4853 21.7614 24.5 19 24.5H16V15.5Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="31" cy="11" r="2" fill="currentColor" />
        </svg>
      </div>

      <div className={align === 'center' ? 'mt-0.5' : 'min-w-0'}>
        <div
          className={`font-serif font-bold uppercase leading-tight ${titleSize} ${
            isLight ? 'text-cream' : 'text-olive'
          }`}
        >
          DIMITRI DESIGN
        </div>
        {showSubtitle && (
          <div
            className={`font-medium uppercase leading-tight mt-0.5 ${subtitleSize} ${
              isLight ? 'text-cream/75' : 'text-ink-secondary'
            }`}
          >
            Education Management System
          </div>
        )}
      </div>
    </div>
  );
}
