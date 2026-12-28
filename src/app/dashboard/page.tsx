import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getDashboardPath } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function DashboardRootRedirect() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  redirect(getDashboardPath(user.role));
}
