import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { ReportsPage } from './ReportsPage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'report:generate')) redirect('/dashboard');
  return <ReportsPage />;
}
