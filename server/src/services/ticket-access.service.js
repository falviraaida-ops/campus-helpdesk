'use strict';

const { ROLES } = require('../config/constants');
const { ForbiddenError } = require('../utils/errors');

function isStaff(user) {
  return user.role === ROLES.ADMIN || user.role === ROLES.TECHNICIAN;
}

function assertCanReadTicket(ticket, user) {
  if (isStaff(user)) return;
  if (user.role === ROLES.REPORTER && ticket.created_by === user.id) return;
  throw new ForbiddenError('Anda hanya dapat mengakses tiket milik Anda sendiri.');
}

function assertCanReadAudit(ticket, user) {
  if (user.role === ROLES.ADMIN) return;

  if (user.role === ROLES.TECHNICIAN) {
    if (ticket.assigned_to === user.id || ticket.created_by === user.id) return;
    throw new ForbiddenError('Anda hanya dapat melihat audit tiket yang Anda tangani.');
  }

  throw new ForbiddenError('Reporter tidak memiliki akses ke audit trail.');
}

function assertCanComment(ticket, user) {
  assertCanReadTicket(ticket, user);
}

function assertCanManageTicket(ticket, user) {
  if (user.role === ROLES.ADMIN) return;
  if (user.role === ROLES.TECHNICIAN) {
    if (ticket.status === 'Open' || ticket.assigned_to === user.id || ticket.created_by === user.id) {
      return;
    }
    throw new ForbiddenError('Tiket ini sedang ditangani teknisi lain.');
  }
  throw new ForbiddenError('Hanya teknisi atau admin yang dapat melakukan aksi ini.');
}

module.exports = {
  isStaff,
  assertCanReadTicket,
  assertCanReadAudit,
  assertCanComment,
  assertCanManageTicket,
};
