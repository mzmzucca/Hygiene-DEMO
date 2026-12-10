'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, Btn, Input, Select, Field, Badge, PageHeader, EmptyState } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { Building2, MapPin, ChevronRight, Plus, Navigation, Search } from 'lucide-react';

type Site = { id: string; name: string; address?: string; city?: string; latitude?: number | null; longitude?: number | null; inspectionFrequency: string; areas: any[] };
type Client = { id: string; name: string; email?: string; phone?: string; sites: Site[] };

export function ClientsPage({ role }: { role: string }) {
  const router = useRouter();
  const toast = useToast();
  const canEdit = ['ADMIN', 'SUPERVISOR'].includes(role);
  const [clients, setClients] = useState<Client[]>([]);
  const [q, setQ] = useState('');
  const scrollRef = useRef(0);
  const [showNewClient, setShowNewClient] = useState(false);
  const [showNewSite, setShowNewSite] = useState(false);
  const [newClient, setNewClient] = useState({ name: '', email: '', phone: '' });
  const [siteForm, setSiteForm] = useState({ clientId: '', name: '', address: '', city: '', inspectionFrequency: 'MONTHLY', latitude: undefined as number | undefined, longitude: undefined as number | undefined });

  async function load() {
    const r = await fetch('/api/clients').then((x) => x.json());
    setClients(r.clients ?? []);
  }
  useEffect(() => {
    load();
    // Restore scroll position
    const saved = sessionStorage.getItem('clients-scroll');
    if (saved) setTimeout(() => window.scrollTo(0, parseInt(saved, 10)), 100);
  }, []);

  useEffect(() => {
    const handleScroll = () => sessionStorage.setItem('clients-scroll', window.scrollY.toString());
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  async function addClient() {
    const r = await fetch('/api/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newClient) });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Client added', 'success');
    setNewClient({ name: '', email: '', phone: '' }); setShowNewClient(false); load();
  }
  async function addSite() {
    if (!siteForm.clientId) { toast('Pick a client', 'error'); return; }
    const r = await fetch('/api/sites', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(siteForm) });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Site added', 'success');
    setSiteForm({ clientId: '', name: '', address: '', city: '', inspectionFrequency: 'MONTHLY', latitude: undefined, longitude: undefined });
    setShowNewSite(false); load();
  }
  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition((p) => setSiteForm({ ...siteForm, latitude: p.coords.latitude, longitude: p.coords.longitude }));
  }

  const filtered = clients.filter((c) =>
    !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.sites.some((s) => s.name.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="space-y-4">
      <PageHeader title="Clients & sites" description={`${clients.length} client${clients.length === 1 ? '' : 's'}`} icon={Building2}
        action={canEdit && (
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => { setShowNewSite(true); setShowNewClient(false); }} icon={MapPin}>New site</Btn>
            <Btn onClick={() => { setShowNewClient(true); setShowNewSite(false); }} icon={Plus}>New client</Btn>
          </div>
        )}
      />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients or sites" className="!pl-9" />
      </div>

      {showNewClient && (
        <Card>
          <div className="font-medium mb-3">New client</div>
          <div className="space-y-2">
            <Input placeholder="Name" value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} />
            <Input placeholder="Email" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} />
            <Input placeholder="Phone" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} />
            <div className="flex gap-2"><Btn onClick={addClient}>Save</Btn><Btn variant="secondary" onClick={() => setShowNewClient(false)}>Cancel</Btn></div>
          </div>
        </Card>
      )}
      {showNewSite && (
        <Card>
          <div className="font-medium mb-3">New site</div>
          <div className="space-y-2">
            <Select value={siteForm.clientId} onChange={(e) => setSiteForm({ ...siteForm, clientId: e.target.value })}>
              <option value="">Select client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Input placeholder="Site name" value={siteForm.name} onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })} />
            <Input placeholder="Address" value={siteForm.address} onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })} />
            <Input placeholder="City" value={siteForm.city} onChange={(e) => setSiteForm({ ...siteForm, city: e.target.value })} />
            <Select value={siteForm.inspectionFrequency} onChange={(e) => setSiteForm({ ...siteForm, inspectionFrequency: e.target.value })}>
              <option>WEEKLY</option><option>MONTHLY</option><option>AD_HOC</option><option>NONE</option>
            </Select>
            <Btn variant="secondary" size="sm" onClick={useMyLocation} icon={Navigation}>Use my current location {siteForm.latitude ? `(${siteForm.latitude.toFixed(3)}, ${siteForm.longitude?.toFixed(3)})` : ''}</Btn>
            <div className="flex gap-2"><Btn onClick={addSite}>Save</Btn><Btn variant="secondary" onClick={() => setShowNewSite(false)}>Cancel</Btn></div>
          </div>
        </Card>
      )}

      {filtered.length === 0 ? (
        <Card><EmptyState icon={Building2} title="No clients" description="Add your first client to get started." /></Card>
      ) : filtered.map((c) => (
        <Card key={c.id}>
          <div className="font-medium text-slate-900 mb-1">{c.name}</div>
          {(c.email || c.phone) && <div className="text-xs text-slate-500 mb-2">{[c.email, c.phone].filter(Boolean).join(' · ')}</div>}
          {c.sites.length === 0 ? (
            <div className="text-sm text-slate-400 italic">No sites yet</div>
          ) : (
            <div className="space-y-1">
              {c.sites.map((s) => (
                <Link key={s.id} href={`/clients/${s.id}`} className="flex items-center justify-between gap-2 py-2 px-2 -mx-2 rounded-lg hover:bg-slate-50 group">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{s.name}</div>
                    <div className="text-xs text-slate-500 truncate">{s.address ?? ''} {s.city ? `· ${s.city}` : ''}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge color="brand">{s.inspectionFrequency}</Badge>
                    {s.latitude ? <Badge color="green" dot>GPS</Badge> : <Badge color="amber" dot>no GPS</Badge>}
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
