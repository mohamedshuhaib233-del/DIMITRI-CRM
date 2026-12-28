import React from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-cream flex flex-col items-center justify-center px-6 py-12 text-center">
      <BrandLogo variant="dark" size="md" align="center" />
      <div className="mt-10 max-w-md w-full rounded-2xl bg-white border border-border-olive p-8 shadow-card">
        <div className="h-14 w-14 mx-auto rounded-2xl bg-olive-light text-olive flex items-center justify-center mb-4">
          <Compass className="h-7 w-7" />
        </div>
        <h1 className="font-serif text-3xl font-bold text-olive">Page Not Found</h1>
        <p className="text-sm text-ink-secondary mt-2">
          The page or campus branch you requested could not be found.
        </p>
        <Link href="/" className="dd-btn-primary mt-6 w-full">
          <ArrowLeft className="h-4 w-4" />
          Return to Branch Selection
        </Link>
      </div>
    </div>
  );
}
