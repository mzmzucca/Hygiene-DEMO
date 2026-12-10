import type { NotificationChannel } from './channel';
// Placeholder — no-op if SMTP not configured. Full impl in Phase 7 helper.
export const emailChannel: NotificationChannel = {
  async send() { /* no-op unless SMTP configured (Phase 7 wires real SMTP) */ },
};
