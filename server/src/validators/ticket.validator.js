'use strict';

const {
  PRIORITIES,
  STATUSES,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS,
} = require('../config/constants');
const { ValidationError } = require('../utils/errors');

function trimOrEmpty(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateCreateTicket(body = {}) {
  const errors = [];

  const title = trimOrEmpty(body.title);
  const description = trimOrEmpty(body.description);
  const location = trimOrEmpty(body.location);
  const facilityName = trimOrEmpty(body.facilityName);
  const categoryCode = trimOrEmpty(body.categoryCode || body.category).toUpperCase();
  const priority = trimOrEmpty(body.priority || body.urgency || 'MEDIUM').toUpperCase();

  if (!title) {
    errors.push({ field: 'title', message: 'wajib diisi' });
  }
  if (title.length > 150) {
    errors.push({ field: 'title', message: 'maksimal 150 karakter' });
  }
  if (!description) {
    errors.push({ field: 'description', message: 'wajib diisi' });
  }
  if (description.length > 5000) {
    errors.push({ field: 'description', message: 'maksimal 5000 karakter' });
  }
  if (!location) {
    errors.push({ field: 'location', message: 'wajib diisi' });
  }
  if (location.length > 200) {
    errors.push({ field: 'location', message: 'maksimal 200 karakter' });
  }
  if (!categoryCode) {
    errors.push({ field: 'category', message: 'wajib dipilih' });
  }
  if (!PRIORITIES.includes(priority)) {
    errors.push({ field: 'priority', message: `harus salah satu dari: ${PRIORITIES.join(', ')}` });
  }
  if (facilityName.length > 150) {
    errors.push({ field: 'facilityName', message: 'maksimal 150 karakter' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Payload pembuatan tiket tidak valid.', errors);
  }

  return {
    title,
    description,
    location,
    facilityName: facilityName || null,
    categoryCode,
    priority,
  };
}

function validateUpdateStatus(body = {}) {
  const errors = [];
  const version = body.version;
  const status = body.status;

  if (!Number.isInteger(version) || version < 1) {
    errors.push({ field: 'version', message: 'wajib berupa bilangan bulat >= 1 (versi tiket yang dibaca)' });
  }
  if (!STATUSES.includes(status)) {
    errors.push({ field: 'status', message: `harus salah satu dari: ${STATUSES.join(', ')}` });
  }

  if (errors.length > 0) {
    throw new ValidationError('Payload pembaruan status tidak valid.', errors);
  }

  return { version, status };
}

function validateVerifyTicket(body = {}) {
  const errors = [];
  const version = body.version;
  const verificationStatus = body.verificationStatus || body.status;
  const rejectionReason = trimOrEmpty(body.rejectionReason);

  if (!Number.isInteger(version) || version < 1) {
    errors.push({ field: 'version', message: 'wajib berupa bilangan bulat >= 1' });
  }
  if (!VERIFICATION_STATUSES.includes(verificationStatus)) {
    errors.push({
      field: 'verificationStatus',
      message: `harus salah satu dari: ${VERIFICATION_STATUSES.join(', ')}`,
    });
  }
  if (verificationStatus === VERIFICATION_STATUS.REJECTED && !rejectionReason) {
    errors.push({ field: 'rejectionReason', message: 'wajib diisi saat menolak laporan' });
  }
  if (rejectionReason.length > 1000) {
    errors.push({ field: 'rejectionReason', message: 'maksimal 1000 karakter' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Payload verifikasi tidak valid.', errors);
  }

  return {
    version,
    verificationStatus,
    rejectionReason: verificationStatus === VERIFICATION_STATUS.REJECTED ? rejectionReason : null,
  };
}

function validateAssignTicket(body = {}) {
  const errors = [];
  const version = body.version;
  const assignedTo = body.assignedTo;

  if (!Number.isInteger(version) || version < 1) {
    errors.push({ field: 'version', message: 'wajib berupa bilangan bulat >= 1' });
  }
  if (!Number.isInteger(assignedTo) || assignedTo <= 0) {
    errors.push({ field: 'assignedTo', message: 'wajib berupa ID teknisi yang valid' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Payload penugasan tidak valid.', errors);
  }

  return { version, assignedTo };
}

function validatePriorityUpdate(body = {}) {
  const errors = [];
  const version = body.version;
  const priority = trimOrEmpty(body.priority).toUpperCase();

  if (!Number.isInteger(version) || version < 1) {
    errors.push({ field: 'version', message: 'wajib berupa bilangan bulat >= 1' });
  }
  if (!PRIORITIES.includes(priority)) {
    errors.push({ field: 'priority', message: `harus salah satu dari: ${PRIORITIES.join(', ')}` });
  }

  if (errors.length > 0) {
    throw new ValidationError('Payload prioritas tidak valid.', errors);
  }

  return { version, priority };
}

function validateListQuery(query = {}) {
  const errors = [];
  const filters = {};

  if (query.status !== undefined) {
    if (!STATUSES.includes(query.status)) {
      errors.push({ field: 'status', message: `harus salah satu dari: ${STATUSES.join(', ')}` });
    } else {
      filters.status = query.status;
    }
  }
  if (query.priority !== undefined || query.urgency !== undefined) {
    const priority = String(query.priority ?? query.urgency).toUpperCase();
    if (!PRIORITIES.includes(priority)) {
      errors.push({ field: 'priority', message: `harus salah satu dari: ${PRIORITIES.join(', ')}` });
    } else {
      filters.priority = priority;
    }
  }
  if (query.verificationStatus !== undefined || query.verification !== undefined) {
    const verificationStatus = query.verificationStatus ?? query.verification;
    if (!VERIFICATION_STATUSES.includes(verificationStatus)) {
      errors.push({
        field: 'verificationStatus',
        message: `harus salah satu dari: ${VERIFICATION_STATUSES.join(', ')}`,
      });
    } else {
      filters.verificationStatus = verificationStatus;
    }
  }
  if (query.category !== undefined) {
    const category = trimOrEmpty(query.category).toUpperCase();
    if (!category) {
      errors.push({ field: 'category', message: 'tidak boleh kosong' });
    } else {
      filters.category = category;
    }
  }
  if (query.assignee !== undefined) {
    filters.assignee = trimOrEmpty(query.assignee);
  }
  if (query.assignedTo !== undefined) {
    const assignedTo = Number(query.assignedTo);
    if (!Number.isInteger(assignedTo) || assignedTo <= 0) {
      errors.push({ field: 'assignedTo', message: 'harus berupa ID pengguna valid' });
    } else {
      filters.assignedTo = assignedTo;
    }
  }
  if (query.q !== undefined) {
    filters.q = trimOrEmpty(query.q);
  }
  if (query.from !== undefined) {
    const from = trimOrEmpty(query.from);
    if (from && Number.isNaN(new Date(from).getTime())) {
      errors.push({ field: 'from', message: 'format tanggal tidak valid' });
    } else if (from) {
      filters.from = new Date(from).toISOString();
    }
  }
  if (query.to !== undefined) {
    const to = trimOrEmpty(query.to);
    if (to && Number.isNaN(new Date(to).getTime())) {
      errors.push({ field: 'to', message: 'format tanggal tidak valid' });
    } else if (to) {
      filters.to = new Date(to).toISOString();
    }
  }
  if (query.sort !== undefined) {
    if (!['recent', 'oldest', 'sla', 'priority'].includes(query.sort)) {
      errors.push({ field: 'sort', message: 'harus recent, oldest, sla, atau priority' });
    } else {
      filters.sort = query.sort;
    }
  }

  if (errors.length > 0) {
    throw new ValidationError('Query filter tidak valid.', errors);
  }

  return filters;
}

module.exports = {
  validateCreateTicket,
  validateUpdateStatus,
  validateVerifyTicket,
  validateAssignTicket,
  validatePriorityUpdate,
  validateListQuery,
};
