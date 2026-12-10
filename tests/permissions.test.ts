import { describe, it, expect } from 'vitest';
import { can } from '../src/lib/permissions';

describe('permissions matrix', () => {
  it('inspector cannot create clients', () => {
    expect(can('INSPECTOR', 'client:create')).toBe(false);
  });
  it('only admin can change contract type', () => {
    expect(can('ADMIN', 'installation:contract')).toBe(true);
    expect(can('SUPERVISOR', 'installation:contract')).toBe(false);
    expect(can('CEO', 'installation:contract')).toBe(false);
    expect(can('INSPECTOR', 'installation:contract')).toBe(false);
  });
  it('only admin can manage users', () => {
    expect(can('ADMIN', 'user:manage')).toBe(true);
    expect(can('SUPERVISOR', 'user:manage')).toBe(false);
    expect(can('CEO', 'user:manage')).toBe(false);
    expect(can('INSPECTOR', 'user:manage')).toBe(false);
  });
  it('only admin can manage catalogue and import', () => {
    expect(can('ADMIN', 'catalogue:manage')).toBe(true);
    expect(can('SUPERVISOR', 'catalogue:manage')).toBe(false);
    expect(can('ADMIN', 'import:run')).toBe(true);
    expect(can('SUPERVISOR', 'import:run')).toBe(false);
  });
  it('inspectors can start inspections and view own visits only', () => {
    expect(can('INSPECTOR', 'inspection:start')).toBe(true);
    expect(can('INSPECTOR', 'visit:view:own')).toBe(true);
    expect(can('INSPECTOR', 'visit:view:all')).toBe(false);
  });
  it('only supervisor and admin can review inspections', () => {
    expect(can('SUPERVISOR', 'inspection:review')).toBe(true);
    expect(can('ADMIN', 'inspection:review')).toBe(true);
    expect(can('CEO', 'inspection:review')).toBe(false);
    expect(can('INSPECTOR', 'inspection:review')).toBe(false);
  });
  it('only admin can override a locked inspection', () => {
    expect(can('ADMIN', 'inspection:override')).toBe(true);
    expect(can('SUPERVISOR', 'inspection:override')).toBe(false);
    expect(can('CEO', 'inspection:override')).toBe(false);
  });
  it('CEO can view all alerts and generate reports but not acknowledge', () => {
    expect(can('CEO', 'alert:view:all')).toBe(true);
    expect(can('CEO', 'report:generate')).toBe(true);
    expect(can('CEO', 'alert:acknowledge')).toBe(false);
  });
});
