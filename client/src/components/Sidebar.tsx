import { ROLE_LABELS, type AuthUser } from '../types/auth';
import type { ViewKey } from '../types/navigation';
import { getInitials } from '../utils/format';
import { Icon, type IconName } from './Icon';

export interface NavItem {
  id: ViewKey;
  label: string;
  icon: IconName;
  badge?: number;
}

interface SidebarProps {
  user: AuthUser;
  items: NavItem[];
  activeView: ViewKey;
  open: boolean;
  onNavigate: (view: ViewKey) => void;
  onLogout: () => void;
  onClose: () => void;
}

export function Sidebar({ user, items, activeView, open, onNavigate, onLogout, onClose }: SidebarProps) {
  return (
    <aside className={`sidebar${open ? ' is-open' : ''}`} aria-label="Navigasi utama">
      <div className="sidebar-brand">
        <span className="brand-mark brand-mark-sm" aria-hidden="true">S</span>
        <div className="sidebar-brand-text">
          <strong>SINGA</strong>
          <span>Sistem Informasi Pengaduan</span>
        </div>
        <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Tutup menu">
          <Icon name="close" size={18} />
        </button>
      </div>

      <nav className="sidebar-nav">
        <p className="sidebar-section">Menu</p>
        {items.map((item) => {
          const isActive = item.id === activeView;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item${isActive ? ' is-active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="nav-icon">
                <Icon name={item.icon} size={19} />
              </span>
              <span className="nav-label">{item.label}</span>
              {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        <div className="sidebar-note">
          <Icon name="shield" size={16} />
          <span>Akses aman sesuai peran Anda</span>
        </div>

        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">{getInitials(user.name)}</span>
          <div className="sidebar-user-text">
            <strong>{user.name}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
        </div>

        <button type="button" className="nav-item nav-item-logout" onClick={onLogout}>
          <span className="nav-icon">
            <Icon name="logout" size={19} />
          </span>
          <span className="nav-label">Keluar</span>
        </button>
      </div>
    </aside>
  );
}
