import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../api/http';
import {
  addComment,
  addRating,
  assignTicket,
  claimTicket,
  downloadAttachment,
  getRating,
  getTicket,
  listAttachments,
  listComments,
  resolveTicket,
  updatePriority,
  uploadAttachments,
  verifyTicket,
} from '../../api/tickets.api';
import { listTechnicians } from '../../api/users.api';
import {
  CategoryBadge,
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  VerificationBadge,
} from '../../components/Badges';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { PRIORITY_LABELS } from '../../constants';
import { formatDateTime, formatRelativeDeadline } from '../../utils/format';
import { AuditTrail } from '../audit/AuditTrail';
import type { StaffUser, UserRole } from '../../types/auth';
import type {
  Attachment,
  Ticket,
  TicketComment,
  TicketPriority,
  TicketRating,
} from '../../types/ticket';

interface TicketDetailModalProps {
  open: boolean;
  ticketId: number | null;
  canManage: boolean;
  viewerId: number;
  viewerRole: UserRole;
  refreshToken: number;
  pendingTicketId: number | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Terjadi kesalahan. Coba lagi.';
}

export function TicketDetailModal({
  open,
  ticketId,
  canManage,
  viewerId,
  viewerRole,
  refreshToken,
  pendingTicketId,
  onClose,
  onChanged,
}: TicketDetailModalProps) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [rating, setRating] = useState<TicketRating | null>(null);
  const [technicians, setTechnicians] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [isRating, setIsRating] = useState(false);
  const [isActing, setIsActing] = useState(false);

  const loadTicket = useCallback(async (id: number, ignoreRef?: { current: boolean }) => {
    setIsLoading(true);
    setError(null);
    try {
      const [ticketData, commentData, attachmentData, ratingData] = await Promise.all([
        getTicket(id),
        listComments(id),
        listAttachments(id),
        getRating(id),
      ]);
      if (!ignoreRef || !ignoreRef.current) {
        setTicket(ticketData);
        setComments(commentData);
        setAttachments(attachmentData);
        setRating(ratingData);
      }
    } catch (loadError) {
      if (!ignoreRef || !ignoreRef.current) {
        setTicket(null);
        setError(errorText(loadError));
      }
    } finally {
      if (!ignoreRef || !ignoreRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || ticketId === null) {
      setTicket(null);
      setComments([]);
      setAttachments([]);
      setRating(null);
      setError(null);
      setActionError(null);
      return undefined;
    }

    const ignoreRef = { current: false };
    void loadTicket(ticketId, ignoreRef);
    return () => {
      ignoreRef.current = true;
    };
  }, [open, ticketId, refreshToken, loadTicket]);

  useEffect(() => {
    if (!open || viewerRole !== 'ADMIN') return;
    listTechnicians()
      .then(setTechnicians)
      .catch(() => setTechnicians([]));
  }, [open, viewerRole]);

  function canViewAudit(current: Ticket) {
    if (viewerRole === 'ADMIN') return true;
    if (viewerRole === 'TECHNICIAN') {
      return current.assignedTo === viewerId || current.createdBy === viewerId;
    }
    return false;
  }

  async function afterAction(updated?: Ticket) {
    if (updated) setTicket(updated);
    await loadTicket(ticketId as number);
    await onChanged();
  }

  async function acceptVerification() {
    if (!ticket) return;
    setIsActing(true);
    setActionError(null);
    try {
      await verifyTicket(ticket.id, ticket.version, 'ACCEPTED');
      setShowReject(false);
      await afterAction();
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsActing(false);
    }
  }

  async function rejectVerification() {
    if (!ticket) return;
    if (!rejectReason.trim()) {
      setActionError('Alasan penolakan wajib diisi.');
      return;
    }
    setIsActing(true);
    setActionError(null);
    try {
      await verifyTicket(ticket.id, ticket.version, 'REJECTED', rejectReason.trim());
      setShowReject(false);
      setRejectReason('');
      await afterAction();
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsActing(false);
    }
  }

  async function changePriority(priority: TicketPriority) {
    if (!ticket || priority === ticket.priority) return;
    setIsActing(true);
    setActionError(null);
    try {
      const updated = await updatePriority(ticket.id, ticket.version, priority);
      await afterAction(updated);
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsActing(false);
    }
  }

  async function assignTo(assignedTo: number) {
    if (!ticket || !assignedTo) return;
    setIsActing(true);
    setActionError(null);
    try {
      const updated = await assignTicket(ticket.id, ticket.version, assignedTo);
      await afterAction(updated);
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsActing(false);
    }
  }

  async function directClaim() {
    if (!ticket) return;
    setIsActing(true);
    setActionError(null);
    try {
      const updated = await claimTicket(ticket.id, ticket.version);
      await afterAction(updated);
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsActing(false);
    }
  }

  async function directResolve() {
    if (!ticket) return;
    setIsActing(true);
    setActionError(null);
    try {
      const updated = await resolveTicket(ticket.id, ticket.version);
      await afterAction(updated);
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsActing(false);
    }
  }

  async function postComment() {
    if (!ticket || !commentBody.trim()) return;
    setIsPostingComment(true);
    setActionError(null);
    try {
      await addComment(ticket.id, commentBody.trim(), isInternal);
      setCommentBody('');
      setComments(await listComments(ticket.id));
      await onChanged();
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsPostingComment(false);
    }
  }

  async function upload() {
    if (!ticket || uploadFiles.length === 0) return;
    setIsUploading(true);
    setActionError(null);
    try {
      await uploadAttachments(ticket.id, uploadFiles);
      setUploadFiles([]);
      setAttachments(await listAttachments(ticket.id));
      await onChanged();
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsUploading(false);
    }
  }

  async function submitRating() {
    if (!ticket) return;
    setIsRating(true);
    setActionError(null);
    try {
      const created = await addRating(ticket.id, ratingScore, ratingComment.trim() || undefined);
      setRating(created);
      await onChanged();
    } catch (actionFailure) {
      setActionError(errorText(actionFailure));
    } finally {
      setIsRating(false);
    }
  }

  function renderActions(current: Ticket) {
    if (!canManage) return null;
    const isPending = pendingTicketId === current.id || isActing;

    if (current.verificationStatus !== 'ACCEPTED') {
      return <p className="muted">Tiket belum dapat ditangani sebelum diverifikasi admin.</p>;
    }

    if (current.status === 'Open') {
      return (
        <button type="button" className="btn btn-primary" onClick={() => void directClaim()} disabled={isPending}>
          <Icon name="wrench" size={16} />
          {isPending ? 'Memproses...' : 'Claim tiket'}
        </button>
      );
    }

    if (current.status === 'In Progress') {
      const canResolveCurrent = viewerRole === 'ADMIN' || current.assignedTo === viewerId;
      return canResolveCurrent ? (
        <button type="button" className="btn btn-success" onClick={() => void directResolve()} disabled={isPending}>
          <Icon name="check" size={16} />
          {isPending ? 'Memproses...' : 'Resolve tiket'}
        </button>
      ) : (
        <p className="muted">Tiket ini sedang ditangani teknisi lain.</p>
      );
    }

    return (
      <button type="button" className="btn btn-disabled" disabled>
        <Icon name="check" size={16} />
        Tiket selesai
      </button>
    );
  }

  return (
    <Modal
      open={open}
      title={ticket ? ticket.title : 'Detail Tiket'}
      subtitle={ticket ? `${ticket.code} · Versi ${ticket.version}` : undefined}
      size="lg"
      onClose={onClose}
    >
      {isLoading && !ticket ? <p className="state-message">Memuat detail tiket...</p> : null}
      {error ? <p className="inline-error">{error}</p> : null}
      {actionError ? <p className="inline-error">{actionError}</p> : null}

      {ticket ? (
        <div className="detail-layout">
          <div className="detail-main">
            <div className="detail-badges">
              <StatusBadge status={ticket.status} />
              <VerificationBadge status={ticket.verificationStatus} />
              <CategoryBadge categoryName={ticket.categoryName} />
              <PriorityBadge priority={ticket.priority} />
              <SlaBadge status={ticket.slaStatus} />
            </div>

            {ticket.verificationStatus === 'REJECTED' ? (
              <div className="rejection-box">
                <Icon name="alert" size={18} />
                <div>
                  <strong>Pengaduan ditolak admin</strong>
                  <span>{ticket.rejectionReason ?? 'Tidak ada alasan tercatat.'}</span>
                </div>
              </div>
            ) : null}

            <section className="detail-section">
              <h3>Deskripsi</h3>
              <p className="detail-description">{ticket.description}</p>
            </section>

            <div className="detail-facts">
              <article className="fact-card">
                <span className="fact-icon fact-icon-blue"><Icon name="building" size={18} /></span>
                <div>
                  <span>Lokasi</span>
                  <strong>{ticket.location}</strong>
                  {ticket.facilityName ? <small>{ticket.facilityName}</small> : null}
                </div>
              </article>

              <article className="fact-card">
                <span className="fact-icon fact-icon-cream"><Icon name="user" size={18} /></span>
                <div>
                  <span>Pelapor</span>
                  <strong>{ticket.reporterName}</strong>
                  <small>{ticket.reporterNim ?? '-'} · {ticket.reporterProgramStudy ?? '-'}</small>
                </div>
              </article>

              <article className="fact-card">
                <span className="fact-icon fact-icon-peach"><Icon name="wrench" size={18} /></span>
                <div>
                  <span>Teknisi</span>
                  <strong>{ticket.assigneeName ?? 'Belum ditugaskan'}</strong>
                  <small>{ticket.reporterEmail ?? '-'} · {ticket.reporterPhone ?? '-'}</small>
                </div>
              </article>
            </div>

            <section className="detail-section">
              <div className="section-head-row">
                <h3>Lampiran</h3>
                <span className="count-chip">{attachments.length} file</span>
              </div>
              {attachments.length === 0 ? (
                <p className="muted">Belum ada lampiran.</p>
              ) : (
                <ul className="attachment-list">
                  {attachments.map((attachment) => (
                    <li key={attachment.id}>
                      <span className="attachment-icon"><Icon name="file" size={18} /></span>
                      <div className="attachment-main">
                        <strong>{attachment.originalName}</strong>
                        <span>{(attachment.sizeBytes / 1024).toFixed(0)} KB · {attachment.uploaderName ?? '-'}</span>
                      </div>
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => void downloadAttachment(attachment)}>
                        <Icon name="upload" size={14} className="flip-down" />
                        Unduh
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="upload-inline">
                <label className="upload-inline-input">
                  <Icon name="file" size={16} />
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={(event) => setUploadFiles(Array.from(event.target.files ?? []))}
                  />
                  <span>{uploadFiles.length ? `${uploadFiles.length} file dipilih` : 'Tambah lampiran'}</span>
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => void upload()}
                  disabled={isUploading || uploadFiles.length === 0}
                >
                  {isUploading ? 'Mengunggah...' : 'Unggah'}
                </button>
              </div>
            </section>

            <section className="detail-section">
              <div className="section-head-row">
                <h3>Diskusi</h3>
                <span className="count-chip">{comments.length} komentar</span>
              </div>
              <ul className="comment-list">
                {comments.map((comment) => (
                  <li key={comment.id} className={`comment-item${comment.isInternal ? ' is-internal' : ''}`}>
                    <span className="avatar avatar-xs">{comment.authorName.slice(0, 1).toUpperCase()}</span>
                    <div>
                      <div className="comment-head">
                        <strong>{comment.authorName}</strong>
                        <time>{formatDateTime(comment.createdAt)}</time>
                        {comment.isInternal ? <span className="badge badge-category">Internal</span> : null}
                      </div>
                      <p>{comment.body}</p>
                    </div>
                  </li>
                ))}
                {comments.length === 0 ? <li className="muted">Belum ada diskusi.</li> : null}
              </ul>

              <div className="comment-form">
                <textarea
                  rows={3}
                  value={commentBody}
                  placeholder="Tulis komentar atau informasi tambahan..."
                  onChange={(event) => setCommentBody(event.target.value)}
                />
                <div className="comment-form-foot">
                  {viewerRole !== 'REPORTER' ? (
                    <label className="check-field">
                      <input type="checkbox" checked={isInternal} onChange={(event) => setIsInternal(event.target.checked)} />
                      Catatan internal
                    </label>
                  ) : <span />}
                  <button type="button" className="btn btn-primary btn-xs" onClick={() => void postComment()} disabled={isPostingComment || !commentBody.trim()}>
                    {isPostingComment ? 'Mengirim...' : 'Kirim komentar'}
                  </button>
                </div>
              </div>
            </section>

            {canViewAudit(ticket) ? <AuditTrail ticketId={ticket.id} refreshToken={refreshToken} /> : null}
          </div>

          <aside className="detail-aside">
            <section className="card side-card sla-card">
              <span className="side-icon"><Icon name="clock" size={20} /></span>
              <span className="side-label">Status SLA</span>
              <SlaBadge status={ticket.slaStatus} />
              <div className="sla-deadline">
                <span>Batas waktu</span>
                <strong>{formatDateTime(ticket.slaDeadline)}</strong>
                <small>{formatRelativeDeadline(ticket.slaDeadline)}</small>
              </div>
            </section>

            {viewerRole === 'ADMIN' && ticket.verificationStatus === 'PENDING' ? (
              <section className="card side-card">
                <h3>Verifikasi admin</h3>
                <div className="side-actions">
                  <button type="button" className="btn btn-success" onClick={() => void acceptVerification()} disabled={isActing}>
                    <Icon name="check" size={16} />
                    Terima laporan
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowReject((current) => !current)} disabled={isActing}>
                    <Icon name="close" size={16} />
                    Tolak laporan
                  </button>
                  {showReject ? (
                    <div className="reject-form">
                      <textarea
                        rows={3}
                        value={rejectReason}
                        placeholder="Alasan penolakan..."
                        onChange={(event) => setRejectReason(event.target.value)}
                      />
                      <button type="button" className="btn btn-danger btn-small" onClick={() => void rejectVerification()} disabled={isActing}>
                        Konfirmasi tolak
                      </button>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            {canManage && ticket.verificationStatus === 'ACCEPTED' ? (
              <section className="card side-card">
                <h3>Penanganan</h3>
                <div className="side-actions">
                  {renderActions(ticket)}
                  <label className="field compact-field">
                    <span>Prioritas</span>
                    <select
                      value={ticket.priority}
                      onChange={(event) => void changePriority(event.target.value as TicketPriority)}
                      disabled={isActing}
                    >
                      {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((priority) => (
                        <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
                      ))}
                    </select>
                  </label>
                  {viewerRole === 'ADMIN' ? (
                    <label className="field compact-field">
                      <span>Tugaskan teknisi</span>
                      <select
                        value={ticket.assignedTo ?? ''}
                        onChange={(event) => void assignTo(Number(event.target.value))}
                        disabled={isActing}
                      >
                        <option value="">Pilih teknisi</option>
                        {technicians.map((technician) => (
                          <option key={technician.id} value={technician.id}>{technician.name}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <button type="button" className="btn btn-secondary" onClick={() => void loadTicket(ticket.id)} disabled={isLoading}>
                    <Icon name="refresh" size={16} className={isLoading ? 'is-spinning' : undefined} />
                    Muat ulang detail
                  </button>
                </div>
              </section>
            ) : null}

            {viewerRole === 'REPORTER' && ticket.status === 'Resolved' && !rating ? (
              <section className="card side-card">
                <h3>Nilai penanganan</h3>
                <div className="rating-form">
                  <div className="rating-stars" role="group" aria-label="Rating">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        className={score <= ratingScore ? 'is-active' : ''}
                        onClick={() => setRatingScore(score)}
                        aria-label={`${score} bintang`}
                      >
                        <Icon name="star" size={20} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={ratingComment}
                    placeholder="Ceritakan pengalaman penanganan..."
                    onChange={(event) => setRatingComment(event.target.value)}
                  />
                  <button type="button" className="btn btn-primary btn-small" onClick={() => void submitRating()} disabled={isRating}>
                    {isRating ? 'Menyimpan...' : 'Kirim penilaian'}
                  </button>
                </div>
              </section>
            ) : null}

            {rating ? (
              <section className="card side-card">
                <h3>Penilaian pelapor</h3>
                <div className="rating-display">
                  <strong>{rating.score}/5</strong>
                  <div className="rating-stars is-readonly">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <span key={score} className={score <= rating.score ? 'is-active' : ''}><Icon name="star" size={16} /></span>
                    ))}
                  </div>
                </div>
                {rating.comment ? <p className="muted">{rating.comment}</p> : null}
              </section>
            ) : null}

            <section className="card side-card">
              <h3>Linimasa</h3>
              <ul className="mini-timeline">
                <li><span>Dibuat</span><strong>{formatDateTime(ticket.createdAt)}</strong></li>
                <li><span>Diverifikasi</span><strong>{ticket.verifiedAt ? formatDateTime(ticket.verifiedAt) : 'Belum'}</strong></li>
                <li><span>Diperbarui</span><strong>{formatDateTime(ticket.updatedAt)}</strong></li>
                <li><span>Diselesaikan</span><strong>{ticket.resolvedAt ? formatDateTime(ticket.resolvedAt) : 'Belum selesai'}</strong></li>
              </ul>
            </section>
          </aside>
        </div>
      ) : null}
    </Modal>
  );
}
