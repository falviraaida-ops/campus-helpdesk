'use strict';

const crypto = require('node:crypto');
const db = require('../db');
const ticketRepository = require('../repositories/ticket.repository');
const categoryRepository = require('../repositories/category.repository');
const userRepository = require('../repositories/user.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const attachmentService = require('./attachment.service');
const notificationService = require('./notification.service');
const { assertCanTransition } = require('./state-machine');
const { computeSlaDeadline } = require('./sla.service');
const { toTicketResponse, toAuditLogResponse } = require('../models/ticket.model');
const {
  assertCanReadTicket,
  assertCanReadAudit,
  assertCanManageTicket,
} = require('./ticket-access.service');
const {
  AUDIT_ACTION,
  TICKET_STATUS,
  ROLES,
  VERIFICATION_STATUS,
} = require('../config/constants');
const {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ValidationError,
} = require('../utils/errors');

function nowIso() {
  return new Date().toISOString();
}

function getTicketOrThrow(ticketId) {
  const ticket = ticketRepository.findById(ticketId);
  if (!ticket) {
    throw new NotFoundError(`Tiket dengan id ${ticketId} tidak ditemukan.`);
  }
  return ticket;
}

function getCategoryOrThrow(code) {
  const category = categoryRepository.findByCode(code);
  if (!category || !category.is_active) {
    throw new ValidationError('Kategori pengaduan tidak valid.', [
      { field: 'category', message: 'pilih kategori yang tersedia' },
    ]);
  }
  return category;
}

function priorityToUrgency(priority) {
  return priority === 'URGENT' ? 'HIGH' : priority;
}

function legacyCategoryCode(category) {
  return category.is_physical ? 'BUILDING' : 'IT';
}

function ensureUploadRules(payload, category, files, context) {
  if (context.enforceUploadRules === false) return;

  if (category.is_physical && !payload.facilityName) {
    throw new ValidationError('Nama fasilitas wajib diisi untuk kerusakan fisik.', [
      { field: 'facilityName', message: 'wajib diisi untuk kategori fasilitas fisik' },
    ]);
  }
  if (category.requires_photo && (!Array.isArray(files) || files.length === 0)) {
    throw new ValidationError('Foto bukti wajib dilampirkan untuk kategori ini.', [
      { field: 'attachment', message: 'unggah foto JPG/PNG bukti kerusakan' },
    ]);
  }
}

const createTicketTransaction = db.transaction((payload, actor, files, context) => {
  const category = getCategoryOrThrow(payload.categoryCode);
  ensureUploadRules(payload, category, files, context);

  const createdAt = nowIso();
  const priority = payload.priority;
  const slaDeadline = computeSlaDeadline(createdAt, priority);
  const verificationStatus = context.verificationStatus || VERIFICATION_STATUS.PENDING;
  const isPreVerified = verificationStatus === VERIFICATION_STATUS.ACCEPTED;

  const ticketId = ticketRepository.insert({
    code: `TMP-${crypto.randomUUID()}`,
    title: payload.title,
    category: legacyCategoryCode(category),
    categoryCode: category.code,
    location: payload.location,
    facilityName: payload.facilityName,
    description: payload.description,
    urgency: priorityToUrgency(priority),
    priority,
    status: TICKET_STATUS.OPEN,
    verificationStatus,
    rejectionReason: null,
    verifiedBy: isPreVerified ? actor.id : null,
    verifiedAt: isPreVerified ? createdAt : null,
    version: 1,
    reporterName: actor.name,
    assigneeName: null,
    createdBy: actor.id,
    assignedTo: null,
    slaDeadline,
    createdAt,
    updatedAt: createdAt,
    resolvedAt: null,
  });

  const code = `TKT-${String(ticketId).padStart(6, '0')}`;
  ticketRepository.updateCode(ticketId, code);

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.CREATE,
    oldStatus: null,
    newStatus: TICKET_STATUS.OPEN,
    newValue: verificationStatus,
    details: { category: category.code, priority },
    requestId: context.requestId,
    createdAt,
  });

  if (Array.isArray(files) && files.length > 0) {
    attachmentService.insertFiles(ticketId, files, actor, context, { notify: false });
  }

  const ticket = ticketRepository.findById(ticketId);

  if (!context.suppressNotifications) {
    if (verificationStatus === VERIFICATION_STATUS.PENDING) {
      notificationService.ticketCreated(ticket, actor);
    } else if (isPreVerified) {
      notificationService.ticketVerified(ticket, actor);
    }
  }

  return ticket;
});

