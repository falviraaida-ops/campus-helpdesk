'use strict';

const userRepository = require('../repositories/user.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const { verifyPassword, hashPassword } = require('./password.service');
const { signAccessToken } = require('./token.service');
const { toAuthUser, toUserResponse } = require('../models/user.model');
const { AUDIT_ACTION, ROLES } = require('../config/constants');
const { UnauthorizedError, ValidationError } = require('../utils/errors');

const LOGIN_FAILED_MESSAGE = 'Email/NIM atau password salah.';

// Hash dummy untuk menyamakan waktu respons saat akun tidak ditemukan
// sehingga tidak membocorkan keberadaan akun lewat timing attack.
const DUMMY_PASSWORD_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8.uYwC1wC8g8b2sJ0b7x5Yq6b2V7Qe';

function buildSession(user) {
  return {
    token: signAccessToken(user),
    user: toUserResponse(user),
  };
}

async function register(payload, context = {}) {
  const errors = [];

  if (userRepository.findByEmail(payload.email)) {
    errors.push({ field: 'email', message: 'email sudah terdaftar' });
  }
  if (userRepository.findByNim(payload.nim)) {
    errors.push({ field: 'nim', message: 'NIM sudah terdaftar' });
  }
  if (errors.length > 0) {
    throw new ValidationError('NIM atau email sudah digunakan.', errors);
  }

  const passwordHash = await hashPassword(payload.password);
  const createdAt = new Date().toISOString();

  let user;
  try {
    user = userRepository.create({
      name: payload.name,
      email: payload.email,
      passwordHash,
      role: ROLES.REPORTER,
      nim: payload.nim,
      programStudy: payload.programStudy,
      phone: payload.phone,
      isActive: 1,
      emailVerified: 0,
      createdAt,
      updatedAt: createdAt,
    });
  } catch (error) {
    if (String(error.code).includes('SQLITE_CONSTRAINT')) {
      throw new ValidationError('NIM atau email sudah digunakan.', [
        { field: 'email', message: 'gunakan NIM/email lain yang belum terdaftar' },
      ]);
    }
    throw error;
  }

  auditLogRepository.insert({
    entityType: 'USER',
    entityId: user.id,
    actorId: user.id,
    actorName: user.name,
    action: AUDIT_ACTION.USER_CREATE,
    newValue: 'REPORTER',
    details: { source: 'SELF_REGISTRATION' },
    requestId: context.requestId,
    createdAt,
  });

  return buildSession(user);
}

async function login({ identifier, password }) {
  const user = userRepository.findByIdentifier(identifier);

  if (!user) {
    await verifyPassword(String(password ?? ''), DUMMY_PASSWORD_HASH);
    throw new UnauthorizedError(LOGIN_FAILED_MESSAGE);
  }

  const isPasswordValid = await verifyPassword(String(password ?? ''), user.password_hash);
  if (!isPasswordValid) {
    throw new UnauthorizedError(LOGIN_FAILED_MESSAGE);
  }

  if (!user.is_active) {
    throw new UnauthorizedError('Akun Anda dinonaktifkan. Hubungi admin kampus.');
  }

  return buildSession(user);
}

function getCurrentUser(userId) {
  const user = userRepository.findById(userId);
  if (!user) {
    throw new UnauthorizedError('Pengguna pada token tidak ditemukan.');
  }
  return toAuthUser(user);
}

function updateProfile(userId, payload, context = {}) {
  const existing = userRepository.findById(userId);
  if (!existing) {
    throw new UnauthorizedError('Pengguna pada token tidak ditemukan.');
  }

  const updatedAt = new Date().toISOString();
  const updated = userRepository.updateProfile({
    id: userId,
    ...payload,
    updatedAt,
  });

  auditLogRepository.insert({
    entityType: 'USER',
    entityId: userId,
    actorId: userId,
    actorName: updated.name,
    action: AUDIT_ACTION.USER_UPDATE,
    oldValue: existing.name,
    newValue: updated.name,
    details: { source: 'PROFILE_UPDATE' },
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  return toAuthUser(updated);
}

async function changePassword(userId, { currentPassword, newPassword }, context = {}) {
  const existing = userRepository.findById(userId);
  if (!existing) {
    throw new UnauthorizedError('Pengguna pada token tidak ditemukan.');
  }

  const isValid = await verifyPassword(currentPassword, existing.password_hash);
  if (!isValid) {
    throw new ValidationError('Password saat ini tidak sesuai.', [
      { field: 'currentPassword', message: 'password saat ini salah' },
    ]);
  }

  const passwordHash = await hashPassword(newPassword);
  const updatedAt = new Date().toISOString();
  userRepository.updatePassword({ id: userId, passwordHash, updatedAt });

  auditLogRepository.insert({
    entityType: 'USER',
    entityId: userId,
    actorId: userId,
    actorName: existing.name,
    action: AUDIT_ACTION.USER_UPDATE,
    details: { source: 'PASSWORD_CHANGE' },
    requestId: context.requestId,
    createdAt: updatedAt,
  });

  return { message: 'Password berhasil diperbarui.' };
}

module.exports = {
  register,
  login,
  getCurrentUser,
  updateProfile,
  changePassword,
};
