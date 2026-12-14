'use strict';

const notificationRepository = require('../repositories/notification.repository');
const userRepository = require('../repositories/user.repository');
const { toNotificationResponse } = require('../models/notification.model');
const { NOTIFICATION_TYPE, ROLES } = require('../config/constants');

function notifyUsers({
  userIds,
  ticketId = null,
  type,
  title,
  message,
  dedupeKey = null,
  excludeUserId = null,
}) {
  const uniqueIds = [...new Set(userIds.filter((id) => Number.isInteger(id) && id > 0))]
    .filter((id) => id !== excludeUserId);
  const createdAt = new Date().toISOString();

  for (const userId of uniqueIds) {
    notificationRepository.insert({
      userId,
      ticketId,
      type,
      title,
      message,
      dedupeKey: dedupeKey ? `${dedupeKey}:${userId}` : null,
      createdAt,
    });
  }
}

function usersByRoles(roles) {
  return userRepository.findActiveByRoles(roles).map((user) => user.id);
}

function ticketCreated(ticket, actor) {
  notifyUsers({
    userIds: usersByRoles([ROLES.ADMIN]),
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.TICKET_CREATED,
    title: 'Pengaduan baru menunggu verifikasi',
    message: `${ticket.code} · ${ticket.title} dari ${ticket.reporterName}.`,
    excludeUserId: actor.id,
  });
}

function ticketVerified(ticket, actor) {
  const recipients = [ticket.created_by];
  if (ticket.verification_status === 'ACCEPTED') {
    recipients.push(...usersByRoles([ROLES.TECHNICIAN]));
  }
  notifyUsers({
    userIds: recipients,
    ticketId: ticket.id,
    type: ticket.verification_status === 'ACCEPTED'
      ? NOTIFICATION_TYPE.TICKET_VERIFIED
      : NOTIFICATION_TYPE.TICKET_REJECTED,
    title: ticket.verification_status === 'ACCEPTED'
      ? 'Pengaduan diterima'
      : 'Pengaduan ditolak',
    message: ticket.verification_status === 'ACCEPTED'
      ? `${ticket.code} telah diverifikasi dan diteruskan ke antrean teknisi.`
      : `${ticket.code} ditolak. Alasan: ${ticket.rejection_reason}`,
    excludeUserId: actor.id,
  });
}

function ticketAssigned(ticket, actor) {
  notifyUsers({
    userIds: [ticket.assigned_to, ticket.created_by],
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.TICKET_ASSIGNED,
    title: 'Tiket ditugaskan',
    message: `${ticket.code} ditugaskan kepada ${ticket.assignee_name}.`,
    excludeUserId: actor.id,
  });
}

function ticketClaimed(ticket, actor) {
  notifyUsers({
    userIds: [ticket.created_by],
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.TICKET_CLAIMED,
    title: 'Pengaduan sedang ditangani',
    message: `${ticket.code} ditangani oleh ${actor.name}.`,
    excludeUserId: actor.id,
  });
}

function ticketResolved(ticket, actor) {
  notifyUsers({
    userIds: [ticket.created_by],
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.TICKET_RESOLVED,
    title: 'Pengaduan diselesaikan',
    message: `${ticket.code} telah diselesaikan. Silakan beri penilaian.`,
    excludeUserId: actor.id,
  });
}

function commentAdded(ticket, comment, actor) {
  const recipients = [ticket.created_by, ticket.assigned_to].filter(Boolean);
  if (comment.is_internal) {
    recipients.push(...usersByRoles([ROLES.ADMIN]));
  }
  notifyUsers({
    userIds: recipients,
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.COMMENT_ADDED,
    title: 'Komentar baru',
    message: `${actor.name} menambahkan komentar pada ${ticket.code}.`,
    excludeUserId: actor.id,
  });
}

function attachmentAdded(ticket, actor) {
  notifyUsers({
    userIds: [ticket.created_by, ticket.assigned_to],
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.ATTACHMENT_ADDED,
    title: 'Lampiran baru',
    message: `${actor.name} menambahkan lampiran pada ${ticket.code}.`,
    excludeUserId: actor.id,
  });
}

function ratingAdded(ticket, score, actor) {
  notifyUsers({
    userIds: usersByRoles([ROLES.ADMIN]),
    ticketId: ticket.id,
    type: NOTIFICATION_TYPE.RATING_ADDED,
    title: 'Penilaian pelapor',
    message: `${ticket.code} dinilai ${score}/5 oleh ${actor.name}.`,
    excludeUserId: actor.id,
  });
}

function slaWarning(ticket, status) {
  const recipients = [ticket.created_by, ticket.assigned_to, ...usersByRoles([ROLES.ADMIN])];
  notifyUsers({
    userIds: recipients,
    ticketId: ticket.id,
    type: status === 'Breached' ? NOTIFICATION_TYPE.SLA_BREACHED : NOTIFICATION_TYPE.SLA_AT_RISK,
    title: status === 'Breached' ? 'SLA terlewati' : 'SLA mendekati batas',
    message: `${ticket.code} berstatus SLA ${status}.`,
    dedupeKey: `sla:${ticket.id}:${status}:${ticket.sla_deadline}`,
  });
}

function listNotifications(userId, options) {
  return notificationRepository.listForUser(userId, options).map(toNotificationResponse);
}

function unreadCount(userId) {
  return notificationRepository.countUnread(userId);
}

function markRead(id, userId) {
  return notificationRepository.markRead(id, userId) > 0;
}

function markAllRead(userId) {
  return notificationRepository.markAllRead(userId);
}

module.exports = {
  notifyUsers,
  ticketCreated,
  ticketVerified,
  ticketAssigned,
  ticketClaimed,
  ticketResolved,
  commentAdded,
  attachmentAdded,
  ratingAdded,
  slaWarning,
  listNotifications,
  unreadCount,
  markRead,
  markAllRead,
};
