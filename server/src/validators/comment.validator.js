'use strict';

const { ValidationError } = require('../utils/errors');

function validateComment(body = {}) {
  const errors = [];
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  const isInternal = Boolean(body.isInternal);

  if (!text) {
    errors.push({ field: 'body', message: 'komentar wajib diisi' });
  }
  if (text.length > 3000) {
    errors.push({ field: 'body', message: 'maksimal 3000 karakter' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Komentar tidak valid.', errors);
  }

  return { body: text, isInternal };
}

module.exports = { validateComment };
