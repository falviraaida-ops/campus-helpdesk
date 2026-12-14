'use strict';

const { computeSlaStatus } = require('../services/sla.service');

function parseJson(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function toTicketResponse(row, now = new Date()) {
  if (!row) return null;

  return {
    id: row.id,
    code: row.code,
    title: row.title,
    category: row.category_code || row.category,
    categoryCode: row.category_code || row.category,
    categoryName: row.category_name ?? row.category_code ?? row.category,
    location: row.location,
    facilityName: row.facility_name ?? null,
    description: row.description,
    urgency: row.urgency,
    priority: row.priority || row.urgency || 'MEDIUM',
    status: row.status,
    verificationStatus: row.verification_status || 'ACCEPTED',
    rejectionReason: row.rejection_reason ?? null,
    verifiedBy: row.verified_by ?? null,
    verifierName: row.verifier_name ?? null,
    verifiedAt: row.verified_at ?? null,
    version: row.version,
    reporterName: row.reporter_account_name ?? row.reporter_name,
    reporterNim: row.reporter_nim ?? null,
    reporterEmail: row.reporter_email ?? null,
    reporterProgramStudy: row.reporter_program_study ?? null,
    reporterPhone: row.reporter_phone ?? null,
    assigneeName: row.assignee_name,
    createdBy: row.created_by,
    assignedTo: row.assigned_to,
    slaDeadline: row.sla_deadline,
    slaStatus: computeSlaStatus(row, now),
    commentCount: Number(row.comment_count ?? 0),
    attachmentCount: Number(row.attachment_count ?? 0),
    ratingScore: row.rating_score === null || row.rating_score === undefined
      ? null
      : Number(row.rating_score),
    ratingComment: row.rating_comment ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resolvedAt: row.resolved_at,
  };
}

function toAuditLogResponse(row) {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    entityType: row.entity_type || 'TICKET',
    entityId: row.entity_id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    oldStatus: row.old_status,
    newStatus: row.new_status,
    oldValue: row.old_value,
    newValue: row.new_value,
    details: parseJson(row.details),
    requestId: row.request_id,
    createdAt: row.created_at,
  };
}

module.exports = { toTicketResponse, toAuditLogResponse };
