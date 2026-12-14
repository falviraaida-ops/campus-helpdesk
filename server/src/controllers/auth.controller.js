'use strict';

const authService = require('../services/auth.service');
const {
  validateLogin,
  validateRegister,
  validateProfileUpdate,
  validatePasswordChange,
} = require('../validators/auth.validator');

async function register(req, res) {
  const payload = validateRegister(req.body || {});
  const result = await authService.register(payload, { requestId: req.id });
  res.status(201).json({ data: result });
}

async function login(req, res) {
  const payload = validateLogin(req.body || {});
  const result = await authService.login(payload);
  res.json({ data: result });
}

function me(req, res) {
  const user = authService.getCurrentUser(req.user.id);
  res.json({ data: user });
}

function updateProfile(req, res) {
  const payload = validateProfileUpdate(req.body || {});
  const user = authService.updateProfile(req.user.id, payload, { requestId: req.id });
  res.json({ data: user });
}

async function changePassword(req, res) {
  const payload = validatePasswordChange(req.body || {});
  const result = await authService.changePassword(req.user.id, payload, { requestId: req.id });
  res.json({ data: result });
}

function logout(req, res) {
  // JWT bersifat stateless: server tidak menyimpan sesi. Klien wajib membuang token.
  res.json({
    data: {
      message: 'Logout berhasil. Hapus token di sisi klien.',
    },
  });
}

module.exports = { register, login, me, updateProfile, changePassword, logout };
