'use strict';

const { ValidationError } = require('../utils/errors');
const { normalizeCode } = require('../repositories/category.repository');

function trim(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateCategory(body = {}, { requireCode = true } = {}) {
  const errors = [];
  const code = normalizeCode(body.code);
  const name = trim(body.name);
  const description = trim(body.description);
  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);
  const isPhysical = Boolean(body.isPhysical);
  const requiresPhoto = body.requiresPhoto === undefined ? isPhysical : Boolean(body.requiresPhoto);

  if (requireCode && !/^[A-Z0-9_]{2,40}$/.test(code)) {
    errors.push({ field: 'code', message: 'harus 2-40 karakter huruf, angka, atau garis bawah' });
  }
  if (!name) {
    errors.push({ field: 'name', message: 'wajib diisi' });
  }
  if (name.length > 100) {
    errors.push({ field: 'name', message: 'maksimal 100 karakter' });
  }
  if (description.length > 300) {
    errors.push({ field: 'description', message: 'maksimal 300 karakter' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Data kategori tidak valid.', errors);
  }

  return { code, name, description: description || null, isActive, isPhysical, requiresPhoto };
}

module.exports = { validateCategory };
