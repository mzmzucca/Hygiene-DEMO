import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { CataloguePage } from './CataloguePage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'catalogue:manage')) redirect('/dashboard');
  return <CataloguePage />;
}
