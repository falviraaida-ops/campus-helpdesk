'use strict';

const db = require('../db');

const TICKET_FIELDS = `
  t.*,
  COALESCE(reporter.name, t.reporter_name) AS reporter_account_name,
  reporter.nim AS reporter_nim,
  reporter.email AS reporter_email,
  reporter.program_study AS reporter_program_study,
  reporter.phone AS reporter_phone,
  category.name AS category_name,
  verifier.name AS verifier_name,
  (SELECT COUNT(*) FROM ticket_comments c WHERE c.ticket_id = t.id) AS comment_count,
  (SELECT COUNT(*) FROM ticket_attachments a WHERE a.ticket_id = t.id) AS attachment_count,
  rating.score AS rating_score,
  rating.comment AS rating_comment
`;

const TICKET_JOINS = `
  LEFT JOIN users reporter ON reporter.id = t.created_by
  LEFT JOIN categories category ON category.code = COALESCE(t.category_code, t.category)
  LEFT JOIN users verifier ON verifier.id = t.verified_by
  LEFT JOIN ticket_ratings rating ON rating.ticket_id = t.id
`;

const insertStmt = db.prepare(`
  INSERT INTO tickets (
    code, title, category, category_code, location, description, urgency, priority,
    status, verification_status, rejection_reason, verified_by, verified_at, facility_name,
    version, reporter_name, assignee_name, created_by, assigned_to, sla_deadline,
    created_at, updated_at, resolved_at
  ) VALUES (
    @code, @title, @category, @categoryCode, @location, @description, @urgency, @priority,
    @status, @verificationStatus, @rejectionReason, @verifiedBy, @verifiedAt, @facilityName,
    @version, @reporterName, @assigneeName, @createdBy, @assignedTo, @slaDeadline,
    @createdAt, @updatedAt, @resolvedAt
  )
`);

const updateCodeStmt = db.prepare('UPDATE tickets SET code = @code WHERE id = @id');
const findByIdStmt = db.prepare(`SELECT ${TICKET_FIELDS} FROM tickets t ${TICKET_JOINS} WHERE t.id = @id`);

const updateStatusStmt = db.prepare(`
  UPDATE tickets
  SET status = @status,
      assignee_name = @assigneeName,
      assigned_to = @assignedTo,
      resolved_at = @resolvedAt,
      updated_at = @updatedAt,
      version = version + 1
  WHERE id = @id AND version = @version
`);

const verifyStmt = db.prepare(`
  UPDATE tickets
  SET verification_status = @verificationStatus,
      rejection_reason = @rejectionReason,
      verified_by = @verifiedBy,
      verified_at = @verifiedAt,
      updated_at = @updatedAt,
      version = version + 1
  WHERE id = @id AND version = @version AND verification_status = 'PENDING'
`);

const assignStmt = db.prepare(`
  UPDATE tickets
  SET assignee_name = @assigneeName,
      assigned_to = @assignedTo,
      status = @status,
      updated_at = @updatedAt,
      version = version + 1
  WHERE id = @id AND version = @version AND verification_status = 'ACCEPTED'
`);

const priorityStmt = db.prepare(`
  UPDATE tickets
  SET priority = @priority,
      urgency = @urgency,
      sla_deadline = @slaDeadline,
      updated_at = @updatedAt,
      version = version + 1
  WHERE id = @id AND version = @version
`);

function insert(ticket) {
  const info = insertStmt.run({
    code: ticket.code,
    title: ticket.title,
    category: ticket.category,
    categoryCode: ticket.categoryCode ?? ticket.category,
    location: ticket.location,
    description: ticket.description,
    urgency: ticket.urgency,
    priority: ticket.priority,
    status: ticket.status,
    verificationStatus: ticket.verificationStatus ?? 'ACCEPTED',
    rejectionReason: ticket.rejectionReason ?? null,
    verifiedBy: ticket.verifiedBy ?? null,
    verifiedAt: ticket.verifiedAt ?? null,
    facilityName: ticket.facilityName ?? null,
    version: ticket.version,
    reporterName: ticket.reporterName,
    assigneeName: ticket.assigneeName ?? null,
    createdBy: ticket.createdBy ?? null,
    assignedTo: ticket.assignedTo ?? null,
    slaDeadline: ticket.slaDeadline,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    resolvedAt: ticket.resolvedAt ?? null,
  });

  return Number(info.lastInsertRowid);
}

function updateCode(id, code) {
  updateCodeStmt.run({ id, code });
}

function findById(id) {
  return findByIdStmt.get({ id });
}

