'use strict';

const userService = require('../services/user.service');
const { validateCreateUser, validateUpdateUser } = require('../validators/user.validator');
const { ValidationError } = require('../utils/errors');

function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('ID pengguna tidak valid.', [
      { field: 'id', message: 'harus bilangan bulat positif' },
    ]);
  }
  return id;
}

function list(req, res) {
  const users = userService.listUsers(req.query || {});
  res.json({ data: users, meta: { count: users.length } });
}

function technicians(req, res) {
  const users = userService.listTechnicians(req.user);
  res.json({ data: users, meta: { count: users.length } });
}

function get(req, res) {
  res.json({ data: userService.getUser(parseId(req.params.id)) });
}

async function create(req, res) {
  const payload = validateCreateUser(req.body || {});
  const user = await userService.createUser(payload, req.user, { requestId: req.id });
  res.status(201).json({ data: user });
}

function update(req, res) {
  const payload = validateUpdateUser(req.body || {});
  const user = userService.updateUser(parseId(req.params.id), payload, req.user, {
    requestId: req.id,
  });
  res.json({ data: user });
}

module.exports = { list, technicians, get, create, update };
