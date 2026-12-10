import { describe, it, expect, beforeAll } from 'vitest';

describe('session JWT', () => {
  let createSession: any, verifySession: any;
  beforeAll(async () => {
    const m = await import('../src/lib/session');
    createSession = m.createSession;
    verifySession = m.verifySession;
  });

  it('creates and verifies a session', async () => {
    const token = await createSession({ userId: 'u1', email: 'a@b.c', role: 'ADMIN', name: 'X' });
    const payload = await verifySession(token);
    expect(payload?.userId).toBe('u1');
    expect(payload?.role).toBe('ADMIN');
  });

  it('rejects tampered tokens', async () => {
    const token = await createSession({ userId: 'u1', email: 'a@b.c', role: 'ADMIN', name: 'X' });
    const bad = token.slice(0, -3) + 'xyz';
    expect(await verifySession(bad)).toBeNull();
  });

  it('rejects garbage tokens', async () => {
    expect(await verifySession('not-a-jwt')).toBeNull();
  });
});
