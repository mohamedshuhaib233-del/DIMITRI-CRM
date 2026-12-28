import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Building2, LogIn, UserPlus } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BackButton } from '@/components/ui/BackButton';

export const dynamic = 'force-dynamic';

export default async function BranchWelcomePage({ params }: { params: { slug: string } }) {
  const branch = await prisma.branch.findUnique({
    where: { slug: params.slug.toLowerCase() },
  });

  if (!branch) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <header className="w-full border-b border-border-olive bg-cream-off/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
          <BrandLogo variant="dark" size="md" />
          <BackButton label="Back" fallbackHref="/" className="dd-btn-secondary text-xs sm:text-sm" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <div className="max-w-xl w-full dd-card p-8 sm:p-10 text-center">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-olive text-cream flex items-center justify-center shadow-sm">
            <Building2 className="h-8 w-8" />
          </div>

          <p className="mt-5 text-xs font-bold uppercase tracking-[0.22em] text-ink-secondary">
            DIMITRI DESIGN
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-olive tracking-wider">
            {branch.name} BRANCH
          </h1>
          {branch.address && (
            <p className="mt-2 text-xs sm:text-sm text-ink-secondary">{branch.address}</p>
          )}

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href={`/signup?branchId=${encodeURIComponent(branch.id)}&branchSlug=${encodeURIComponent(branch.slug)}`}
              className="dd-btn-primary py-3.5 text-base justify-center"
            >
              <UserPlus className="h-5 w-5" />
              Sign Up
            </Link>
            <Link
              href={`/login?branchId=${encodeURIComponent(branch.id)}&branchSlug=${encodeURIComponent(branch.slug)}`}
              className="dd-btn-secondary py-3.5 text-base justify-center"
            >
              <LogIn className="h-5 w-5" />
              Login
            </Link>
          </div>

          <div className="mt-6 pt-6 border-t border-border-olive flex items-center justify-center">
            <Link href="/" className="text-xs font-semibold text-olive hover:underline inline-flex items-center gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              Change Branch
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
