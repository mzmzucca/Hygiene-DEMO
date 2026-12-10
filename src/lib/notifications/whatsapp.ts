import type { NotificationChannel } from './channel';
export const whatsappChannel: NotificationChannel = {
  async send() { console.log('WhatsApp: not implemented'); },
};
