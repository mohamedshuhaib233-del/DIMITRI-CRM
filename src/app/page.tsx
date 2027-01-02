import Link from 'next/link';
import { Building2, ArrowRight, MapPin } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { getDashboardPath } from '@/lib/constants';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BrandSplash } from '@/components/ui/BrandSplash';

export const dynamic = 'force-dynamic';

export default async function LandingPage({
  searchParams,
}: {
  searchParams?: { branches?: string };
}) {
  let branches: Array<{ id: string; name: string; slug: string; address: string | null }> = [];
  let dbError: string | null = null;
  let autoRedirectTo: string | null = null;
  try {
    if (searchParams?.branches !== '1') {
      const sessionUser = await getSessionUser();
      if (sessionUser) {
        autoRedirectTo = getDashboardPath(sessionUser.role);
      }
    }
    if (!autoRedirectTo) {
      branches = await prisma.branch.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, name: true, slug: true, address: true },
      });
      const order = ['NILAMBUR', 'CALICUT', 'EDAKKARA'];
      branches.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    }
  } catch (err) {
    console.error('[LandingPage DB Error]', err);
    dbError =
      'Database connection is not configured yet. Set DATABASE_URL to your PostgreSQL connection string in your hosting environment variables and redeploy.';
  }

  return (
    <BrandSplash durationMs={autoRedirectTo ? 1200 : 2000} autoRedirectTo={autoRedirectTo}>
    <div className="min-h-screen flex flex-col bg-cream">
      {/* Header */}
      <header className="w-full border-b border-border-olive bg-cream-off/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
          <BrandLogo variant="dark" size="lg" />
          <Link href="/login" className="dd-btn-secondary text-xs sm:text-sm">
            Portal Login
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-5xl w-full text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-olive-light px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-olive border border-border-olive">
            Institution CRM &amp; Management Portal
          </span>
          <h1 className="mt-5 font-serif text-4xl sm:text-5xl font-bold text-olive tracking-tight">
            Select Your Branch
          </h1>
          <p className="mt-3 text-sm sm:text-base text-ink-secondary max-w-xl mx-auto">
            Choose your campus to access student enrolment, staff operations, attendance, fee management, and branch account books.
          </p>

          {/* Three Equal-Width Clickable Branch Cards */}
          {dbError ? (
            <div className="mt-10 max-w-xl mx-auto dd-card p-8 text-left space-y-3 border-amber-300 bg-cream-off">
              <h2 className="font-serif text-2xl font-bold text-olive">Database Setup Required</h2>
              <p className="text-sm text-ink-secondary leading-relaxed">{dbError}</p>
              <p className="text-xs text-ink-secondary">
                Once <code>DATABASE_URL</code> is connected to Supabase PostgreSQL, refresh this page to load NILAMBUR, CALICUT, and EDAKKARA branches.
              </p>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {branches.map((branch) => (
                <Link
                  key={branch.id}
                  href={`/branch/${branch.slug}`}
                  className="group relative flex flex-col items-center justify-between text-center rounded-2xl border border-border-olive bg-white p-8 shadow-card transition-all duration-300 hover:bg-olive hover:border-olive-dark hover:-translate-y-1.5 hover:shadow-card-hover focus:outline-none focus:ring-2 focus:ring-olive"
                >
                  <div className="flex flex-col items-center">
                    <div className="h-16 w-16 rounded-2xl bg-cream border border-border-olive text-olive flex items-center justify-center transition-colors duration-300 group-hover:bg-cream group-hover:text-olive">
                      <Building2 className="h-8 w-8" />
                    </div>
                    <h2 className="mt-6 font-serif text-2xl font-bold tracking-[0.12em] text-olive transition-colors duration-300 group-hover:text-cream">
                      {branch.name}
                    </h2>
                    {branch.address && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs text-ink-secondary transition-colors duration-300 group-hover:text-cream/85">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="line-clamp-2">{branch.address}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-8 w-full">
                    <span className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-olive px-5 py-3 text-sm font-semibold text-cream transition-all duration-300 group-hover:bg-cream group-hover:text-olive">
                      Select Branch
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border-olive bg-cream-off py-5 px-4 text-center text-xs text-ink-secondary">
        &copy; {new Date().getFullYear()} DIMITRI DESIGN · Education Management System · Nilambur · Calicut · Edakkara
      </footer>
    </div>
    </BrandSplash>
  );
}
