'use strict';

const db = require('../db');

const findByCodeStmt = db.prepare('SELECT * FROM categories WHERE code = @code');

const insertStmt = db.prepare(`
  INSERT INTO categories (
    code, name, description, is_active, is_physical, requires_photo, created_at, updated_at
  )
  VALUES (
    @code, @name, @description, @isActive, @isPhysical, @requiresPhoto, @createdAt, @updatedAt
  )
`);

const updateStmt = db.prepare(`
  UPDATE categories
  SET name = @name,
      description = @description,
      is_active = @isActive,
      is_physical = @isPhysical,
      requires_photo = @requiresPhoto,
      updated_at = @updatedAt
  WHERE code = @code
`);

function normalizeCode(code) {
  return String(code ?? '').trim().toUpperCase().replace(/\s+/g, '_');
}

function findByCode(code) {
  return findByCodeStmt.get({ code: normalizeCode(code) });
}

function list({ activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE is_active = 1' : '';
  return db.prepare(`SELECT * FROM categories ${where} ORDER BY name ASC`).all();
}

function create(data) {
  insertStmt.run({
    code: normalizeCode(data.code),
    name: data.name,
    description: data.description || null,
    isActive: data.isActive ? 1 : 0,
    isPhysical: data.isPhysical ? 1 : 0,
    requiresPhoto: data.requiresPhoto ? 1 : 0,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  });
  return findByCode(data.code);
}

function update(data) {
  updateStmt.run({
    code: normalizeCode(data.code),
    name: data.name,
    description: data.description || null,
    isActive: data.isActive ? 1 : 0,
    isPhysical: data.isPhysical ? 1 : 0,
    requiresPhoto: data.requiresPhoto ? 1 : 0,
    updatedAt: data.updatedAt,
  });
  return findByCode(data.code);
}

module.exports = {
  normalizeCode,
  findByCode,
  list,
  create,
  update,
};
