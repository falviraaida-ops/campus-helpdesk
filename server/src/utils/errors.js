'use strict';

class AppError extends Error {
  constructor(code, statusCode, message, details) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace?.(this, new.target);
  }
}

class ValidationError extends AppError {
  constructor(message, details) {
    super('VALIDATION_ERROR', 400, message, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Autentikasi diperlukan untuk mengakses resource ini.') {
    super('UNAUTHORIZED', 401, message);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Anda tidak memiliki akses ke resource ini.') {
    super('FORBIDDEN', 403, message);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource tidak ditemukan.') {
    super('NOT_FOUND', 404, message);
  }
}

class ConflictError extends AppError {
  constructor({ currentVersion, expectedVersion }) {
    super(
      'VERSION_CONFLICT',
      409,
      'Tiket telah diubah oleh pengguna lain. Muat ulang data terbaru lalu coba lagi.',
      { expectedVersion, currentVersion },
    );
    this.currentVersion = currentVersion;
    this.expectedVersion = expectedVersion;
  }
}

class InvalidStateTransitionError extends AppError {
  constructor(from, to) {
    super(
      'INVALID_STATE_TRANSITION',
      422,
      `Transisi dari '${from}' ke '${to}' tidak diizinkan.`,
      { from, to },
    );
    this.from = from;
    this.to = to;
  }
}

module.exports = {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  InvalidStateTransitionError,
};
