import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../api/http';
import { getVerificationQueue, verifyTicket } from '../../api/tickets.api';
import { PriorityBadge, VerificationBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { TableSkeleton } from '../../components/Skeleton';
import type { Ticket } from '../../types/ticket';
import { formatDateTime, formatRelativeTime } from '../../utils/format';

interface VerificationPageProps {
  refreshToken: number;
  onView: (ticket: Ticket) => void;
  onChanged: () => Promise<void>;
}

export function VerificationPage({ refreshToken, onView, onChanged }: VerificationPageProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Ticket | null>(null);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setTickets(await getVerificationQueue());
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'Gagal memuat antrean verifikasi.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  async function accept(ticket: Ticket) {
    setPendingId(ticket.id);
    setError(null);
    try {
      await verifyTicket(ticket.id, ticket.version, 'ACCEPTED');
      await load();
      await onChanged();
    } catch (actionError) {
      setError(actionError instanceof ApiError ? actionError.message : 'Verifikasi gagal.');
    } finally {
      setPendingId(null);
    }
  }

  async function submitRejection() {
    if (!rejecting) return;
    if (!reason.trim()) {
      setError('Alasan penolakan wajib diisi.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await verifyTicket(rejecting.id, rejecting.version, 'REJECTED', reason.trim());
      setRejecting(null);
      setReason('');
      await load();
      await onChanged();
    } catch (actionError) {
      setError(actionError instanceof ApiError ? actionError.message : 'Penolakan gagal.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page verification-page">
      <header className="page-head">
        <div>
          <div className="page-head-title">
            <h2>Verifikasi Pengaduan</h2>
            <span className="count-chip">{tickets.length} menunggu</span>
          </div>
          <p>Periksa kelengkapan identitas, kategori, foto, dan deskripsi sebelum meneruskan laporan.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void load()} disabled={isLoading}>
          <Icon name="refresh" size={16} className={isLoading ? 'is-spinning' : undefined} />
          Muat ulang
        </button>
      </header>

      {error ? <p className="inline-error">{error}</p> : null}

      {isLoading && tickets.length === 0 ? <TableSkeleton rows={4} columns={4} /> : null}

      {!isLoading && tickets.length === 0 ? (
        <EmptyState
          icon="check"
          title="Tidak ada laporan menunggu verifikasi"
          description="Semua pengaduan sudah diperiksa. Antrean baru akan muncul di sini."
        />
      ) : null}

      <div className="verify-grid">
        {tickets.map((ticket) => {
          const isPending = pendingId === ticket.id;
          return (
            <article className="card verify-card" key={ticket.id}>
              <header className="verify-card-head">
                <div>
                  <span className="ticket-code">{ticket.code}</span>
                  <h3>{ticket.title}</h3>
                </div>
                <div className="verify-badges">
                  <VerificationBadge status={ticket.verificationStatus} />
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </header>

              <p className="verify-description">{ticket.description}</p>

              <dl className="verify-meta">
                <div><dt>Pelapor</dt><dd>{ticket.reporterName} · {ticket.reporterNim ?? '-'}</dd></div>
                <div><dt>Kontak</dt><dd>{ticket.reporterEmail ?? '-'} · {ticket.reporterPhone ?? '-'}</dd></div>
                <div><dt>Program studi</dt><dd>{ticket.reporterProgramStudy ?? '-'}</dd></div>
                <div><dt>Kategori</dt><dd>{ticket.categoryName}</dd></div>
                <div><dt>Lokasi</dt><dd>{ticket.location}</dd></div>
                {ticket.facilityName ? <div><dt>Fasilitas</dt><dd>{ticket.facilityName}</dd></div> : null}
                <div><dt>Lampiran</dt><dd>{ticket.attachmentCount} file</dd></div>
                <div><dt>Dikirim</dt><dd>{formatRelativeTime(ticket.createdAt)} · {formatDateTime(ticket.createdAt)}</dd></div>
              </dl>

              <footer className="verify-actions">
                <button type="button" className="btn btn-soft" onClick={() => onView(ticket)}>
                  <Icon name="eye" size={16} />
                  Periksa detail
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => { setRejecting(ticket); setReason(''); setError(null); }}
                  disabled={isPending}
                >
                  <Icon name="close" size={16} />
                  Tolak
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => void accept(ticket)}
                  disabled={isPending}
                >
                  <Icon name="check" size={16} />
                  {isPending ? 'Memproses...' : 'Terima laporan'}
                </button>
              </footer>
            </article>
          );
        })}
      </div>

      <Modal
        open={rejecting !== null}
        title="Tolak pengaduan"
        subtitle={rejecting ? `${rejecting.code} · ${rejecting.title}` : undefined}
        onClose={() => setRejecting(null)}
      >
        <div className="form-grid">
          <label className="field field-wide">
            <span>Alasan penolakan</span>
            <textarea
              rows={4}
              value={reason}
              placeholder="Contoh: Foto tidak menunjukkan kerusakan atau lokasi belum jelas."
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <p className="muted field-wide">
            Alasan akan terlihat oleh pelapor pada riwayat tiket.
          </p>
          <div className="form-footer field-wide">
            <button type="button" className="btn btn-secondary" onClick={() => setRejecting(null)}>
              Batal
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void submitRejection()} disabled={isSubmitting}>
              {isSubmitting ? 'Menyimpan...' : 'Tolak laporan'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
