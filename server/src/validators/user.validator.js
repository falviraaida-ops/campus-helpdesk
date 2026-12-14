'use strict';

const { ROLES } = require('../config/constants');
const { ValidationError } = require('../utils/errors');
const { validatePasswordStrength } = require('./auth.validator');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\s-]{8,20}$/;

function trim(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateCreateUser(body = {}) {
  const errors = [];
  const name = trim(body.name);
  const email = trim(body.email).toLowerCase();
  const role = trim(body.role).toUpperCase();
  const programStudy = trim(body.programStudy ?? body.program_study);
  const phone = trim(body.phone);
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2) errors.push({ field: 'name', message: 'minimal 2 karakter' });
  if (!EMAIL_PATTERN.test(email)) errors.push({ field: 'email', message: 'format email tidak valid' });
  if (![ROLES.TECHNICIAN, ROLES.ADMIN].includes(role)) {
    errors.push({ field: 'role', message: 'harus TECHNICIAN atau ADMIN' });
  }
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.push({ field: 'phone', message: 'format nomor HP tidak valid' });
  }
  const passwordErrors = validatePasswordStrength(password);
  if (passwordErrors.length > 0) {
    errors.push({ field: 'password', message: passwordErrors.join(', ') });
  }

  if (errors.length > 0) {
    throw new ValidationError('Data pengguna tidak valid.', errors);
  }

  return { name, email, role, programStudy: programStudy || null, phone: phone || null, password };
}

function validateUpdateUser(body = {}) {
  const errors = [];
  const name = trim(body.name);
  const role = trim(body.role).toUpperCase();
  const programStudy = trim(body.programStudy ?? body.program_study);
  const phone = trim(body.phone);
  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);

  if (name.length < 2) errors.push({ field: 'name', message: 'minimal 2 karakter' });
  if (![ROLES.REPORTER, ROLES.TECHNICIAN, ROLES.ADMIN].includes(role)) {
    errors.push({ field: 'role', message: 'role tidak valid' });
  }
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.push({ field: 'phone', message: 'format nomor HP tidak valid' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Data pengguna tidak valid.', errors);
  }

  return { name, role, isActive, programStudy: programStudy || null, phone: phone || null };
}

module.exports = { validateCreateUser, validateUpdateUser };
