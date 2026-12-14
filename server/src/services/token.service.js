'use strict';

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { UnauthorizedError } = require('../utils/errors');

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      name: user.name,
      email: user.email,
    },
    env.jwt.secret,
    {
      expiresIn: env.jwt.expiresIn,
      issuer: env.jwt.issuer,
    },
  );
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.jwt.secret, { issuer: env.jwt.issuer });
  } catch {
    // Jangan bedakan token kedaluwarsa vs tidak valid ke klien.
    throw new UnauthorizedError('Token autentikasi tidak valid atau sudah kedaluwarsa.');
  }
}

module.exports = { signAccessToken, verifyAccessToken };
