import { downloadFile, request } from './http';
import type {
  Attachment,
  AuditLog,
  CreateTicketPayload,
  Ticket,
  TicketComment,
  TicketPriority,
  TicketRating,
  VerificationStatus,
} from '../types/ticket';

interface DataEnvelope<T> {
  data: T;
}

export interface TicketFilters {
  status?: string;
  priority?: string;
  verificationStatus?: string;
  category?: string;
  q?: string;
  sort?: string;
}

function toQuery(filters: TicketFilters = {}): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const query = params.toString();
  return query ? `?${query}` : '';
}

export async function listTickets(filters: TicketFilters = {}): Promise<Ticket[]> {
  const response = await request<DataEnvelope<Ticket[]>>(`/tickets${toQuery(filters)}`);
  return response.data;
}

export async function getTicket(ticketId: number): Promise<Ticket> {
  const response = await request<DataEnvelope<Ticket>>(`/tickets/${ticketId}`);
  return response.data;
}

export async function createTicket(payload: CreateTicketPayload): Promise<Ticket> {
  const form = new FormData();
  form.append('title', payload.title);
  form.append('categoryCode', payload.categoryCode);
  form.append('location', payload.location);
  form.append('description', payload.description);
  form.append('priority', payload.priority);
  if (payload.facilityName) form.append('facilityName', payload.facilityName);
  if (payload.attachment) form.append('attachment', payload.attachment);

  const response = await request<DataEnvelope<Ticket>>('/tickets', {
    method: 'POST',
    body: form,
  });
  return response.data;
}

export async function getVerificationQueue(): Promise<Ticket[]> {
  const response = await request<DataEnvelope<Ticket[]>>('/tickets/verification-queue');
  return response.data;
}

export async function verifyTicket(
  ticketId: number,
  version: number,
  verificationStatus: VerificationStatus,
  rejectionReason?: string,
): Promise<Ticket> {
  const response = await request<DataEnvelope<Ticket>>(`/tickets/${ticketId}/verify`, {
    method: 'PATCH',
    body: { version, verificationStatus, rejectionReason },
  });
  return response.data;
}

export async function assignTicket(
  ticketId: number,
  version: number,
  assignedTo: number,
): Promise<Ticket> {
  const response = await request<DataEnvelope<Ticket>>(`/tickets/${ticketId}/assign`, {
    method: 'PATCH',
    body: { version, assignedTo },
  });
  return response.data;
}

export async function updatePriority(
  ticketId: number,
  version: number,
  priority: TicketPriority,
): Promise<Ticket> {
  const response = await request<DataEnvelope<Ticket>>(`/tickets/${ticketId}/priority`, {
    method: 'PATCH',
    body: { version, priority },
  });
  return response.data;
}

export async function claimTicket(ticketId: number, version: number): Promise<Ticket> {
  const response = await request<DataEnvelope<Ticket>>(`/tickets/${ticketId}/claim`, {
    method: 'POST',
    body: { version },
  });
  return response.data;
}

export async function resolveTicket(ticketId: number, version: number): Promise<Ticket> {
  const response = await request<DataEnvelope<Ticket>>(`/tickets/${ticketId}/resolve`, {
    method: 'POST',
    body: { version },
  });
  return response.data;
}

export async function getAuditLogs(ticketId: number): Promise<AuditLog[]> {
  const response = await request<DataEnvelope<AuditLog[]>>(`/tickets/${ticketId}/audit-logs`);
  return response.data;
}

export async function listComments(ticketId: number): Promise<TicketComment[]> {
  const response = await request<DataEnvelope<TicketComment[]>>(`/tickets/${ticketId}/comments`);
  return response.data;
}

export async function addComment(
  ticketId: number,
  body: string,
  isInternal = false,
): Promise<TicketComment> {
  const response = await request<DataEnvelope<TicketComment>>(`/tickets/${ticketId}/comments`, {
    method: 'POST',
    body: { body, isInternal },
  });
  return response.data;
}

export async function listAttachments(ticketId: number): Promise<Attachment[]> {
  const response = await request<DataEnvelope<Attachment[]>>(`/tickets/${ticketId}/attachments`);
  return response.data;
}

export async function uploadAttachments(ticketId: number, files: File[]): Promise<Attachment[]> {
  const form = new FormData();
  files.forEach((file) => form.append('files', file));
  const response = await request<DataEnvelope<Attachment[]>>(`/tickets/${ticketId}/attachments`, {
    method: 'POST',
    body: form,
  });
  return response.data;
}

export async function downloadAttachment(attachment: Attachment): Promise<void> {
  const { blob, filename } = await downloadFile(`/attachments/${attachment.id}/download`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function getRating(ticketId: number): Promise<TicketRating | null> {
  const response = await request<DataEnvelope<TicketRating | null>>(`/tickets/${ticketId}/ratings`);
  return response.data;
}

export async function addRating(
  ticketId: number,
  score: number,
  comment?: string,
): Promise<TicketRating> {
  const response = await request<DataEnvelope<TicketRating>>(`/tickets/${ticketId}/ratings`, {
    method: 'POST',
    body: { score, comment },
  });
  return response.data;
}
