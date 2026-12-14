'use strict';

const { ValidationError } = require('../utils/errors');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_PATTERN = /^[A-Z0-9]{5,20}$/;
const PHONE_PATTERN = /^[0-9+()\s-]{8,20}$/;

function trim(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validatePasswordStrength(password) {
  const errors = [];
  if (password.length < 8) {
    errors.push('minimal 8 karakter');
  }
  if (password.length > 72) {
    errors.push('maksimal 72 karakter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('harus memiliki huruf kecil');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('harus memiliki huruf besar');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('harus memiliki angka');
  }
  return errors;
}

function validateLogin(body = {}) {
  const errors = [];
  const identifier = trim(body.identifier ?? body.email ?? body.nim).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier) {
    errors.push({ field: 'identifier', message: 'email atau NIM wajib diisi' });
  }
  if (!password) {
    errors.push({ field: 'password', message: 'wajib diisi' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Payload login tidak valid.', errors);
  }

  return { identifier, password };
}

function validateRegister(body = {}) {
  const errors = [];
  const name = trim(body.name);
  const nim = trim(body.nim).toUpperCase();
  const email = trim(body.email).toLowerCase();
  const programStudy = trim(body.programStudy ?? body.program_study);
  const phone = trim(body.phone);
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string'
    ? body.confirmPassword
    : (typeof body.confirm_password === 'string' ? body.confirm_password : '');

  if (name.length < 2) {
    errors.push({ field: 'name', message: 'minimal 2 karakter' });
  }
  if (name.length > 100) {
    errors.push({ field: 'name', message: 'maksimal 100 karakter' });
  }
  if (!NIM_PATTERN.test(nim)) {
    errors.push({ field: 'nim', message: 'harus 5-20 karakter huruf/angka tanpa spasi' });
  }
  if (!EMAIL_PATTERN.test(email)) {
    errors.push({ field: 'email', message: 'format email tidak valid' });
  }
  if (!programStudy) {
    errors.push({ field: 'programStudy', message: 'wajib diisi' });
  }
  if (programStudy.length > 100) {
    errors.push({ field: 'programStudy', message: 'maksimal 100 karakter' });
  }
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.push({ field: 'phone', message: 'format nomor HP tidak valid' });
  }

  const passwordErrors = validatePasswordStrength(password);
  if (passwordErrors.length > 0) {
    errors.push({ field: 'password', message: passwordErrors.join(', ') });
  }
  if (!confirmPassword) {
    errors.push({ field: 'confirmPassword', message: 'wajib diisi' });
  } else if (password !== confirmPassword) {
    errors.push({ field: 'confirmPassword', message: 'konfirmasi password tidak sesuai' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Data registrasi tidak valid.', errors);
  }

  return { name, nim, email, programStudy, phone: phone || null, password };
}

function validateProfileUpdate(body = {}) {
  const errors = [];
  const name = trim(body.name);
  const programStudy = trim(body.programStudy ?? body.program_study);
  const phone = trim(body.phone);

  if (name.length < 2) {
    errors.push({ field: 'name', message: 'minimal 2 karakter' });
  }
  if (name.length > 100) {
    errors.push({ field: 'name', message: 'maksimal 100 karakter' });
  }
  if (!programStudy) {
    errors.push({ field: 'programStudy', message: 'wajib diisi' });
  }
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.push({ field: 'phone', message: 'format nomor HP tidak valid' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Data profil tidak valid.', errors);
  }

  return { name, programStudy, phone: phone || null };
}

function validatePasswordChange(body = {}) {
  const errors = [];
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!currentPassword) {
    errors.push({ field: 'currentPassword', message: 'wajib diisi' });
  }
  const strengthErrors = validatePasswordStrength(newPassword);
  if (strengthErrors.length > 0) {
    errors.push({ field: 'newPassword', message: strengthErrors.join(', ') });
  }
  if (newPassword !== confirmPassword) {
    errors.push({ field: 'confirmPassword', message: 'konfirmasi password tidak sesuai' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Data perubahan password tidak valid.', errors);
  }

  return { currentPassword, newPassword };
}

module.exports = {
  validateLogin,
  validateRegister,
  validateProfileUpdate,
  validatePasswordChange,
  validatePasswordStrength,
};
