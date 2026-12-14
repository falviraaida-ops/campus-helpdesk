'use strict';

const path = require('node:path');
const ticketRepository = require('../repositories/ticket.repository');
const attachmentRepository = require('../repositories/attachment.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const notificationService = require('./notification.service');
const { toAttachmentResponse } = require('../models/attachment.model');
const { assertCanReadTicket } = require('./ticket-access.service');
const { resolveStoredPath } = require('../middlewares/upload.middleware');
const { AUDIT_ACTION } = require('../config/constants');
const { NotFoundError, ValidationError } = require('../utils/errors');

function getTicketOrThrow(ticketId) {
  const ticket = ticketRepository.findById(ticketId);
  if (!ticket) {
    throw new NotFoundError(`Tiket dengan id ${ticketId} tidak ditemukan.`);
  }
  return ticket;
}

function safeOriginalName(name) {
  return path.basename(String(name || 'lampiran')).slice(0, 255);
}

function insertFiles(ticketId, files, actor, context = {}, { notify = true } = {}) {
  if (!Array.isArray(files) || files.length === 0) return [];
  const createdAt = new Date().toISOString();
  const insertedIds = [];

  for (const file of files) {
    const id = attachmentRepository.insert({
      ticketId,
      uploaderId: actor.id,
      uploaderName: actor.name,
      originalName: safeOriginalName(file.originalname),
      storedName: file.filename,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      createdAt,
    });
    insertedIds.push(id);
  }

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.ATTACHMENT,
    details: {
      count: files.length,
      files: files.map((file) => safeOriginalName(file.originalname)),
    },
    requestId: context.requestId,
    createdAt,
  });

  if (notify) {
    const ticket = ticketRepository.findById(ticketId);
    if (ticket) notificationService.attachmentAdded(ticket, actor);
  }

  return insertedIds
    .map((id) => attachmentRepository.findById(id))
    .map(toAttachmentResponse);
}

function listAttachments(ticketId, user) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanReadTicket(ticket, user);
  return attachmentRepository.listByTicket(ticketId).map(toAttachmentResponse);
}

function addAttachments(ticketId, files, actor, context = {}) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanReadTicket(ticket, actor);

  if (!Array.isArray(files) || files.length === 0) {
    throw new ValidationError('Lampiran wajib dipilih.', [
      { field: 'files', message: 'pilih minimal satu file' },
    ]);
  }

  return insertFiles(ticketId, files, actor, context);
}

function getDownloadInfo(attachmentId, user) {
  const attachment = attachmentRepository.findWithTicket(attachmentId);
  if (!attachment) {
    throw new NotFoundError('Lampiran tidak ditemukan.');
  }

  assertCanReadTicket(attachment, user);

  return {
    path: resolveStoredPath(attachment.stored_name),
    originalName: attachment.original_name,
    mimeType: attachment.mime_type,
  };
}

module.exports = {
  insertFiles,
  listAttachments,
  addAttachments,
  getDownloadInfo,
};
