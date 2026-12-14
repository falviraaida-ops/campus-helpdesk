'use strict';

function toCategoryResponse(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    isActive: Boolean(row.is_active),
    isPhysical: Boolean(row.is_physical),
    requiresPhoto: Boolean(row.requires_photo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

module.exports = { toCategoryResponse };
