'use strict';

const ticketRepository = require('../repositories/ticket.repository');
const ratingRepository = require('../repositories/rating.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const notificationService = require('./notification.service');
const { toRatingResponse } = require('../models/rating.model');
const { assertCanReadTicket } = require('./ticket-access.service');
const { AUDIT_ACTION, TICKET_STATUS, ROLES } = require('../config/constants');
const {
  NotFoundError,
  ForbiddenError,
  ValidationError,
} = require('../utils/errors');

function getTicketOrThrow(ticketId) {
  const ticket = ticketRepository.findById(ticketId);
  if (!ticket) {
    throw new NotFoundError(`Tiket dengan id ${ticketId} tidak ditemukan.`);
  }
  return ticket;
}

function getRating(ticketId, user) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanReadTicket(ticket, user);
  return toRatingResponse(ratingRepository.findByTicketId(ticketId));
}

function addRating(ticketId, payload, actor, context = {}) {
  const ticket = getTicketOrThrow(ticketId);

  if (actor.role !== ROLES.REPORTER || ticket.created_by !== actor.id) {
    throw new ForbiddenError('Hanya pelapor pemilik tiket yang dapat memberi penilaian.');
  }
  if (ticket.status !== TICKET_STATUS.RESOLVED) {
    throw new ValidationError('Penilaian hanya dapat diberikan setelah tiket diselesaikan.');
  }
  if (ratingRepository.findByTicketId(ticketId)) {
    throw new ValidationError('Tiket ini sudah dinilai.');
  }

  const createdAt = new Date().toISOString();
  const ratingId = ratingRepository.insert({
    ticketId,
    reporterId: actor.id,
    score: payload.score,
    comment: payload.comment,
    createdAt,
  });

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.RATING,
    newValue: String(payload.score),
    details: { score: payload.score, comment: payload.comment },
    requestId: context.requestId,
    createdAt,
  });

  notificationService.ratingAdded(ticket, payload.score, actor);

  return toRatingResponse(ratingRepository.findById(ratingId));
}

module.exports = { getRating, addRating };
