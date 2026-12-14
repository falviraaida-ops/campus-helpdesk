'use strict';

const path = require('node:path');

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const DEV_JWT_SECRET = 'campus-helpdesk-dev-secret-change-me';

function resolveJwtSecret() {
  const secret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  if (secret) return secret;

  if (isProduction) {
    throw new Error('JWT_SECRET wajib diatur melalui environment pada mode produksi.');
  }

  return DEV_JWT_SECRET;
}

const env = Object.freeze({
  nodeEnv: NODE_ENV,
  isProduction,
  port: Number(process.env.PORT) || 3000,
  jwt: Object.freeze({
    secret: resolveJwtSecret(),
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    issuer: 'campus-helpdesk',
  }),
});

module.exports = env;
