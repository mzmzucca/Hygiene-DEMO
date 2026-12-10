import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { ProfilePage } from './ProfilePage';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  return <ProfilePage />;
}
