import { request } from './http';
import type { AppNotification } from '../types/ticket';

interface DataEnvelope<T> {
  data: T;
}

interface ListEnvelope {
  data: AppNotification[];
  meta: { count: number; unread: number };
}

export async function listNotifications(unreadOnly = false): Promise<ListEnvelope> {
  return request<ListEnvelope>(`/notifications${unreadOnly ? '?unread=true' : ''}`);
}

export async function unreadNotificationCount(): Promise<number> {
  const response = await request<DataEnvelope<{ unread: number }>>('/notifications/unread-count');
  return response.data.unread;
}

export async function markNotificationRead(id: number): Promise<void> {
  await request<DataEnvelope<{ id: number; isRead: boolean }>>(`/notifications/${id}/read`, {
    method: 'POST',
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await request<DataEnvelope<{ updated: number }>>('/notifications/read-all', {
    method: 'POST',
  });
}
