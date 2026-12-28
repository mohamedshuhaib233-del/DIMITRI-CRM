'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  label?: string;
  fallbackHref?: string;
  onClick?: () => void;
  className?: string;
}

export function BackButton({
  label = 'Back',
  fallbackHref = '/',
  onClick,
  className = 'inline-flex items-center justify-center gap-1.5 rounded-lg bg-white text-olive border border-olive/60 px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 hover:bg-olive hover:text-cream focus:outline-none focus:ring-2 focus:ring-olive/30',
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }

    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className={className}
      aria-label={label}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
