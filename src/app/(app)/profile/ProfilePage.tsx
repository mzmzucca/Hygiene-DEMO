'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Input, Field, PageHeader, Skeleton } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { User as UserIcon, KeyRound, Globe } from 'lucide-react';

export function ProfilePage() {
  const toast = useToast();
  const [user, setUser] = useState<any>(null);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/auth/profile').then((r) => r.json()).then((r) => {
      setUser(r.user); setName(r.user?.name ?? ''); setLanguage(r.user?.language ?? 'en');
    });
  }, []);

  async function saveProfile() {
    setBusy(true);
    const r = await fetch('/api/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, language }) });
    setBusy(false);
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Profile updated', 'success');
  }
  async function changePassword() {
    if (!currentPassword || !newPassword) { toast('Enter both passwords', 'error'); return; }
    if (newPassword.length < 8) { toast('Min 8 characters', 'error'); return; }
    setBusy(true);
    const r = await fetch('/api/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) });
    setBusy(false);
    if (!r.ok) { const e = await r.json(); toast(e.error ?? 'Failed', 'error'); return; }
    toast('Password changed', 'success');
    setCurrentPassword(''); setNewPassword('');
  }

  if (!user) return <div className="max-w-2xl space-y-3"><Skeleton className="h-12" /><Skeleton className="h-40" /></div>;

  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="Profile" description={user.email} icon={UserIcon} />

      <Card>
        <div className="flex items-center gap-2 mb-3 text-slate-900 font-medium"><UserIcon className="w-4 h-4" />Account</div>
        <div className="space-y-3">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email"><Input value={user.email} disabled className="!bg-slate-50" /></Field>
          <Field label="Role"><Input value={user.role} disabled className="!bg-slate-50 capitalize" /></Field>
          <Field label="Language" hint="Full translation is coming in a later update; the preference is stored now.">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-400" />
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm flex-1">
                <option value="en">English</option>
                <option value="pt">Português</option>
              </select>
            </div>
          </Field>
          <Btn onClick={saveProfile} loading={busy}>Save profile</Btn>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2 mb-3 text-slate-900 font-medium"><KeyRound className="w-4 h-4" />Change password</div>
        <div className="space-y-3">
          <Field label="Current password"><Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></Field>
          <Field label="New password" hint="Min 8 characters"><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></Field>
          <Btn onClick={changePassword} loading={busy}>Change password</Btn>
        </div>
      </Card>
    </div>
  );
}
