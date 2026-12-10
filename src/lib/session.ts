import { SignJWT, jwtVerify } from 'jose';

const secretKey = new TextEncoder().encode(
  process.env.SESSION_SECRET || 'dev-only-change-me-please-32chars-minimum-secret'
);

export const SESSION_COOKIE = 'hygiene_session';

export type SessionPayload = {
  userId: string;
  email: string;
  role: 'ADMIN' | 'CEO' | 'SUPERVISOR' | 'INSPECTOR';
  name: string;
};

export async function createSession(payload: SessionPayload): Promise<string> {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secretKey);
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
