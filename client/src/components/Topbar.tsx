import { ROLE_LABELS, type AuthUser } from '../types/auth';
import { formatDateLong, getInitials } from '../utils/format';
import { Icon } from './Icon';

interface TopbarProps {
  title: string;
  subtitle: string;
  user: AuthUser;
  unreadCount: number;
  isRefreshing: boolean;
  onOpenNotifications: () => void;
  onOpenSidebar: () => void;
  onRefresh: () => void;
}

export function Topbar({
  title,
  subtitle,
  user,
  unreadCount,
  isRefreshing,
  onOpenNotifications,
  onOpenSidebar,
  onRefresh,
}: TopbarProps) {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn topbar-menu" onClick={onOpenSidebar} aria-label="Buka menu">
        <Icon name="menu" size={20} />
      </button>

      <div className="topbar-heading">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <div className="topbar-actions">
        <span className="topbar-date">
          <Icon name="calendar" size={16} />
          {formatDateLong(new Date())}
        </span>

        <button
          type="button"
          className="icon-btn topbar-refresh"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Muat ulang data"
          title="Muat ulang data"
        >
          <Icon name="refresh" size={18} className={isRefreshing ? 'is-spinning' : undefined} />
        </button>

        <button
          type="button"
          className="icon-btn topbar-bell"
          onClick={onOpenNotifications}
          aria-label={unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : 'Notifikasi'}
          title="Notifikasi"
        >
          <Icon name="bell" size={18} />
          {unreadCount > 0 ? <span className="topbar-bell-badge">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
        </button>

        <div className="topbar-user">
          <span className="avatar avatar-sm" aria-hidden="true">{getInitials(user.name)}</span>
          <div className="topbar-user-text">
            <strong>{user.name}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
