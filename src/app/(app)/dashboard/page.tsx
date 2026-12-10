import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { ensureScheduledVisits } from '@/lib/visits';
import { DashboardClient } from './DashboardClient';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (can(s.role as any, 'dashboard:view:all')) await ensureScheduledVisits();
  return <DashboardClient role={s.role} name={s.name} />;
}
