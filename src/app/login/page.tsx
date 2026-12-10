import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect('/dashboard');
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <LoginForm />
    </main>
  );
}
