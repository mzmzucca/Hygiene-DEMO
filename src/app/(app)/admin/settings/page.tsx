import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { SettingsPage } from './SettingsPage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'settings:manage')) redirect('/dashboard');
  return <SettingsPage />;
}
