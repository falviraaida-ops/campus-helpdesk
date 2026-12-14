import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  VERIFICATION_LABELS,
} from '../../constants';
import type { AuthUser } from '../../types/auth';
import type {
  Ticket,
  TicketPriority,
  TicketStatus,
  VerificationStatus,
} from '../../types/ticket';
import { TicketTable } from './TicketTable';

type StatusFilter = 'all' | TicketStatus;
type PriorityFilter = 'all' | TicketPriority;
type VerificationFilter = 'all' | VerificationStatus;
type SortKey = 'recent' | 'priority' | 'sla';

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'Open', label: 'Open' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Resolved', label: 'Resolved' },
];

const STATUS_ORDER: Record<TicketStatus, number> = {
  Open: 0,
  'In Progress': 1,
  Resolved: 2,
};

interface TicketsPageProps {
  user: AuthUser;
  tickets: Ticket[];
  isLoading: boolean;
  pendingTicketId: number | null;
  onView: (ticket: Ticket) => void;
  onClaim: (ticket: Ticket) => void;
  onResolve: (ticket: Ticket) => void;
  onGoCreate: () => void;
}

export function TicketsPage({
  user,
  tickets,
  isLoading,
  pendingTicketId,
  onView,
  onClaim,
  onResolve,
  onGoCreate,
}: TicketsPageProps) {
  const isReporter = user.role === 'REPORTER';
  const canManage = user.role === 'TECHNICIAN' || user.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>(isReporter ? 'recent' : 'priority');

  const statusCounts = useMemo(() => {
    return tickets.reduce<Record<TicketStatus, number>>(
      (counts, ticket) => {
        counts[ticket.status] += 1;
        return counts;
      },
      { Open: 0, 'In Progress': 0, Resolved: 0 },
    );
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    const result = tickets.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && ticket.priority !== priorityFilter) return false;
      if (verificationFilter !== 'all' && ticket.verificationStatus !== verificationFilter) return false;
      if (!query) return true;

      return [
        ticket.code,
        ticket.title,
        ticket.location,
        ticket.reporterName,
        ticket.reporterNim ?? '',
        ticket.assigneeName ?? '',
        ticket.description,
        ticket.facilityName ?? '',
      ].some((value) => value.toLowerCase().includes(query));
    });

    return [...result].sort((a, b) => {
      if (sortKey === 'recent') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (sortKey === 'sla') {
        return new Date(a.slaDeadline).getTime() - new Date(b.slaDeadline).getTime();
      }
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      const priorityDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return new Date(a.slaDeadline).getTime() - new Date(b.slaDeadline).getTime();
    });
  }, [tickets, search, statusFilter, priorityFilter, verificationFilter, sortKey]);

  const hasActiveFilters = search.trim() !== ''
    || statusFilter !== 'all'
    || priorityFilter !== 'all'
    || verificationFilter !== 'all';

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setVerificationFilter('all');
  }

  function emptyState() {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title="Tidak ada tiket yang cocok"
          description="Coba ubah kata kunci pencarian atau filter status, prioritas, dan verifikasi."
          action={(
            <button type="button" className="btn btn-secondary" onClick={resetFilters}>
              <Icon name="refresh" size={16} />
              Reset filter
            </button>
          )}
        />
      );
    }

    if (isReporter) {
      return (
        <EmptyState
          icon="ticket"
          title="Belum ada tiket"
          description="Tiket yang Anda buat akan tampil di sini beserta status verifikasinya."
          action={(
            <button type="button" className="btn btn-primary" onClick={onGoCreate}>
              <Icon name="plus" size={16} />
              Buat tiket pertama
            </button>
          )}
        />
      );
    }

    return (
      <EmptyState
        icon="check"
        title="Antrean bersih"
        description="Tidak ada tiket yang perlu ditangani saat ini. Kerja bagus!"
      />
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="page-head-title">
            <h2>{isReporter ? 'Tiket Saya' : 'Antrean & Semua Tiket'}</h2>
            <span className="count-chip">{filteredTickets.length} tiket</span>
          </div>
          <p>
            {isReporter
              ? 'Pantau verifikasi, status pengaduan, dan batas SLA Anda.'
              : 'Kelola tiket terverifikasi, klaim pekerjaan, dan selesaikan sesuai SLA.'}
          </p>
        </div>

        {isReporter ? (
          <button type="button" className="btn btn-primary" onClick={onGoCreate}>
            <Icon name="plus" size={17} />
            Buat Tiket
          </button>
        ) : null}
      </header>

      <div className="toolbar-card">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            placeholder="Cari kode, judul, NIM, lokasi, atau pelapor..."
            aria-label="Cari tiket"
            onChange={(event) => setSearch(event.target.value)}
          />
          {search ? (
            <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Hapus pencarian">
              <Icon name="close" size={14} />
            </button>
          ) : null}
        </div>

        <div className="toolbar-controls">
          <label className="select-field">
            <Icon name="shield" size={16} />
            <select
              value={verificationFilter}
              aria-label="Filter verifikasi"
              onChange={(event) => setVerificationFilter(event.target.value as VerificationFilter)}
            >
              <option value="all">Semua verifikasi</option>
              {(Object.keys(VERIFICATION_LABELS) as VerificationStatus[]).map((status) => (
                <option key={status} value={status}>{VERIFICATION_LABELS[status]}</option>
              ))}
            </select>
            <Icon name="chevron-down" size={14} className="select-chevron" />
          </label>

          <label className="select-field">
            <Icon name="sliders" size={16} />
            <select
              value={priorityFilter}
              aria-label="Filter prioritas"
              onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}
            >
              <option value="all">Semua prioritas</option>
              {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((priority) => (
                <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
              ))}
            </select>
            <Icon name="chevron-down" size={14} className="select-chevron" />
          </label>

          <label className="select-field">
            <Icon name="chart" size={16} />
            <select
              value={sortKey}
              aria-label="Urutkan tiket"
              onChange={(event) => setSortKey(event.target.value as SortKey)}
            >
              <option value="priority">Prioritas</option>
              <option value="recent">Terbaru</option>
              <option value="sla">Batas SLA</option>
            </select>
            <Icon name="chevron-down" size={14} className="select-chevron" />
          </label>
        </div>
      </div>

      <div className="filter-chips" role="group" aria-label="Filter status">
        {STATUS_FILTERS.map((filter) => {
          const count = filter.value === 'all' ? tickets.length : statusCounts[filter.value];
          const isActive = statusFilter === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              className={`filter-chip${isActive ? ' is-active' : ''}`}
              onClick={() => setStatusFilter(filter.value)}
              aria-pressed={isActive}
            >
              {filter.label}
              <span>{count}</span>
            </button>
          );
        })}

        {hasActiveFilters ? (
          <button type="button" className="filter-reset" onClick={resetFilters}>
            <Icon name="refresh" size={14} />
            Reset
          </button>
        ) : null}
      </div>

      <div className="card table-card">
        <TicketTable
          tickets={filteredTickets}
          isLoading={isLoading}
          canManage={canManage}
          viewerId={user.id}
          viewerRole={user.role}
          pendingTicketId={pendingTicketId}
          emptyState={emptyState()}
          onView={onView}
          onClaim={onClaim}
          onResolve={onResolve}
        />
      </div>
    </div>
  );
}
