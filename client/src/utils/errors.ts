import { ApiError } from '../api/http';
import type { Notice } from '../types/notice';

interface ConflictDetails {
  expectedVersion?: number;
  currentVersion?: number;
}

interface TransitionDetails {
  from?: string;
  to?: string;
}

function validationDetails(details: unknown): string | undefined {
  if (!Array.isArray(details)) return undefined;
  const messages = details
    .map((item) => {
      if (item && typeof item === 'object' && 'message' in item && 'field' in item) {
        return `${String((item as { field: unknown }).field)}: ${String((item as { message: unknown }).message)}`;
      }
      return null;
    })
    .filter((message): message is string => Boolean(message));
  return messages.length > 0 ? messages.join(' · ') : undefined;
}

export function noticeFromError(error: unknown): Notice {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      const details = (error.details ?? {}) as ConflictDetails;
      const versionInfo = details.expectedVersion !== undefined || details.currentVersion !== undefined
        ? `Versi yang Anda kirim: ${details.expectedVersion ?? '-'} · Versi terbaru di server: ${details.currentVersion ?? '-'}.`
        : undefined;
      return {
        kind: 'conflict',
        title: 'Tiket telah diubah pengguna lain',
        message: error.message,
        detail: versionInfo,
        canRefresh: true,
      };
    }

    if (error.status === 422) {
      const details = (error.details ?? {}) as TransitionDetails;
      const transition = details.from && details.to
        ? `Status saat ini '${details.from}', permintaan '${details.to}'. Status tampilan tidak diubah.`
        : 'Status tampilan tidak diubah karena permintaan ditolak server.';
      return {
        kind: 'warning',
        title: 'Transisi status tidak diizinkan',
        message: error.message,
        detail: transition,
      };
    }

    if (error.status === 400) {
      return {
        kind: 'error',
        title: 'Validasi gagal',
        message: error.message,
        detail: validationDetails(error.details),
      };
    }

    return {
      kind: 'error',
      title: 'Permintaan gagal',
      message: error.message,
      detail: error.requestId ? `request_id: ${error.requestId}` : undefined,
    };
  }

  return {
    kind: 'error',
    title: 'Terjadi kesalahan',
    message: error instanceof Error ? error.message : 'Kesalahan tidak diketahui.',
  };
}
