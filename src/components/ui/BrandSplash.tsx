'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface BrandSplashProps {
  children: React.ReactNode;
  durationMs?: number;
  autoRedirectTo?: string | null;
}

export function BrandSplash({ children, durationMs = 2000, autoRedirectTo = null }: BrandSplashProps) {
  const router = useRouter();
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    if (autoRedirectTo) {
      const redirectTimer = window.setTimeout(() => {
        router.replace(autoRedirectTo);
      }, durationMs);
      return () => window.clearTimeout(redirectTimer);
    }

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, durationMs);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, durationMs + 500);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, autoRedirectTo, router]);

  const dismissNow = () => {
    if (autoRedirectTo) {
      router.replace(autoRedirectTo);
      return;
    }
    if (phase === 'visible') {
      setPhase('fading');
      window.setTimeout(() => setPhase('done'), 400);
    }
  };

  return (
    <>
      {phase !== 'done' && (
        <div
          onClick={dismissNow}
          role="status"
          aria-label="Loading DIMITRI DESIGN SCHOOL"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-olive transition-all duration-500 ease-out cursor-pointer ${
            phase === 'fading' ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
          }`}
        >
          <div className="flex flex-col items-center px-8 animate-[splashIn_0.65s_ease-out_forwards]">
            <img
              src="/images/dimitri-logo-cream.png"
              alt="DIMITRI DESIGN SCHOOL"
              className="w-[260px] sm:w-[380px] md:w-[440px] h-auto object-contain select-none drop-shadow-sm"
            />
            <div className="mt-8 w-44 sm:w-56 h-[2px] rounded-full bg-cream/20 overflow-hidden">
              <div
                className="h-full bg-cream rounded-full origin-left"
                style={{
                  animation: `splashProgress ${durationMs}ms linear forwards`,
                }}
              />
            </div>
          </div>
        </div>
      )}
      <div
        className={`transition-opacity duration-500 ease-out ${
          phase === 'visible' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {children}
      </div>
    </>
  );
}
