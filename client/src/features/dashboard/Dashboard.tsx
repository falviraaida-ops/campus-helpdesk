import { useEffect, useMemo, useState } from 'react';
import { StatCard, type StatTone } from '../../components/StatCard';
import { DonutChart } from '../../components/DonutChart';
import { EmptyState } from '../../components/EmptyState';
import { Icon, type IconName } from '../../components/Icon';
import { TableSkeleton } from '../../components/Skeleton';
import { PriorityBadge, StatusBadge, VerificationBadge } from '../../components/Badges';
import { PRIORITY_LABELS } from '../../constants';
import type { AuthUser } from '../../types/auth';
import type { ViewKey } from '../../types/navigation';
import type { Ticket, TicketPriority } from '../../types/ticket';
import {
  formatClock,
  formatDateLong,
  formatRelativeTime,
  getGreeting,
} from '../../utils/format';

interface DashboardProps {
  user: AuthUser;
  tickets: Ticket[];
  isLoading: boolean;
  onNavigate: (view: ViewKey) => void;
  onViewTicket: (ticket: Ticket) => void;
}

interface ActivityEvent {
  key: string;
  title: string;
  description: string;
  time: string;
  icon: IconName;
  tone: StatTone;
}

const PRIORITY_TONE: Record<TicketPriority, string> = {
  URGENT: 'danger',
  HIGH: 'peach',
  MEDIUM: 'amber',
  LOW: 'sage',
};

