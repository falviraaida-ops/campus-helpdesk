'use strict';

const ticketRepository = require('../repositories/ticket.repository');
const commentRepository = require('../repositories/comment.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const notificationService = require('./notification.service');
const { toCommentResponse } = require('../models/comment.model');
const { assertCanComment, isStaff } = require('./ticket-access.service');
const { AUDIT_ACTION } = require('../config/constants');
const { NotFoundError, ForbiddenError } = require('../utils/errors');

function getTicketOrThrow(ticketId) {
  const ticket = ticketRepository.findById(ticketId);
  if (!ticket) {
    throw new NotFoundError(`Tiket dengan id ${ticketId} tidak ditemukan.`);
  }
  return ticket;
}

function listComments(ticketId, user) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanComment(ticket, user);
  return commentRepository
    .listByTicket(ticketId, { includeInternal: isStaff(user) })
    .map(toCommentResponse);
}

function addComment(ticketId, payload, actor, context = {}) {
  const ticket = getTicketOrThrow(ticketId);
  assertCanComment(ticket, actor);

  if (payload.isInternal && !isStaff(actor)) {
    throw new ForbiddenError('Hanya teknisi atau admin yang dapat menulis catatan internal.');
  }

  const createdAt = new Date().toISOString();
  const commentId = commentRepository.insert({
    ticketId,
    authorId: actor.id,
    authorName: actor.name,
    body: payload.body,
    isInternal: payload.isInternal,
    createdAt,
  });

  auditLogRepository.insert({
    ticketId,
    entityType: 'TICKET',
    entityId: ticketId,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.COMMENT,
    details: { commentId, isInternal: payload.isInternal },
    requestId: context.requestId,
    createdAt,
  });

  notificationService.commentAdded(
    ticket,
    { is_internal: payload.isInternal ? 1 : 0 },
    actor,
  );

  return toCommentResponse(commentRepository.findById(commentId));
}

module.exports = { listComments, addComment };
