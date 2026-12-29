import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import {
  SESSION_COOKIE, createSession, verifySession, type SessionPayload,
} from './session';

export { SESSION_COOKIE, createSession, verifySession };
export type { SessionPayload };

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  return verifySession(token);
}

export async function getSessionFromRequest(req: NextRequest): Promise<SessionPayload | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}
