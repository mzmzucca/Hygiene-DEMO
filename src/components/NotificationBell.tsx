'use client';
import { useEffect, useRef, useState } from 'react';
import { Bell, Check } from 'lucide-react';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  async function load() {
    const r = await fetch('/api/notifications').then((x) => x.json());
    setList(r.list ?? []); setUnread(r.unread ?? 0);
  }
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, []);
  useEffect(() => {
    function onClick(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    if (open) document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  async function markAll() {
    await fetch('/api/notifications/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    load();
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-lg hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center">
        <Bell className="w-5 h-5 text-slate-600" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">{unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-96 overflow-hidden animate-slide-up">
          <div className="p-3 border-b flex justify-between items-center">
            <span className="font-medium text-sm">Notifications</span>
            {unread > 0 && <button onClick={markAll} className="text-xs text-brand-600 hover:text-brand-700 font-medium">Mark all read</button>}
          </div>
          <div className="overflow-y-auto max-h-80">
            {list.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">You're all caught up.</div>
            ) : list.map((n) => (
              <div key={n.id} className={`p-3 border-b border-slate-100 last:border-0 ${n.readAt ? '' : 'bg-brand-50/50'}`}>
                <div className="flex items-start gap-2">
                  {!n.readAt && <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-900">{n.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                    <div className="text-[10px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString('pt-MZ')}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
