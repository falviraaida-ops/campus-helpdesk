'use strict';

const db = require('../db');

const findByEmailStmt = db.prepare('SELECT * FROM users WHERE email = @email');
const findByNimStmt = db.prepare('SELECT * FROM users WHERE nim = @nim');
const findByIdStmt = db.prepare('SELECT * FROM users WHERE id = @id');

const insertStmt = db.prepare(`
  INSERT INTO users (
    name, email, password_hash, role, is_active, nim, program_study, phone,
    email_verified, created_at, updated_at
  )
  VALUES (
    @name, @email, @passwordHash, @role, @isActive, @nim, @programStudy, @phone,
    @emailVerified, @createdAt, @updatedAt
  )
`);

const upsertStmt = db.prepare(`
  INSERT INTO users (
    name, email, password_hash, role, is_active, nim, program_study, phone,
    email_verified, created_at, updated_at
  )
  VALUES (
    @name, @email, @passwordHash, @role, @isActive, @nim, @programStudy, @phone,
    @emailVerified, @createdAt, @updatedAt
  )
  ON CONFLICT(email) DO UPDATE SET
    name = excluded.name,
    password_hash = excluded.password_hash,
    role = excluded.role,
    is_active = excluded.is_active,
    nim = COALESCE(excluded.nim, users.nim),
    program_study = COALESCE(excluded.program_study, users.program_study),
    phone = COALESCE(excluded.phone, users.phone),
    updated_at = excluded.updated_at
`);

const updateProfileStmt = db.prepare(`
  UPDATE users
  SET name = @name,
      program_study = @programStudy,
      phone = @phone,
      updated_at = @updatedAt
  WHERE id = @id
`);

const updateAdminStmt = db.prepare(`
  UPDATE users
  SET name = @name,
      role = @role,
      is_active = @isActive,
      program_study = @programStudy,
      phone = @phone,
      updated_at = @updatedAt
  WHERE id = @id
`);

const updatePasswordStmt = db.prepare(`
  UPDATE users SET password_hash = @passwordHash, updated_at = @updatedAt WHERE id = @id
`);

function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

function normalizeNim(nim) {
  return String(nim ?? '').trim().toUpperCase();
}

function findByEmail(email) {
  return findByEmailStmt.get({ email: normalizeEmail(email) });
}

function findByNim(nim) {
  return findByNimStmt.get({ nim: normalizeNim(nim) });
}

function findByIdentifier(identifier) {
  const value = String(identifier ?? '').trim();
  if (!value) return null;
  if (value.includes('@')) return findByEmail(value);
  return findByNim(value) || findByEmail(value);
}

function findById(id) {
  return findByIdStmt.get({ id });
}

function create({
  name,
  email,
  passwordHash,
  role,
  nim = null,
  programStudy = null,
  phone = null,
  isActive = 1,
  emailVerified = 0,
  createdAt,
  updatedAt,
}) {
  const timestamp = createdAt || new Date().toISOString();
  const info = insertStmt.run({
    name,
    email: normalizeEmail(email),
    passwordHash,
    role,
    isActive: isActive ? 1 : 0,
    nim: nim ? normalizeNim(nim) : null,
    programStudy: programStudy || null,
    phone: phone || null,
    emailVerified: emailVerified ? 1 : 0,
    createdAt: timestamp,
    updatedAt: updatedAt || timestamp,
  });

  return findById(Number(info.lastInsertRowid));
}

function upsert({
  name,
  email,
  passwordHash,
  role,
  nim = null,
  programStudy = null,
  phone = null,
  isActive = 1,
  emailVerified = 0,
  createdAt,
  updatedAt,
}) {
  const timestamp = createdAt || new Date().toISOString();
  upsertStmt.run({
    name,
    email: normalizeEmail(email),
    passwordHash,
    role,
    isActive: isActive ? 1 : 0,
    nim: nim ? normalizeNim(nim) : null,
    programStudy: programStudy || null,
    phone: phone || null,
    emailVerified: emailVerified ? 1 : 0,
    createdAt: timestamp,
    updatedAt: updatedAt || timestamp,
  });

  return findByEmail(email);
}

function updateProfile({ id, name, programStudy, phone, updatedAt }) {
  updateProfileStmt.run({
    id,
    name,
    programStudy: programStudy || null,
    phone: phone || null,
    updatedAt: updatedAt || new Date().toISOString(),
  });
  return findById(id);
}

function updateAdmin({ id, name, role, isActive, programStudy, phone, updatedAt }) {
  updateAdminStmt.run({
    id,
    name,
    role,
    isActive: isActive ? 1 : 0,
    programStudy: programStudy || null,
    phone: phone || null,
    updatedAt: updatedAt || new Date().toISOString(),
  });
  return findById(id);
}

function updatePassword({ id, passwordHash, updatedAt }) {
  updatePasswordStmt.run({
    id,
    passwordHash,
    updatedAt: updatedAt || new Date().toISOString(),
  });
  return findById(id);
}

function list({ role, active, q } = {}) {
  const clauses = [];
  const params = {};
  if (role) {
    clauses.push('role = @role');
    params.role = role;
  }
  if (active !== undefined) {
    clauses.push('is_active = @active');
    params.active = active ? 1 : 0;
  }
  if (q) {
    clauses.push('(LOWER(name) LIKE @q OR LOWER(email) LIKE @q OR LOWER(COALESCE(nim, \'\')) LIKE @q)');
    params.q = `%${String(q).trim().toLowerCase()}%`;
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.prepare(`SELECT * FROM users ${where} ORDER BY name ASC`).all(params);
}

function findActiveByRoles(roles) {
  if (!Array.isArray(roles) || roles.length === 0) return [];
  const placeholders = roles.map(() => '?').join(', ');
  return db
    .prepare(`SELECT * FROM users WHERE is_active = 1 AND role IN (${placeholders}) ORDER BY id ASC`)
    .all(...roles);
}

function countAll() {
  return db.prepare('SELECT COUNT(*) AS total FROM users').get().total;
}

module.exports = {
  normalizeEmail,
  normalizeNim,
  findByEmail,
  findByNim,
  findByIdentifier,
  findById,
  create,
  upsert,
  updateProfile,
  updateAdmin,
  updatePassword,
  list,
  findActiveByRoles,
  countAll,
};
