import type { Role } from './constants';
import type { SessionPayload } from './session';

export type Action =
  | 'user:manage' | 'catalogue:manage' | 'settings:manage' | 'import:run' | 'audit:view'
  | 'client:create' | 'client:edit' | 'client:archive'
  | 'site:create' | 'site:edit' | 'site:archive'
  | 'area:manage' | 'installation:manage' | 'installation:contract'
  | 'visit:create' | 'visit:assign' | 'visit:view:all' | 'visit:view:own'
  | 'inspection:start' | 'inspection:edit:own' | 'inspection:review' | 'inspection:override'
  | 'alert:acknowledge' | 'alert:view:all' | 'alert:view:own_sites'
  | 'report:generate' | 'report:send'
  | 'dashboard:view:all';

const PERMISSIONS: Record<Role, Action[]> = {
  ADMIN: [
    'user:manage','catalogue:manage','settings:manage','import:run','audit:view',
    'client:create','client:edit','client:archive',
    'site:create','site:edit','site:archive',
    'area:manage','installation:manage','installation:contract',
    'visit:create','visit:assign','visit:view:all',
    'inspection:review','inspection:override',
    'alert:acknowledge','alert:view:all',
    'report:generate','report:send','dashboard:view:all',
  ],
  SUPERVISOR: [
    'client:create','client:edit','client:archive',
    'site:create','site:edit','site:archive',
    'area:manage','installation:manage',
    'visit:create','visit:assign','visit:view:all',
    'inspection:review',
    'alert:acknowledge','alert:view:all',
    'report:generate','report:send','dashboard:view:all',
  ],
  CEO: [
    'visit:view:all','alert:view:all',
    'report:generate','dashboard:view:all',
  ],
  INSPECTOR: [
    'visit:view:own','inspection:start','inspection:edit:own','alert:view:own_sites',
  ],
};

export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[role]?.includes(action) ?? false;
}

export function requireRole(session: SessionPayload | null, ...roles: Role[]): SessionPayload {
  if (!session) throw new Error('UNAUTHORIZED');
  if (!roles.includes(session.role as Role)) throw new Error('FORBIDDEN');
  return session;
}

export function requirePermission(session: SessionPayload | null, action: Action): SessionPayload {
  if (!session) throw new Error('UNAUTHORIZED');
  if (!can(session.role as Role, action)) throw new Error('FORBIDDEN');
  return session;
}
