import type { ReactNode } from 'react';
import {
  CategoryBadge,
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  VerificationBadge,
} from '../../components/Badges';
import { Icon } from '../../components/Icon';
import { TableSkeleton } from '../../components/Skeleton';
import type { UserRole } from '../../types/auth';
import type { Ticket } from '../../types/ticket';
import { formatRelativeDeadline, formatRelativeTime, getInitials } from '../../utils/format';

interface TicketTableProps {
  tickets: Ticket[];
  isLoading: boolean;
  canManage: boolean;
  viewerId: number;
  viewerRole: UserRole;
  pendingTicketId: number | null;
  emptyState: ReactNode;
  onView: (ticket: Ticket) => void;
  onClaim: (ticket: Ticket) => void;
  onResolve: (ticket: Ticket) => void;
}

export function TicketTable({
  tickets,
  isLoading,
  canManage,
  viewerId,
  viewerRole,
  pendingTicketId,
  emptyState,
  onView,
  onClaim,
  onResolve,
}: TicketTableProps) {
  if (isLoading && tickets.length === 0) {
    return <TableSkeleton rows={5} columns={9} />;
  }

  if (!isLoading && tickets.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <div className={`table-wrap${isLoading ? ' is-refreshing' : ''}`}>
      {isLoading ? <div className="table-loading-bar" aria-hidden="true" /> : null}

      <table className="ticket-table">
        <thead>
          <tr>
            <th scope="col">Tiket</th>
            <th scope="col">Status</th>
            <th scope="col">Verifikasi</th>
            <th scope="col">Kategori</th>
            <th scope="col">Prioritas</th>
            <th scope="col">SLA</th>
            <th scope="col">Teknisi</th>
            <th scope="col">Diperbarui</th>
            <th scope="col" className="cell-actions">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => {
            const isPending = pendingTicketId === ticket.id;
            return (
              <tr key={ticket.id} className="ticket-row">
                <td data-label="Tiket">
                  <button type="button" className="ticket-title-btn" onClick={() => onView(ticket)}>
                    <span className="ticket-code">{ticket.code}</span>
                    <strong>{ticket.title}</strong>
                    <span className="ticket-meta">
                      <Icon name="building" size={14} />
                      {ticket.location}
                      <span className="dot-sep" aria-hidden="true" />
                      {ticket.reporterName} · {ticket.reporterNim ?? '-'}
                    </span>
                  </button>
                </td>
                <td data-label="Status">
                  <StatusBadge status={ticket.status} />
                  <span className="cell-sub">Versi {ticket.version}</span>
                </td>
                <td data-label="Verifikasi">
                  <VerificationBadge status={ticket.verificationStatus} />
                </td>
                <td data-label="Kategori">
                  <CategoryBadge categoryName={ticket.categoryName} />
                </td>
                <td data-label="Prioritas">
                  <PriorityBadge priority={ticket.priority} />
                </td>
                <td data-label="SLA">
                  <SlaBadge status={ticket.slaStatus} />
                  <span className="cell-sub">{formatRelativeDeadline(ticket.slaDeadline)}</span>
                </td>
                <td data-label="Teknisi">
                  <span className={`table-person${ticket.assigneeName ? '' : ' is-unassigned'}`}>
                    {ticket.assigneeName ? (
                      <>
                        <span className="avatar avatar-xs" aria-hidden="true">{getInitials(ticket.assigneeName)}</span>
                        {ticket.assigneeName}
                      </>
                    ) : (
                      'Belum ditugaskan'
                    )}
                  </span>
                </td>
                <td data-label="Diperbarui">
                  <time className="cell-time" dateTime={ticket.updatedAt}>{formatRelativeTime(ticket.updatedAt)}</time>
                </td>
                <td data-label="Aksi" className="cell-actions">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onView(ticket)}
                      aria-label={`Lihat detail ${ticket.code}`}
                      title="Lihat detail"
                    >
                      <Icon name="eye" size={17} />
                    </button>

                    {canManage && ticket.verificationStatus === 'ACCEPTED' && ticket.status === 'Open' ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => onClaim(ticket)}
                        disabled={isPending}
                      >
                        {isPending ? '...' : 'Claim'}
                      </button>
                    ) : null}

                    {canManage
                      && ticket.verificationStatus === 'ACCEPTED'
                      && ticket.status === 'In Progress'
                      && (viewerRole === 'ADMIN' || ticket.assignedTo === viewerId) ? (
                        <button
                          type="button"
                          className="btn btn-success btn-xs"
                          onClick={() => onResolve(ticket)}
                          disabled={isPending}
                        >
                          {isPending ? '...' : 'Resolve'}
                        </button>
                      ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
