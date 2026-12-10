import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { AlertsPage } from './AlertsPage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'alert:view:all')) redirect('/dashboard');
  return <AlertsPage canAck={can(s.role as any, 'alert:acknowledge')} />;
}
