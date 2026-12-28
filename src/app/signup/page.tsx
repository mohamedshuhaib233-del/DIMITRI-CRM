import Link from 'next/link';
import { Briefcase, Crown, GraduationCap, Shield, ArrowRight } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BackButton } from '@/components/ui/BackButton';

export const dynamic = 'force-dynamic';

export default async function SignupRoleSelectionPage({
  searchParams,
}: {
  searchParams: { branchId?: string; branchSlug?: string };
}) {
  const branch = searchParams.branchId
    ? await prisma.branch.findUnique({ where: { id: searchParams.branchId } })
    : searchParams.branchSlug
      ? await prisma.branch.findUnique({ where: { slug: searchParams.branchSlug } })
      : null;

  const qs = branch
    ? `?branchId=${encodeURIComponent(branch.id)}&branchSlug=${encodeURIComponent(branch.slug)}`
    : '';

  const roles = [
    {
      title: 'Founder',
      desc: 'Restricted to authorized primary founder mobile number with OTP verification.',
      icon: Crown,
      href: `/signup/founder${qs}`,
    },
    {
      title: 'Admins',
      desc: 'Branch administrator registration. Requires Founder approval before activation.',
      icon: Shield,
      href: `/signup/admin${qs}`,
    },
    {
      title: 'Staffs',
      desc: 'Teaching, Administration, Managing, or Accounting staff registration.',
      icon: Briefcase,
      href: `/signup/staff${qs}`,
    },
    {
      title: 'Students',
      desc: 'Enroll in a branch course with automatic attendance & fee schedule.',
      icon: GraduationCap,
      href: `/signup/student${qs}`,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <header className="w-full border-b border-border-olive bg-cream-off/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <BrandLogo variant="dark" size="md" />
          <div className="flex items-center gap-2">
            <BackButton label="Back" fallbackHref={branch ? `/branch/${branch.slug}` : '/'} />
            <Link href={`/login${qs}`} className="dd-btn-primary text-xs">
              Login Instead
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12">
        <div className="max-w-4xl w-full text-center">
          {branch && (
            <span className="inline-flex items-center rounded-full bg-olive text-cream px-4 py-1 text-xs font-semibold tracking-wider">
              Selected Branch: {branch.name}
            </span>
          )}
          <h1 className="mt-4 font-serif text-3xl sm:text-4xl font-bold text-olive">
            Select Your Role to Sign Up
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Choose your account category to open the registration form.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {roles.map((r) => {
              const Icon = r.icon;
              return (
                <Link
                  key={r.title}
                  href={r.href}
                  className="group dd-card p-6 flex flex-col items-center text-center justify-between hover:bg-olive hover:border-olive-dark hover:-translate-y-1 hover:shadow-card-hover transition-all duration-300"
                >
                  <div className="flex flex-col items-center">
                    <div className="h-14 w-14 rounded-2xl bg-cream border border-border-olive text-olive flex items-center justify-center group-hover:bg-cream group-hover:text-olive">
                      <Icon className="h-7 w-7" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-olive group-hover:text-cream">
                      {r.title}
                    </h2>
                    <p className="mt-2 text-xs text-ink-secondary leading-relaxed group-hover:text-cream/85">
                      {r.desc}
                    </p>
                  </div>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-olive group-hover:text-cream">
                    Continue <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
