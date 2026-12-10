import React from 'react';
import { Loader2 } from 'lucide-react';

export function Card({ children, className = '', padded = true }: { children: React.ReactNode; className?: string; padded?: boolean }) {
  return <div className={`bg-white border border-slate-200 rounded-xl shadow-soft ${padded ? 'p-4 sm:p-5' : ''} ${className}`}>{children}</div>;
}

export function CardHeader({ title, description, action }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-3">
      <div>
        <div className="font-semibold text-slate-900">{title}</div>
        {description && <div className="text-sm text-slate-500 mt-0.5">{description}</div>}
      </div>
      {action}
    </div>
  );
}

export function Btn({
  children, onClick, type = 'button', variant = 'primary', size = 'md',
  disabled, loading, className = '', icon: Icon,
}: {
  children?: React.ReactNode; onClick?: () => void;
  type?: 'button' | 'submit'; variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg'; disabled?: boolean; loading?: boolean;
  className?: string; icon?: React.ComponentType<{ className?: string }>;
}) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';
  const v = {
    primary: 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm',
    secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-800',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-sm',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm',
    ghost: 'hover:bg-slate-100 text-slate-700',
  } as const;
  const s = { sm: 'px-3 py-1.5 text-sm min-h-[36px]', md: 'px-4 py-2.5 text-sm min-h-[44px]', lg: 'px-5 py-3 text-base min-h-[48px]' } as const;
  return (
    <button type={type} onClick={onClick} disabled={disabled || loading} className={`${base} ${v[variant]} ${s[size]} ${className}`}>
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4" /> : null}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, children, required }: { label?: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; children: React.ReactNode; required?: boolean }) {
  return (
    <div>
      {label && <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>}
      {children}
      {hint && !error && <div className="text-xs text-slate-500 mt-1">{hint}</div>}
      {error && <div className="text-xs text-red-600 mt-1">{error}</div>}
    </div>
  );
}

const inputBase = 'w-full border border-slate-300 bg-white rounded-lg px-3 py-2.5 text-base placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition';

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}

export function Badge({ children, color = 'slate', dot }: { children: React.ReactNode; color?: 'green' | 'red' | 'amber' | 'slate' | 'blue' | 'brand'; dot?: boolean }) {
  const map = {
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    blue: 'bg-blue-50 text-blue-700 ring-blue-200',
    brand: 'bg-brand-50 text-brand-700 ring-brand-200',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  } as const;
  const dotColor = { green: 'bg-emerald-500', red: 'bg-red-500', amber: 'bg-amber-500', blue: 'bg-blue-500', brand: 'bg-brand-500', slate: 'bg-slate-400' } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${map[color]}`}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColor[color]}`} />}
      {children}
    </span>
  );
}

export function PageHeader({ title, description, action, icon: Icon }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
      <div className="flex items-center gap-3">
        {Icon && <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center"><Icon className="w-5 h-5" /></div>}
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">{title}</h1>
          {description && <div className="text-sm text-slate-500 mt-0.5">{description}</div>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon?: React.ComponentType<{ className?: string }>; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="text-center py-12 px-4">
      {Icon && <div className="mx-auto w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mb-3"><Icon className="w-6 h-6 text-slate-400" /></div>}
      <div className="font-medium text-slate-900">{title}</div>
      {description && <div className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-slate-200 rounded ${className}`} />;
}

export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string; count?: number }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="flex gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto overflow-x-auto">
      {tabs.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)} className={`flex-1 sm:flex-none px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition ${active === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
          {t.label}
          {t.count != null && <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded ${active === t.key ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Divider() {
  return <div className="h-px bg-slate-200 my-3" />;
}

// -------- Backward-compat shims --------
// Older pages (Schedule, Users, Catalogue, ReviewDetail, Alerts, Settings)
// still import these. Kept here so nothing breaks.
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-sm font-medium text-slate-700 mb-1.5">{children}</label>;
}

export function Toast({
  message, kind = 'info', onClose,
}: { message: string; kind?: 'info' | 'error' | 'success'; onClose: () => void }) {
  const Icon = kind === 'error' ? AlertCircle : kind === 'success' ? CheckCircle2 : Info;
  const color = kind === 'error' ? 'bg-red-600' : kind === 'success' ? 'bg-emerald-600' : 'bg-slate-900';
  return (
    <div className={`fixed bottom-4 right-4 ${color} text-white px-4 py-3 rounded-xl shadow-lg z-[90] max-w-sm animate-slide-up`}>
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5 shrink-0" />
        <span className="text-sm flex-1">{message}</span>
        <button onClick={onClose} className="opacity-70 hover:opacity-100"><X className="w-4 h-4" /></button>
      </div>
    </div>
  );
}
