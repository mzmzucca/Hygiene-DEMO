import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { Nav } from '@/components/Nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  const isInspector = session.role === 'INSPECTOR';
  return (
    <div className="min-h-screen flex">
      <Nav session={session} />
      <main className={`flex-1 min-w-0 ${isInspector ? 'pb-20 md:pb-0' : ''}`}>
        <div className="max-w-7xl mx-auto p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}
