'use strict';

const categoryRepository = require('../repositories/category.repository');
const auditLogRepository = require('../repositories/audit-log.repository');
const { toCategoryResponse } = require('../models/category.model');
const { AUDIT_ACTION } = require('../config/constants');
const { NotFoundError, ValidationError } = require('../utils/errors');

function listCategories() {
  return categoryRepository.list({ activeOnly: false }).map(toCategoryResponse);
}

function listActiveCategories() {
  return categoryRepository.list({ activeOnly: true }).map(toCategoryResponse);
}

function getCategory(code) {
  const category = categoryRepository.findByCode(code);
  if (!category) {
    throw new NotFoundError(`Kategori '${code}' tidak ditemukan.`);
  }
  return toCategoryResponse(category);
}

function createCategory(payload, actor, context = {}) {
  if (categoryRepository.findByCode(payload.code)) {
    throw new ValidationError('Kode kategori sudah digunakan.', [
      { field: 'code', message: 'kode kategori harus unik' },
    ]);
  }

  const timestamp = new Date().toISOString();
  const category = categoryRepository.create({ ...payload, createdAt: timestamp, updatedAt: timestamp });

  auditLogRepository.insert({
    entityType: 'CATEGORY',
    entityId: category.id,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.CATEGORY_CREATE,
    newValue: category.code,
    details: { name: category.name, requiresPhoto: Boolean(category.requires_photo) },
    requestId: context.requestId,
    createdAt: timestamp,
  });

  return toCategoryResponse(category);
}

function updateCategory(code, payload, actor, context = {}) {
  const existing = categoryRepository.findByCode(code);
  if (!existing) {
    throw new NotFoundError(`Kategori '${code}' tidak ditemukan.`);
  }

  const timestamp = new Date().toISOString();
  const updated = categoryRepository.update({
    ...payload,
    code: existing.code,
    updatedAt: timestamp,
  });

  auditLogRepository.insert({
    entityType: 'CATEGORY',
    entityId: existing.id,
    actorId: actor.id,
    actorName: actor.name,
    action: AUDIT_ACTION.CATEGORY_UPDATE,
    oldValue: existing.name,
    newValue: updated.name,
    details: {
      isActive: Boolean(existing.is_active),
      requiresPhoto: Boolean(existing.requires_photo),
    },
    requestId: context.requestId,
    createdAt: timestamp,
  });

  return toCategoryResponse(updated);
}

module.exports = {
  listCategories,
  listActiveCategories,
  getCategory,
  createCategory,
  updateCategory,
};
