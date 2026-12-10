import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { ensureScheduledVisits } from '@/lib/visits';
import { SchedulePage } from './SchedulePage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'visit:view:all')) redirect('/dashboard');
  // Ensure visits exist when someone opens the page (spec §7)
  await ensureScheduledVisits();
  return <SchedulePage role={s.role} />;
}
