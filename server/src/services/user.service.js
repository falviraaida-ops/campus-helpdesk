'use strict';

const userRepository = require('../repositories/user.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const { hashPassword } = require('./password.service');
const { toUserResponse } = require('../models/user.model');
const { AUDIT_ACTION, ROLES } = require('../config/constants');
const { NotFoundError, ValidationError } = require('../utils/errors');

function listUsers(filters = {}) {
  const role = filters.role ? String(filters.role).toUpperCase() : undefined;
  const active = filters.active === undefined
    ? undefined
    : filters.active === 'true' || filters.active === true;
  return userRepository
    .list({ role, active, q: filters.q })
    .map(toUserResponse);
}

function listTechnicians(user) {
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.TECHNICIAN) {
    throw new NotFoundError('Daftar teknisi tidak tersedia untuk role ini.');
  }
  return userRepository
    .findActiveByRoles([ROLES.TECHNICIAN])
    .map(toUserResponse);
}

function getUser(id) {
  const user = userRepository.findById(id);
  if (!user) throw new NotFoundError('Pengguna tidak ditemukan.');
  return toUserResponse(user);
}

async function createUser(payload, actor, context = {}) {
  if (userRepository.findByEmail(payload.email)) {
    throw new ValidationError('Email sudah terdaftar.', [
      { field: 'email', message: 'gunakan email lain' },
    ]);
  }

  const passwordHash = await hashPassword(payload.password);
  const createdAt = new Date().toISOString();
  const user = userRepository.create({
    name: payload.name,
    email: payload.email,
    passwordHash,
    role: payload.role,
    programStudy: payload.programStudy,
    phone: payload.phone,
    isActive: 1,
    createdAt,
    updatedAt: createdAt,
  });

  auditLogRepository.insert({
    entityType: 'USER',
    entityId: user.id,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.USER_CREATE,
    newValue: user.role,
    details: { email: user.email, source: 'ADMIN_CREATE' },
    requestId: context.requestId,
    createdAt,
  });

  return toUserResponse(user);
}

function updateUser(id, payload, actor, context = {}) {
  const existing = userRepository.findById(id);
  if (!existing) throw new NotFoundError('Pengguna tidak ditemukan.');

  if (id === actor.id && (!payload.isActive || payload.role !== ROLES.ADMIN)) {
    throw new ValidationError('Anda tidak dapat menonaktifkan atau menurunkan role akun sendiri.');
  }

  const updatedAt = new Date().toISOString();
  const updated = userRepository.updateAdmin({
    id,
    name: payload.name,
    role: payload.role,
    isActive: payload.isActive,
    programStudy: payload.programStudy,
    phone: payload.phone,
    updatedAt,
  });

  auditLogRepository.insert({
    entityType: 'USER',
    entityId: id,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.USER_UPDATE,
    oldValue: `${existing.role}:${existing.is_active ? 'ACTIVE' : 'INACTIVE'}`,
    newValue: `${updated.role}:${updated.is_active ? 'ACTIVE' : 'INACTIVE'}`,
    details: { source: 'ADMIN_UPDATE' },
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  return toUserResponse(updated);
}

module.exports = {
  listUsers,
  listTechnicians,
  getUser,
  createUser,
  updateUser,
};
