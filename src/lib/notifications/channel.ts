export interface NotificationChannel {
  send(params: { userId: string; title: string; message: string; alertId?: string | null }): Promise<void>;
}
