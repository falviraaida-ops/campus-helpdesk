'use strict';

const { ValidationError } = require('../utils/errors');

function validateRating(body = {}) {
  const errors = [];
  const score = Number(body.score);
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

  if (!Number.isInteger(score) || score < 1 || score > 5) {
    errors.push({ field: 'score', message: 'harus bilangan bulat 1 sampai 5' });
  }
  if (comment.length > 1000) {
    errors.push({ field: 'comment', message: 'maksimal 1000 karakter' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Penilaian tidak valid.', errors);
  }

  return { score, comment: comment || null };
}

module.exports = { validateRating };
