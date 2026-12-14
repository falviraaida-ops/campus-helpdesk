import { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { StatCard } from '../../components/StatCard';
import { PRIORITY_LABELS, VERIFICATION_LABELS } from '../../constants';
import type { Ticket, TicketPriority, VerificationStatus } from '../../types/ticket';

interface ReportsPageProps {
  tickets: Ticket[];
}

type Period = 'all' | '7' | '30' | '90';

function withinPeriod(ticket: Ticket, period: Period): boolean {
  if (period === 'all') return true;
  const days = Number(period);
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return new Date(ticket.createdAt).getTime() >= cutoff;
}

export function ReportsPage({ tickets }: ReportsPageProps) {
  const [period, setPeriod] = useState<Period>('30');

  const filtered = useMemo(
    () => tickets.filter((ticket) => withinPeriod(ticket, period)),
    [tickets, period],
  );

  const summary = useMemo(() => {
    const resolved = filtered.filter((ticket) => ticket.status === 'Resolved').length;
    const rejected = filtered.filter((ticket) => ticket.verificationStatus === 'REJECTED').length;
    const breached = filtered.filter((ticket) => ticket.slaStatus === 'Breached').length;
    const rated = filtered.filter((ticket) => ticket.ratingScore !== null);
    const ratingAverage = rated.length
      ? rated.reduce((sum, ticket) => sum + (ticket.ratingScore ?? 0), 0) / rated.length
      : 0;
    return {
      total: filtered.length,
      resolved,
      rejected,
      breached,
      ratingAverage,
      completion: filtered.length ? Math.round((resolved / filtered.length) * 100) : 0,
    };
  }, [filtered]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((ticket) => map.set(ticket.categoryName, (map.get(ticket.categoryName) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const byPriority = useMemo(() => {
    const map: Record<TicketPriority, number> = { URGENT: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    filtered.forEach((ticket) => { map[ticket.priority] += 1; });
    return map;
  }, [filtered]);

  const byVerification = useMemo(() => {
    const map: Record<VerificationStatus, number> = { PENDING: 0, ACCEPTED: 0, REJECTED: 0 };
    filtered.forEach((ticket) => { map[ticket.verificationStatus] += 1; });
    return map;
  }, [filtered]);

  function exportCsv() {
    const rows = [
      ['Kode', 'Judul', 'Kategori', 'Prioritas', 'Status', 'Verifikasi', 'SLA', 'Pelapor', 'Teknisi', 'Dibuat'],
      ...filtered.map((ticket) => [
        ticket.code,
        ticket.title,
        ticket.categoryName,
        ticket.priority,
        ticket.status,
        ticket.verificationStatus,
        ticket.slaStatus,
        ticket.reporterName,
        ticket.assigneeName ?? '-',
        ticket.createdAt,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `singa-report-${period}-hari.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page reports-page">
      <header className="page-head">
        <div>
          <div className="page-head-title"><h2>Laporan & Statistik</h2></div>
          <p>Ringkasan pengaduan untuk evaluasi layanan kampus.</p>
        </div>
        <div className="toolbar-controls">
          <label className="select-field">
            <Icon name="calendar" size={16} />
            <select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
              <option value="7">7 hari terakhir</option>
              <option value="30">30 hari terakhir</option>
              <option value="90">90 hari terakhir</option>
              <option value="all">Semua periode</option>
            </select>
            <Icon name="chevron-down" size={14} className="select-chevron" />
          </label>
          <button type="button" className="btn btn-secondary" onClick={exportCsv}>
            <Icon name="file" size={16} />
            Unduh CSV
          </button>
        </div>
      </header>

      <div className="stats-grid">
        <StatCard label="Total Pengaduan" value={summary.total} hint={`${summary.completion}% selesai`} icon="ticket" tone="blue" />
        <StatCard label="Selesai" value={summary.resolved} hint="status Resolved" icon="check" tone="sage" />
        <StatCard label="Pelanggaran SLA" value={summary.breached} hint={summary.rejected ? `${summary.rejected} laporan ditolak` : 'perlu evaluasi'} icon="alert" tone="peach" />
        <StatCard label="Rata-rata Rating" value={summary.ratingAverage ? summary.ratingAverage.toFixed(1) : '-'} hint="skala 1-5" icon="star" tone="cream" />
      </div>

      <div className="reports-grid">
        <section className="card chart-card">
          <header className="card-head"><div><h3>Pengaduan per Kategori</h3><p>Distribusi laporan pada periode terpilih.</p></div></header>
          {byCategory.length === 0 ? <p className="state-message">Belum ada data.</p> : (
            <div className="report-bars">
              {byCategory.map(([name, count]) => {
                const percent = summary.total ? Math.round((count / summary.total) * 100) : 0;
                return (
                  <div className="bar-row" key={name}>
                    <span className="bar-label">{name}</span>
                    <div className="bar-track"><span className="bar-fill bar-blue" style={{ width: `${percent}%` }} /></div>
                    <span className="bar-value">{count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card chart-card">
          <header className="card-head"><div><h3>Status Verifikasi</h3><p>Kualitas kelengkapan laporan masuk.</p></div></header>
          <div className="report-bars">
            {(Object.keys(byVerification) as VerificationStatus[]).map((status) => {
              const count = byVerification[status];
              const percent = summary.total ? Math.round((count / summary.total) * 100) : 0;
              return (
                <div className="bar-row" key={status}>
                  <span className="bar-label">{VERIFICATION_LABELS[status]}</span>
                  <div className="bar-track"><span className="bar-fill bar-sage" style={{ width: `${percent}%` }} /></div>
                  <span className="bar-value">{count}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card chart-card">
          <header className="card-head"><div><h3>Prioritas</h3><p>Beban laporan berdasarkan prioritas.</p></div></header>
          <div className="report-bars">
            {(Object.keys(byPriority) as TicketPriority[]).map((priority) => {
              const count = byPriority[priority];
              const percent = summary.total ? Math.round((count / summary.total) * 100) : 0;
              return (
                <div className="bar-row" key={priority}>
                  <span className="bar-label">{PRIORITY_LABELS[priority]}</span>
                  <div className="bar-track"><span className="bar-fill bar-peach" style={{ width: `${percent}%` }} /></div>
                  <span className="bar-value">{count}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
