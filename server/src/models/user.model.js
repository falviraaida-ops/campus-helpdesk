'use strict';

function toUserResponse(row) {
  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    nim: row.nim ?? null,
    programStudy: row.program_study ?? null,
    phone: row.phone ?? null,
    isActive: Boolean(row.is_active),
    emailVerified: Boolean(row.email_verified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAuthUser(row) {
  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    nim: row.nim ?? null,
    programStudy: row.program_study ?? null,
    phone: row.phone ?? null,
    isActive: Boolean(row.is_active),
    emailVerified: Boolean(row.email_verified),
  };
}

module.exports = { toUserResponse, toAuthUser };