const updateStatusTransaction = db.transaction((ticketId, payload, actor, context) => {
  const ticket = getTicketOrThrow(ticketId);

  if (ticket.verification_status !== VERIFICATION_STATUS.ACCEPTED) {
    throw new ValidationError('Tiket belum diverifikasi admin sehingga belum dapat ditangani.');
  }

  if (ticket.version !== payload.version) {
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: ticket.version,
    });
  }

  if (
    actor.role === ROLES.TECHNICIAN
    && ticket.assigned_to
    && ticket.assigned_to !== actor.id
  ) {
    throw new ForbiddenError('Tiket ini sedang ditangani teknisi lain.');
  }

  const action = assertCanTransition(ticket.status, payload.status);

  const updatedAt = nowIso();
  const isResolving = payload.status === TICKET_STATUS.RESOLVED;
  const isClaiming = action === AUDIT_ACTION.CLAIM;
  const assigneeName = isClaiming ? actor.name : ticket.assignee_name;
  const assignedTo = isClaiming ? actor.id : ticket.assigned_to;
  const resolvedAt = isResolving ? updatedAt : ticket.resolved_at;

  const changedRows = ticketRepository.updateStatusAtomic({
    id: ticketId,
    version: payload.version,
    status: payload.status,
    assigneeName,
    assignedTo,
    resolvedAt,
    updatedAt,
  });

  if (changedRows !== 1) {
    const current = ticketRepository.findById(ticketId);
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: current ? current.version : null,
    });
  }

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action,
    oldStatus: ticket.status,
    newStatus: payload.status,
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  const updated = ticketRepository.findById(ticketId);
  if (isClaiming) {
    notificationService.ticketClaimed(updated, actor);
  } else if (isResolving) {
    notificationService.ticketResolved(updated, actor);
  }

  return updated;
});

const verifyTicketTransaction = db.transaction((ticketId, payload, actor, context) => {
  const ticket = getTicketOrThrow(ticketId);

  if (ticket.verification_status !== VERIFICATION_STATUS.PENDING) {
    throw new ValidationError('Laporan ini sudah diverifikasi.');
  }
  if (ticket.version !== payload.version) {
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: ticket.version,
    });
  }

  const updatedAt = nowIso();
  const changedRows = ticketRepository.verifyAtomic({
    id: ticketId,
    version: payload.version,
    verificationStatus: payload.verificationStatus,
    rejectionReason: payload.rejectionReason,
    verifiedBy: actor.id,
    verifiedAt: updatedAt,
    updatedAt,
  });

  if (changedRows !== 1) {
    const current = ticketRepository.findById(ticketId);
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: current ? current.version : null,
    });
  }

  const action = payload.verificationStatus === VERIFICATION_STATUS.ACCEPTED
    ? AUDIT_ACTION.VERIFY_ACCEPT
    : AUDIT_ACTION.VERIFY_REJECT;

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action,
    oldStatus: ticket.verification_status,
    newStatus: payload.verificationStatus,
    oldValue: ticket.verification_status,
    newValue: payload.verificationStatus,
    details: payload.rejectionReason ? { rejectionReason: payload.rejectionReason } : null,
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  const updated = ticketRepository.findById(ticketId);
  notificationService.ticketVerified(updated, actor);
  return updated;
});

const assignTicketTransaction = db.transaction((ticketId, payload, actor, context) => {
  const ticket = getTicketOrThrow(ticketId);

  if (ticket.verification_status !== VERIFICATION_STATUS.ACCEPTED) {
    throw new ValidationError('Tiket harus diverifikasi terlebih dahulu sebelum ditugaskan.');
  }
  if (ticket.status === TICKET_STATUS.RESOLVED) {
    throw new ValidationError('Tiket yang sudah selesai tidak dapat ditugaskan ulang.');
  }
  if (ticket.version !== payload.version) {
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: ticket.version,
    });
  }

  const technician = userRepository.findById(payload.assignedTo);
  if (!technician || !technician.is_active || technician.role !== ROLES.TECHNICIAN) {
    throw new ValidationError('Teknisi yang dipilih tidak valid atau tidak aktif.');
  }

  const updatedAt = nowIso();
  const nextStatus = ticket.status === TICKET_STATUS.OPEN
    ? TICKET_STATUS.IN_PROGRESS
    : ticket.status;

  const changedRows = ticketRepository.assignAtomic({
    id: ticketId,
    version: payload.version,
    assigneeName: technician.name,
    assignedTo: technician.id,
    status: nextStatus,
    updatedAt,
  });

  if (changedRows !== 1) {
    const current = ticketRepository.findById(ticketId);
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: current ? current.version : null,
    });
  }

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.ASSIGN,
    oldStatus: ticket.status,
    newStatus: nextStatus,
    oldValue: ticket.assignee_name,
    newValue: technician.name,
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  const updated = ticketRepository.findById(ticketId);
  notificationService.ticketAssigned(updated, actor);
  return updated;
});

