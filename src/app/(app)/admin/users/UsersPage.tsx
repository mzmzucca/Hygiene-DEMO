'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Input, Select, Label, Badge, Toast } from '@/components/ui';

type U = { id: string; name: string; email: string; role: string; active: boolean };

export function UsersPage() {
  const [users, setUsers] = useState<U[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'INSPECTOR' });

  async function load() {
    setLoading(true);
    const r = await fetch('/api/users').then((x) => x.json());
    setUsers(r.users ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function create() {
    const r = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { const e = await r.json(); setToast({ msg: e.error ?? 'Failed', kind: 'error' }); return; }
    setForm({ name: '', email: '', password: '', role: 'INSPECTOR' });
    setToast({ msg: 'User created', kind: 'info' });
    load();
  }

  async function toggle(u: U) {
    const r = await fetch(`/api/users/${u.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !u.active }) });
    if (r.ok) load(); else setToast({ msg: 'Failed', kind: 'error' });
  }

  async function archive(u: U) {
    if (!confirm(`Archive ${u.email}?`)) return;
    const r = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
    if (r.ok) load(); else setToast({ msg: 'Failed', kind: 'error' });
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-semibold">Users</h1>

      <Card>
        <h2 className="font-semibold mb-3">Create user</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><Label>Password</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div>
            <Label>Role</Label>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option>INSPECTOR</option><option>SUPERVISOR</option><option>CEO</option><option>ADMIN</option>
            </Select>
          </div>
        </div>
        <div className="mt-3"><Btn onClick={create}>Create</Btn></div>
      </Card>

      <Card>
        {loading ? <p>Loading...</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left border-b"><th className="py-2">Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0">
                  <td className="py-2">{u.name}</td>
                  <td>{u.email}</td>
                  <td><Badge color="blue">{u.role}</Badge></td>
                  <td>{u.active ? <Badge color="green">Active</Badge> : <Badge color="slate">Inactive</Badge>}</td>
                  <td className="text-right space-x-2">
                    <Btn variant="secondary" onClick={() => toggle(u)}>{u.active ? 'Deactivate' : 'Activate'}</Btn>
                    <Btn variant="danger" onClick={() => archive(u)}>Archive</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {toast && <Toast message={toast.msg} kind={toast.kind} onClose={() => setToast(null)} />}
    </div>
  );
}
