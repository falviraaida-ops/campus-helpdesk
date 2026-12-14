import type { TicketPriority, TicketStatus, VerificationStatus } from './types/ticket';

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  URGENT: 'Mendesak',
  HIGH: 'Tinggi',
  MEDIUM: 'Sedang',
  LOW: 'Rendah',
};

export const PRIORITY_ORDER: Record<TicketPriority, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export const PRIORITY_HOURS: Record<TicketPriority, number> = {
  URGENT: 2,
  HIGH: 4,
  MEDIUM: 24,
  LOW: 48,
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  PENDING: 'Menunggu Verifikasi',
  ACCEPTED: 'Terverifikasi',
  REJECTED: 'Ditolak',
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  Open: 'Open',
  'In Progress': 'In Progress',
  Resolved: 'Resolved',
};

export const SINGA = {
  name: 'SINGA',
  longName: 'Sistem Informasi Pengaduan',
  tagline: 'Layanan pengaduan kampus dalam satu pintu.',
};
