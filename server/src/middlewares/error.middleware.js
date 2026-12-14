'use strict';

function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} tidak ditemukan.`,
    request_id: req.id,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err?.name === 'MulterError') {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Ukuran lampiran melebihi batas 5 MB.'
      : 'Lampiran tidak valid atau melebihi jumlah maksimum.';
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message,
      details: [{ field: 'attachment', message }],
      request_id: req.id,
    });
    return;
  }

  const statusCode = err.statusCode || err.status || 500;

  let code = err.code;
  if (!code) {
    if (statusCode === 400) code = 'VALIDATION_ERROR';
    else if (statusCode === 401) code = 'UNAUTHORIZED';
    else if (statusCode === 403) code = 'FORBIDDEN';
    else if (statusCode === 404) code = 'NOT_FOUND';
    else if (statusCode === 409) code = 'VERSION_CONFLICT';
    else if (statusCode === 422) code = 'INVALID_STATE_TRANSITION';
    else code = 'INTERNAL_ERROR';
  }

  const payload = {
    error: code,
    message: statusCode >= 500 ? 'Terjadi kesalahan internal pada server.' : err.message,
    request_id: req.id,
  };

  if (err.details !== undefined) {
    payload.details = err.details;
  }

  if (statusCode >= 500) {
    console.error(`[${req.id}] ${err.name || 'Error'}: ${err.message}`);
    console.error(err.stack);
  }

  res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
