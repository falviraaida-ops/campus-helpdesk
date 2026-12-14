import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../api/http';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/notifications.api';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import type { AppNotification } from '../../types/ticket';
import { formatRelativeTime } from '../../utils/format';

interface NotificationsPageProps {
  refreshToken: number;
  onUnreadChange: (count: number) => void;
  onOpenTicket: (ticketId: number) => void;
}

export function NotificationsPage({ refreshToken, onUnreadChange, onOpenTicket }: NotificationsPageProps) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listNotifications();
      setItems(result.data);
      onUnreadChange(result.meta.unread);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'Gagal memuat notifikasi.');
    } finally {
      setIsLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  async function markRead(item: AppNotification) {
    if (item.isRead) {
      if (item.ticketId) onOpenTicket(item.ticketId);
      return;
    }
    try {
      await markNotificationRead(item.id);
      await load();
      if (item.ticketId) onOpenTicket(item.ticketId);
    } catch (actionError) {
      setError(actionError instanceof ApiError ? actionError.message : 'Gagal menandai notifikasi.');
    }
  }

  async function markAll() {
    try {
      await markAllNotificationsRead();
      await load();
    } catch (actionError) {
      setError(actionError instanceof ApiError ? actionError.message : 'Gagal menandai semua notifikasi.');
    }
  }

  return (
    <div className="page notifications-page">
      <header className="page-head">
        <div>
          <div className="page-head-title">
            <h2>Notifikasi</h2>
            <span className="count-chip">{items.filter((item) => !item.isRead).length} belum dibaca</span>
          </div>
          <p>Pembaruan verifikasi, penugasan, komentar, dan SLA tiket Anda.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void markAll()} disabled={isLoading}>
          <Icon name="check" size={16} />
          Tandai semua dibaca
        </button>
      </header>

      {error ? <p className="inline-error">{error}</p> : null}

      {isLoading && items.length === 0 ? <p className="state-message">Memuat notifikasi...</p> : null}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon="bell"
          title="Belum ada notifikasi"
          description="Pembaruan penting tentang pengaduan Anda akan tampil di sini."
        />
      ) : null}

      <div className="notification-list">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`notification-item${item.isRead ? '' : ' is-unread'}`}
            onClick={() => void markRead(item)}
          >
            <span className="notification-icon"><Icon name="bell" size={18} /></span>
            <span className="notification-body">
              <strong>{item.title}</strong>
              <span>{item.message}</span>
            </span>
            <time dateTime={item.createdAt}>{formatRelativeTime(item.createdAt)}</time>
          </button>
        ))}
      </div>
    </div>
  );
}
