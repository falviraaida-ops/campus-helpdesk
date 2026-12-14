export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type VerificationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export type SlaStatus = 'On Track' | 'At Risk' | 'Breached' | 'Met';

export interface Category {
  id: number;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  isPhysical: boolean;
  requiresPhoto: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Ticket {
  id: number;
  code: string;
  title: string;
  category: string;
  categoryCode: string;
  categoryName: string;
  location: string;
  facilityName: string | null;
  description: string;
  urgency: string;
  priority: TicketPriority;
  status: TicketStatus;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedBy: number | null;
  verifierName: string | null;
  verifiedAt: string | null;
  version: number;
  reporterName: string;
  reporterNim: string | null;
  reporterEmail: string | null;
  reporterProgramStudy: string | null;
  reporterPhone: string | null;
  assigneeName: string | null;
  createdBy: number | null;
  assignedTo: number | null;
  slaDeadline: string;
  slaStatus: SlaStatus;
  commentCount: number;
  attachmentCount: number;
  ratingScore: number | null;
  ratingComment: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface AuditLog {
  id: number;
  ticketId: number | null;
  entityType: string;
  entityId: number | null;
  actorId: number | null;
  actorName: string;
  action: string;
  oldStatus: string | null;
  newStatus: string | null;
  oldValue: string | null;
  newValue: string | null;
  details: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: string;
}

export interface Attachment {
  id: number;
  ticketId: number;
  commentId: number | null;
  uploaderId: number | null;
  uploaderName: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string;
  createdAt: string;
}

export interface TicketComment {
  id: number;
  ticketId: number;
  authorId: number;
  authorName: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface TicketRating {
  id: number;
  ticketId: number;
  reporterId: number;
  score: number;
  comment: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  userId: number;
  ticketId: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SlaPolicy {
  priority: TicketPriority;
  hours: number;
  updated_at?: string;
}

export interface CreateTicketPayload {
  title: string;
  categoryCode: string;
  location: string;
  facilityName?: string;
  description: string;
  priority: TicketPriority;
  attachment?: File | null;
}
