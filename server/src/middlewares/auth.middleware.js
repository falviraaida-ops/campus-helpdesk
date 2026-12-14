'use strict';

const userRepository = require('../repositories/user.repository');
const { verifyAccessToken } = require('../services/token.service');
const { toAuthUser } = require('../models/user.model');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;

  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function authenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('Token autentikasi tidak ditemukan.');
    }

    const payload = verifyAccessToken(token);
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new UnauthorizedError('Token autentikasi tidak valid.');
    }

    // Ambil ulang user dari DB: role/perubahan akun di server tetap otoritatif.
    const userRow = userRepository.findById(userId);
    if (!userRow) {
      throw new UnauthorizedError('Pengguna pada token tidak ditemukan.');
    }
    if (!userRow.is_active) {
      throw new UnauthorizedError('Akun Anda dinonaktifkan.');
    }

    req.user = toAuthUser(userRow);
    next();
  } catch (error) {
    next(error);
  }
}

function requireRole(...allowedRoles) {
  return function roleGuard(req, res, next) {
    if (!req.user) {
      next(new UnauthorizedError('Autentikasi diperlukan.'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Role Anda tidak diizinkan melakukan aksi ini.'));
      return;
    }
    next();
  };
}

module.exports = { authenticate, requireRole, extractBearerToken };
