import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { ConsumptionPage } from './ConsumptionPage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'dashboard:view:all')) redirect('/dashboard');
  return <ConsumptionPage />;
}
