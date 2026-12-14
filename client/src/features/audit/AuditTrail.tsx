import { useCallback, useEffect, useState } from 'react';
import { getAuditLogs } from '../../api/tickets.api';
import { ActionBadge } from '../../components/Badges';
import { Icon, type IconName } from '../../components/Icon';
import { formatDateTime } from '../../utils/format';
import type { AuditLog } from '../../types/ticket';

interface AuditTrailProps {
  ticketId: number;
  refreshToken: number;
}

const ACTION_ICON: Record<string, IconName> = {
  CREATE: 'plus',
  CLAIM: 'wrench',
  RESOLVE: 'check',
  ASSIGN: 'users',
  VERIFY_ACCEPT: 'shield',
  VERIFY_REJECT: 'close',
  PRIORITY_CHANGE: 'sliders',
  COMMENT: 'mail',
  ATTACHMENT: 'file',
  RATING: 'star',
};

const ACTION_TONE: Record<string, string> = {
  CREATE: 'blue',
  CLAIM: 'peach',
  RESOLVE: 'sage',
  ASSIGN: 'blue',
  VERIFY_ACCEPT: 'sage',
  VERIFY_REJECT: 'danger',
  PRIORITY_CHANGE: 'peach',
  COMMENT: 'blue',
  ATTACHMENT: 'cream',
  RATING: 'peach',
};

function toneOf(action: string): string {
  return ACTION_TONE[action] ?? 'blue';
}

function iconOf(action: string): IconName {
  return ACTION_ICON[action] ?? 'activity';
}

export function AuditTrail({ ticketId, refreshToken }: AuditTrailProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async (ignoreRef?: { current: boolean }) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getAuditLogs(ticketId);
      if (!ignoreRef || !ignoreRef.current) setLogs(data);
    } catch (loadError) {
      if (!ignoreRef || !ignoreRef.current) {
        setError(loadError instanceof Error ? loadError.message : 'Gagal memuat audit trail.');
      }
    } finally {
      if (!ignoreRef || !ignoreRef.current) setIsLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    const ignoreRef = { current: false };
    void loadLogs(ignoreRef);
    return () => {
      ignoreRef.current = true;
    };
  }, [loadLogs, refreshToken]);

  return (
    <section className="audit-section">
      <header className="audit-head">
        <div>
          <h3>Audit Trail</h3>
          <p>Riwayat perubahan kronologis dan read-only.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => void loadLogs()} disabled={isLoading}>
          <Icon name="refresh" size={15} className={isLoading ? 'is-spinning' : undefined} />
          {isLoading ? 'Memuat...' : 'Muat ulang'}
        </button>
      </header>

      {error ? <p className="inline-error">{error}</p> : null}

      {isLoading && logs.length === 0 ? (
        <div className="timeline-skeleton" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="timeline-skeleton-row" key={`timeline-skeleton-${index}`}>
              <span className="skeleton-dot" />
              <span className="skeleton-block skeleton-block-wide" />
            </div>
          ))}
        </div>
      ) : null}

      {!error && !isLoading && logs.length === 0 ? (
        <p className="state-message">Belum ada audit log untuk tiket ini.</p>
      ) : null}

      {logs.length > 0 ? (
        <ol className="timeline">
          {logs.map((log) => (
            <li key={log.id} className="timeline-item">
              <span className={`timeline-marker timeline-marker-${toneOf(log.action)}`}>
                <Icon name={iconOf(log.action)} size={14} />
              </span>

              <div className="timeline-card">
                <div className="timeline-top">
                  <ActionBadge action={log.action} />
                  <time className="timeline-time" dateTime={log.createdAt}>{formatDateTime(log.createdAt)}</time>
                </div>

                {log.newStatus ? (
                  <p className="timeline-transition">
                    <span>{log.oldStatus ?? 'Baru'}</span>
                    <Icon name="arrow-right" size={14} />
                    <strong>{log.newStatus}</strong>
                  </p>
                ) : null}

                {log.details && Object.keys(log.details).length > 0 ? (
                  <p className="timeline-detail">{JSON.stringify(log.details)}</p>
                ) : null}

                <p className="timeline-actor">
                  <Icon name="user" size={13} />
                  {log.actorName}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