function findAll(filters = {}) {
  const clauses = [];
  const params = {};

  if (filters.status) {
    clauses.push('t.status = @status');
    params.status = filters.status;
  }
  if (filters.priority) {
    clauses.push('t.priority = @priority');
    params.priority = filters.priority;
  }
  if (filters.urgency) {
    clauses.push('t.urgency = @urgency');
    params.urgency = filters.urgency;
  }
  if (filters.category) {
    clauses.push('COALESCE(t.category_code, t.category) = @category');
    params.category = filters.category;
  }
  if (filters.verificationStatus) {
    clauses.push('t.verification_status = @verificationStatus');
    params.verificationStatus = filters.verificationStatus;
  }
  if (filters.createdBy) {
    clauses.push('t.created_by = @createdBy');
    params.createdBy = filters.createdBy;
  }
  if (filters.assignedTo) {
    clauses.push('t.assigned_to = @assignedTo');
    params.assignedTo = filters.assignedTo;
  }
  if (filters.assignee) {
    clauses.push('LOWER(COALESCE(t.assignee_name, \'\')) LIKE @assignee');
    params.assignee = `%${String(filters.assignee).trim().toLowerCase()}%`;
  }
  if (filters.from) {
    clauses.push('t.created_at >= @from');
    params.from = filters.from;
  }
  if (filters.to) {
    clauses.push('t.created_at <= @to');
    params.to = filters.to;
  }
  if (filters.q) {
    clauses.push(`(
      LOWER(t.code) LIKE @q OR LOWER(t.title) LIKE @q OR LOWER(t.location) LIKE @q
      OR LOWER(t.description) LIKE @q OR LOWER(t.reporter_name) LIKE @q
      OR LOWER(COALESCE(t.assignee_name, '')) LIKE @q
    )`);
    params.q = `%${String(filters.q).trim().toLowerCase()}%`;
  }

  const orderBy = {
    recent: 't.updated_at DESC, t.id DESC',
    oldest: 't.created_at ASC, t.id ASC',
    sla: 't.sla_deadline ASC, t.id ASC',
    priority: `CASE t.priority WHEN 'URGENT' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END,
               t.sla_deadline ASC`,
  }[filters.sort] || 't.created_at DESC, t.id DESC';

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const stmt = db.prepare(`
    SELECT ${TICKET_FIELDS}
    FROM tickets t
    ${TICKET_JOINS}
    ${where}
    ORDER BY ${orderBy}
  `);

  return stmt.all(params);
}

function findQueue() {
  return db.prepare(`
    SELECT ${TICKET_FIELDS}
    FROM tickets t
    ${TICKET_JOINS}
    WHERE t.status = 'Open' AND t.verification_status = 'ACCEPTED'
    ORDER BY CASE t.priority
               WHEN 'URGENT' THEN 1
               WHEN 'HIGH' THEN 2
               WHEN 'MEDIUM' THEN 3
               ELSE 4
             END,
             t.sla_deadline ASC
  `).all();
}

function findVerificationQueue() {
  return db.prepare(`
    SELECT ${TICKET_FIELDS}
    FROM tickets t
    ${TICKET_JOINS}
    WHERE t.verification_status = 'PENDING'
    ORDER BY t.created_at ASC, t.id ASC
  `).all();
}

function updateStatusAtomic({ id, version, status, assigneeName, assignedTo, resolvedAt, updatedAt }) {
  const info = updateStatusStmt.run({
    id,
    version,
    status,
    assigneeName: assigneeName ?? null,
    assignedTo: assignedTo ?? null,
    resolvedAt: resolvedAt ?? null,
    updatedAt,
  });

  return info.changes;
}

function verifyAtomic({
  id,
  version,
  verificationStatus,
  rejectionReason,
  verifiedBy,
  verifiedAt,
  updatedAt,
}) {
  const info = verifyStmt.run({
    id,
    version,
    verificationStatus,
    rejectionReason: rejectionReason ?? null,
    verifiedBy,
    verifiedAt,
    updatedAt,
  });
  return info.changes;
}

function assignAtomic({ id, version, assigneeName, assignedTo, status, updatedAt }) {
  const info = assignStmt.run({
    id,
    version,
    assigneeName,
    assignedTo,
    status,
    updatedAt,
  });
  return info.changes;
}

function priorityAtomic({ id, version, priority, urgency, slaDeadline, updatedAt }) {
  const info = priorityStmt.run({
    id,
    version,
    priority,
    urgency,
    slaDeadline,
    updatedAt,
  });
  return info.changes;
}

module.exports = {
  insert,
  updateCode,
  findById,
  findAll,
  findQueue,
  findVerificationQueue,
  updateStatusAtomic,
  verifyAtomic,
  assignAtomic,
  priorityAtomic,
};
