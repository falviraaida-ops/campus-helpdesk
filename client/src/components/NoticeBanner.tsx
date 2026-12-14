import type { Notice, NoticeKind } from '../types/notice';
import { Icon, type IconName } from './Icon';

const NOTICE_ICON: Record<NoticeKind, IconName> = {
  success: 'check',
  info: 'bell',
  warning: 'alert',
  error: 'alert',
  conflict: 'refresh',
};

interface NoticeBannerProps {
  notice: Notice;
  onDismiss: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function NoticeBanner({ notice, onDismiss, onRefresh, isRefreshing }: NoticeBannerProps) {
  return (
    <div className={`notice notice-${notice.kind}`} role="alert">
      <span className="notice-icon" aria-hidden="true">
        <Icon name={NOTICE_ICON[notice.kind]} size={20} />
      </span>

      <div className="notice-body">
        <strong>{notice.title}</strong>
        <p>{notice.message}</p>
        {notice.detail ? <p className="notice-detail">{notice.detail}</p> : null}
      </div>

      <div className="notice-actions">
        {notice.canRefresh ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={onRefresh} disabled={isRefreshing}>
            {isRefreshing ? 'Memuat...' : 'Muat ulang'}
          </button>
        ) : null}
        <button type="button" className="icon-btn notice-dismiss" onClick={onDismiss} aria-label="Tutup notifikasi">
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}