export function Dashboard({ user, tickets, isLoading, onNavigate, onViewTicket }: DashboardProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const isReporter = user.role === 'REPORTER';
  const firstName = user.name.split(' ')[0];

  const stats = useMemo(() => {
    const open = tickets.filter((ticket) => ticket.status === 'Open').length;
    const inProgress = tickets.filter((ticket) => ticket.status === 'In Progress').length;
    const resolved = tickets.filter((ticket) => ticket.status === 'Resolved').length;
    const breached = tickets.filter((ticket) => ticket.slaStatus === 'Breached').length;
    const atRisk = tickets.filter((ticket) => ticket.slaStatus === 'At Risk').length;
    const pending = tickets.filter((ticket) => ticket.verificationStatus === 'PENDING').length;
    const total = tickets.length;

    return {
      open,
      inProgress,
      resolved,
      breached,
      atRisk,
      pending,
      total,
      resolvedPct: total > 0 ? Math.round((resolved / total) * 100) : 0,
    };
  }, [tickets]);

  const priorityCounts = useMemo(() => {
    return tickets.reduce<Record<TicketPriority, number>>(
      (counts, ticket) => {
        counts[ticket.priority] += 1;
        return counts;
      },
      { URGENT: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
    );
  }, [tickets]);

  const activity = useMemo<ActivityEvent[]>(() => {
    return tickets
      .map((ticket): ActivityEvent => {
        if (ticket.status === 'Resolved') {
          return {
            key: `${ticket.id}-resolved`,
            title: 'Tiket diselesaikan',
            description: `${ticket.code} · ${ticket.title}`,
            time: ticket.resolvedAt ?? ticket.updatedAt,
            icon: 'check',
            tone: 'sage',
          };
        }

        if (ticket.status === 'In Progress') {
          return {
            key: `${ticket.id}-progress`,
            title: 'Tiket sedang ditangani',
            description: `${ticket.code} · ${ticket.assigneeName ?? 'Teknisi'}`,
            time: ticket.updatedAt,
            icon: 'wrench',
            tone: 'peach',
          };
        }

        return {
          key: `${ticket.id}-created`,
          title: 'Tiket baru masuk',
          description: `${ticket.code} · ${ticket.title}`,
          time: ticket.createdAt,
          icon: 'plus',
          tone: 'blue',
        };
      })
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, 5);
  }, [tickets]);

  const recentTickets = useMemo(() => {
    return [...tickets]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5);
  }, [tickets]);

  const heroHint = stats.breached > 0
    ? `${stats.breached} tiket melewati SLA dan perlu perhatian.`
    : stats.atRisk > 0
      ? `${stats.atRisk} tiket mendekati batas SLA.`
      : 'Semua tiket dalam pemantauan SLA yang sehat.';

  return (
    <div className="dashboard">
      <section className="hero-card">
        <span className="hero-blob hero-blob-one" aria-hidden="true" />
        <span className="hero-blob hero-blob-two" aria-hidden="true" />

        <div className="hero-copy">
          <span className="hero-eyebrow">
            <Icon name="sparkle" size={15} />
            {getGreeting(now)}, {firstName}
          </span>
          <h2>
            {isReporter
              ? 'Pantau pengaduan kampus Anda dengan mudah.'
              : 'Kelola layanan kampus dengan lebih tenang.'}
          </h2>
          <p>
            {isReporter
              ? 'Lihat status tiket, batas SLA, dan riwayat penanganan dalam satu tempat.'
              : 'Pantau antrean, ambil tiket yang masuk, dan selesaikan pekerjaan tepat waktu.'}
          </p>

          <div className="hero-actions">
            {isReporter ? (
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('create')}>
                <Icon name="plus" size={17} />
                Buat tiket baru
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('tickets')}>
                <Icon name="queue" size={17} />
                Buka antrean
              </button>
            )}
            <button type="button" className="btn btn-soft" onClick={() => onNavigate('tickets')}>
              Lihat semua tiket
              <Icon name="arrow-right" size={16} />
            </button>
          </div>

          <p className="hero-hint">
            <Icon name={stats.breached > 0 ? 'alert' : 'shield'} size={15} />
            {heroHint}
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-clock">
            <span className="hero-clock-icon">
              <Icon name="clock" size={20} />
            </span>
            <strong>{formatClock(now)}</strong>
            <span>{formatDateLong(now)}</span>
          </div>

          <div className="hero-highlight">
            <span className="hero-highlight-label">Tiket aktif</span>
            <span className="hero-highlight-value">{stats.open + stats.inProgress}</span>
            <span className="hero-highlight-note">
              {stats.open} open · {stats.inProgress} in progress
            </span>
          </div>
        </div>
      </section>

      <section className="stats-grid" aria-label="Ringkasan tiket">
        <StatCard
          label="Total Tiket"
          value={stats.total}
          hint={`${stats.pending} menunggu verifikasi`}
          icon="ticket"
          tone="cream"
        />
        <StatCard
          label="Open"
          value={stats.open}
          hint="Menunggu diklaim teknisi"
          icon="inbox"
          tone="blue"
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          hint="Sedang ditangani"
          icon="wrench"
          tone="peach"
        />
        <StatCard
          label="Resolved"
          value={stats.resolved}
          hint={`${stats.breached} melewati SLA`}
          icon="check"
          tone="sage"
        />
      </section>

      <div className="dashboard-grid">
        <section className="card chart-card">
          <header className="card-head">
            <div>
              <h3>Ringkasan Status</h3>
              <p>Distribusi tiket yang sedang dipantau saat ini.</p>
            </div>
            <span className="card-tag">
              <span className="live-dot" aria-hidden="true" />
              Live
            </span>
          </header>

          <DonutChart
            segments={[
              { label: 'Open', value: stats.open, color: 'var(--chart-open)' },
              { label: 'In Progress', value: stats.inProgress, color: 'var(--chart-progress)' },
              { label: 'Resolved', value: stats.resolved, color: 'var(--chart-resolved)' },
            ]}
            centerValue={stats.total}
            centerLabel="Total tiket"
          />

          <div className="bar-section">
            <div className="bar-head">
              <h4>Distribusi prioritas</h4>
              <span>{priorityCounts.URGENT + priorityCounts.HIGH} butuh perhatian</span>
            </div>

            {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((priority) => {
              const value = priorityCounts[priority];
              const percent = stats.total > 0 ? Math.round((value / stats.total) * 100) : 0;
              return (
                <div className="bar-row" key={priority}>
                  <span className="bar-label">{PRIORITY_LABELS[priority]}</span>
                  <div className="bar-track">
                    <span
                      className={`bar-fill bar-${PRIORITY_TONE[priority]}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="bar-value">{value}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card activity-card">
          <header className="card-head">
            <div>
              <h3>Aktivitas Terbaru</h3>
              <p>Perubahan tiket paling baru.</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('tickets')}>
              Semua
              <Icon name="arrow-right" size={15} />
            </button>
          </header>

          {isLoading && activity.length === 0 ? (
            <div className="activity-skeleton" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <div className="activity-skeleton-row" key={`activity-skeleton-${index}`}>
                  <span className="skeleton-block skeleton-block-sm" />
                  <span className="skeleton-block skeleton-block-wide" />
                </div>
              ))}
            </div>
          ) : activity.length === 0 ? (
            <EmptyState
              icon="activity"
              title="Belum ada aktivitas"
              description="Aktivitas tiket akan muncul di sini setelah ada pengaduan masuk."
            />
          ) : (
            <ul className="activity-list">
              {activity.map((event) => (
                <li key={event.key} className="activity-item">
                  <span className={`activity-icon activity-icon-${event.tone}`}>
                    <Icon name={event.icon} size={17} />
                  </span>
                  <div className="activity-body">
                    <strong>{event.title}</strong>
                    <span>{event.description}</span>
                  </div>
                  <time className="activity-time" dateTime={event.time}>
                    {formatRelativeTime(event.time)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card recent-card">
        <header className="card-head">
          <div>
            <h3>Tiket Terbaru</h3>
            <p>Pembaruan terkini dari tiket yang Anda akses.</p>
          </div>
          <button type="button" className="link-btn" onClick={() => onNavigate('tickets')}>
            Lihat semua
            <Icon name="arrow-right" size={15} />
          </button>
        </header>

        {isLoading && recentTickets.length === 0 ? (
          <TableSkeleton rows={3} columns={4} />
        ) : recentTickets.length === 0 ? (
          <EmptyState
            icon="ticket"
            title="Belum ada tiket"
            description={isReporter
              ? 'Mulai dengan membuat tiket pengaduan pertama Anda.'
              : 'Tiket baru akan muncul di sini setelah dilaporkan.'}
          />
        ) : (
          <ul className="recent-list">
            {recentTickets.map((ticket) => (
              <li key={ticket.id}>
                <button type="button" className="recent-item" onClick={() => onViewTicket(ticket)}>
                  <span className="recent-icon">
                    <Icon name={ticket.categoryCode === 'IT' ? 'shield' : 'building'} size={18} />
                  </span>

                  <span className="recent-main">
                    <span className="recent-code">{ticket.code}</span>
                    <strong>{ticket.title}</strong>
                    <span className="recent-meta">
                      <Icon name="building" size={13} />
                      {ticket.location}
                      <span className="dot-sep" aria-hidden="true" />
                      {formatRelativeTime(ticket.updatedAt)}
                    </span>
                  </span>

                  <span className="recent-badges">
                    <StatusBadge status={ticket.status} />
                    <VerificationBadge status={ticket.verificationStatus} />
                    <PriorityBadge priority={ticket.priority} />
                  </span>

                  <Icon name="arrow-right" size={17} className="recent-arrow" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
