type Entry = { count: number; resetAt: number; lockedUntil?: number };
const store = new Map<string, Entry>();
const WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000;

export function checkRateLimit(key: string): { allowed: boolean; reason?: string } {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry) return { allowed: true };
  if (entry.lockedUntil && entry.lockedUntil > now) return { allowed: false, reason: 'locked' };
  if (entry.resetAt < now) { store.delete(key); return { allowed: true }; }
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCK_MS;
    return { allowed: false, reason: 'locked' };
  }
  return { allowed: true };
}

export function recordFailure(key: string) {
  const now = Date.now();
  const entry = store.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
  entry.count += 1;
  store.set(key, entry);
}

export function recordSuccess(key: string) { store.delete(key); }