const priorityTransaction = db.transaction((ticketId, payload, actor, context) => {
  const ticket = getTicketOrThrow(ticketId);
  assertCanManageTicket(ticket, actor);

  if (ticket.status === TICKET_STATUS.RESOLVED) {
    throw new ValidationError('Prioritas tiket yang sudah selesai tidak dapat diubah.');
  }
  if (ticket.version !== payload.version) {
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: ticket.version,
    });
  }

  const updatedAt = nowIso();
  const slaDeadline = computeSlaDeadline(ticket.created_at, payload.priority);
  const changedRows = ticketRepository.priorityAtomic({
    id: ticketId,
    version: payload.version,
    priority: payload.priority,
    urgency: priorityToUrgency(payload.priority),
    slaDeadline,
    updatedAt,
  });

  if (changedRows !== 1) {
    const current = ticketRepository.findById(ticketId);
    throw new ConflictError({
      expectedVersion: payload.version,
      currentVersion: current ? current.version : null,
    });
  }

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.PRIORITY_CHANGE,
    oldValue: ticket.priority,
    newValue: payload.priority,
    details: { slaDeadline },
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  return ticketRepository.findById(ticketId);
});

function createTicket(payload, actor, files = [], context = {}) {
  return toTicketResponse(createTicketTransaction(payload, actor, files, context));
}

function listTickets(filters, user) {
  const scopedFilters = { ...filters };
  if (user.role === ROLES.REPORTER) {
    scopedFilters.createdBy = user.id;
  }
  return ticketRepository.findAll(scopedFilters).map((row) => toTicketResponse(row));
}

function getQueue(user) {
  if (user.role !== ROLES.TECHNICIAN && user.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Antrean tiket hanya dapat diakses oleh teknisi atau admin.');
  }
  return ticketRepository.findQueue().map((row) => toTicketResponse(row));
}

function getVerificationQueue(user) {
  if (user.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Antrean verifikasi hanya dapat diakses oleh admin.');
  }
  return ticketRepository.findVerificationQueue().map((row) => toTicketResponse(row));
}

function getTicketById(ticketId, user) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanReadTicket(ticket, user);
  return toTicketResponse(ticket);
}

function updateTicketStatus(ticketId, payload, actor, context = {}) {
  return toTicketResponse(updateStatusTransaction(ticketId, payload, actor, context));
}

function verifyTicket(ticketId, payload, actor, context = {}) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Hanya admin yang dapat memverifikasi laporan.');
  }
  return toTicketResponse(verifyTicketTransaction(ticketId, payload, actor, context));
}

function assignTicket(ticketId, payload, actor, context = {}) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Hanya admin yang dapat menugaskan teknisi.');
  }
  return toTicketResponse(assignTicketTransaction(ticketId, payload, actor, context));
}

function changePriority(ticketId, payload, actor, context = {}) {
  return toTicketResponse(priorityTransaction(ticketId, payload, actor, context));
}

function getAuditLogs(ticketId, user) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanReadAudit(ticket, user);
  return auditLogRepository.findByTicketId(ticketId).map((row) => toAuditLogResponse(row));
}

function getGlobalAuditLogs(user, filters = {}) {
  if (user.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Audit global hanya dapat diakses oleh admin.');
  }
  return auditLogRepository.findGlobal(filters).map((row) => toAuditLogResponse(row));
}

module.exports = {
  createTicket,
  listTickets,
  getQueue,
  getVerificationQueue,
  getTicketById,
  updateTicketStatus,
  verifyTicket,
  assignTicket,
  changePriority,
  getAuditLogs,
  getGlobalAuditLogs,
};
