'use client';

import React from 'react';
import Link from 'next/link';
import { Building2, MapPin, ArrowRight, Phone } from 'lucide-react';

export interface BranchItem {
  id: string;
  name: string;
  slug: string;
  code: string;
  address: string | null;
  phone: string | null;
  email: string | null;
}

export function BranchSelectionGrid({ branches }: { branches: BranchItem[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 w-full max-w-5xl mx-auto">
      {branches.map((branch, idx) => (
        <Link
          key={branch.id}
          href={`/branch/${branch.slug}`}
          className="group relative flex flex-col justify-between rounded-2xl bg-white border border-border-olive p-7 sm:p-8 shadow-card transition-all duration-300 ease-out hover:bg-olive hover:border-olive-dark hover:-translate-y-1.5 hover:shadow-card-hover focus:outline-none focus:ring-2 focus:ring-olive focus:ring-offset-2 focus:ring-offset-cream"
        >
          <div>
            <div className="flex items-start justify-between mb-6">
              <div className="h-14 w-14 rounded-2xl bg-cream border border-border-olive text-olive flex items-center justify-center transition-all duration-300 group-hover:bg-cream/15 group-hover:border-cream/30 group-hover:text-cream">
                <Building2 className="h-7 w-7" strokeWidth={1.7} />
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-olive-light/80 text-olive transition-colors duration-300 group-hover:bg-cream/20 group-hover:text-cream">
                {branch.code} · 0{idx + 1}
              </span>
            </div>

            <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-[0.08em] text-olive transition-colors duration-300 group-hover:text-cream">
              {branch.name}
            </h2>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-secondary mt-1 transition-colors duration-300 group-hover:text-cream/75">
              Campus Branch
            </p>

            <div className="mt-5 space-y-2 text-sm text-ink-secondary transition-colors duration-300 group-hover:text-cream/85">
              {branch.address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 opacity-80" />
                  <span className="leading-snug">{branch.address}</span>
                </div>
              )}
              {branch.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span>{branch.phone}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-border-olive/80 transition-colors duration-300 group-hover:border-cream/20">
            <span className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-olive text-cream px-5 py-3 text-sm font-semibold transition-all duration-300 group-hover:bg-cream group-hover:text-olive">
              Select Branch
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
