import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { ClientsPage } from './ClientsPage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  return <ClientsPage role={s.role} />;
}
