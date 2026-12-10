'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard, Calendar, ClipboardCheck, Building2, Bell, FileText, Package,
  Users, BookOpen, Upload, Settings, ScrollText, LogOut, Menu, X, History,
  MapPin, User as UserIcon, ChevronRight,
} from 'lucide-react';
import type { SessionPayload } from '@/lib/session';
import { NotificationBell } from './NotificationBell';

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };

const NAV_BY_ROLE: Record<string, Item[]> = {
  ADMIN: [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/schedule', label: 'Schedule', icon: Calendar },
    { href: '/review', label: 'Review', icon: ClipboardCheck },
    { href: '/clients', label: 'Clients & sites', icon: Building2 },
    { href: '/alerts', label: 'Alerts', icon: Bell },
    { href: '/reports', label: 'Reports', icon: FileText },
    { href: '/consumption', label: 'Consumption', icon: Package },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/catalogue', label: 'Catalogue', icon: BookOpen },
    { href: '/admin/import', label: 'Import', icon: Upload },
    { href: '/admin/settings', label: 'Settings', icon: Settings },
    { href: '/admin/audit', label: 'Audit log', icon: ScrollText },
  ],
  SUPERVISOR: [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/schedule', label: 'Schedule', icon: Calendar },
    { href: '/review', label: 'Review', icon: ClipboardCheck },
    { href: '/clients', label: 'Clients & sites', icon: Building2 },
    { href: '/alerts', label: 'Alerts', icon: Bell },
    { href: '/reports', label: 'Reports', icon: FileText },
    { href: '/consumption', label: 'Consumption', icon: Package },
  ],
  CEO: [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/clients', label: 'Clients & sites', icon: Building2 },
    { href: '/alerts', label: 'Alerts', icon: Bell },
    { href: '/reports', label: 'Reports', icon: FileText },
    { href: '/consumption', label: 'Consumption', icon: Package },
  ],
  INSPECTOR: [
    { href: '/inspector', label: 'Today', icon: MapPin },
    { href: '/inspector/visits', label: 'My visits', icon: Calendar },
    { href: '/inspector/history', label: 'History', icon: History },
    { href: '/inspector/alerts', label: 'Alerts', icon: Bell },
  ],
};

const INSPECTOR_BOTTOM_NAV = ['/inspector', '/inspector/visits', '/inspector/history', '/inspector/alerts'];

export function Nav({ session }: { session: SessionPayload }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const items = NAV_BY_ROLE[session.role] ?? [];
  const isInspector = session.role === 'INSPECTOR';

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }
  function isActive(href: string) {
    if (href === '/inspector') return pathname === '/inspector';
    return pathname === href || pathname.startsWith(href + '/');
  }

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200 flex items-center justify-between px-3 py-2">
        <button onClick={() => setOpen(!open)} className="p-2 -ml-1 rounded-lg hover:bg-slate-100 min-w-[44px] min-h-[44px] flex items-center justify-center">
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">Hygiene Inspect</span>
        </div>
        <NotificationBell />
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 bg-white border-r border-slate-200 h-screen sticky top-0">
        <div className="px-4 py-5 border-b border-slate-200 flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center font-bold">H</div>
          <div>
            <div className="font-semibold text-slate-900 leading-tight">Hygiene Inspect</div>
            <div className="text-[11px] text-slate-500">Field operations</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${active ? 'bg-brand-50 text-brand-700 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}>
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-200 p-2">
          <Link href="/profile" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 group">
            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-semibold text-xs">
              {session.name.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{session.name}</div>
              <div className="text-[11px] text-slate-500">{session.role.toLowerCase()}</div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600" />
          </Link>
          <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-600 hover:bg-slate-50 mt-0.5">
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile drawer (other roles) */}
      {open && !isInspector && (
        <div className="md:hidden fixed inset-0 z-40 animate-fade">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-white flex flex-col shadow-xl">
            <div className="px-4 py-4 border-b flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center font-bold text-sm">H</div>
                <span className="font-semibold">Hygiene Inspect</span>
              </div>
              <button onClick={() => setOpen(false)} className="p-2"><X className="w-5 h-5" /></button>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 px-3 py-3 rounded-lg text-sm ${active ? 'bg-brand-50 text-brand-700 font-medium' : 'text-slate-700'}`}>
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t p-2">
              <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm">
                <UserIcon className="w-4 h-4" /> Profile
              </Link>
              <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-slate-600">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom nav for inspector */}
      {isInspector && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 grid grid-cols-4 z-20 pb-[env(safe-area-inset-bottom)]">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-0.5 py-2.5 min-h-[56px] justify-center ${active ? 'text-brand-600' : 'text-slate-500'}`}>
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
