'use strict';

const db = require('../db');

const insertStmt = db.prepare(`
  INSERT INTO audit_logs (
    ticket_id, entity_type, entity_id, actor_name, actor_id, action,
    old_status, new_status, old_value, new_value, details, request_id, created_at
  )
  VALUES (
    @ticketId, @entityType, @entityId, @actorName, @actorId, @action,
    @oldStatus, @newStatus, @oldValue, @newValue, @details, @requestId, @createdAt
  )
`);

const findByTicketIdStmt = db.prepare(`
  SELECT * FROM audit_logs
  WHERE ticket_id = @ticketId
  ORDER BY created_at ASC, id ASC
`);

function insert(log) {
  const info = insertStmt.run({
    ticketId: log.ticketId ?? null,
    entityType: log.entityType || 'TICKET',
    entityId: log.entityId ?? log.ticketId ?? null,
    actorName: log.actorName,
    actorId: log.actorId ?? null,
    action: log.action,
    oldStatus: log.oldStatus ?? null,
    newStatus: log.newStatus ?? null,
    oldValue: log.oldValue ?? null,
    newValue: log.newValue ?? null,
    details: log.details ? JSON.stringify(log.details) : null,
    requestId: log.requestId ?? null,
    createdAt: log.createdAt || new Date().toISOString(),
  });

  return Number(info.lastInsertRowid);
}

function findByTicketId(ticketId) {
  return findByTicketIdStmt.all({ ticketId });
}

function findGlobal({ entityType, action, actorId, from, to, limit = 200 } = {}) {
  const clauses = [];
  const params = { limit: Math.min(Math.max(Number(limit) || 200, 1), 500) };

  if (entityType) {
    clauses.push('entity_type = @entityType');
    params.entityType = entityType;
  }
  if (action) {
    clauses.push('action = @action');
    params.action = action;
  }
  if (actorId) {
    clauses.push('actor_id = @actorId');
    params.actorId = Number(actorId);
  }
  if (from) {
    clauses.push('created_at >= @from');
    params.from = from;
  }
  if (to) {
    clauses.push('created_at <= @to');
    params.to = to;
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM audit_logs ${where} ORDER BY created_at DESC, id DESC LIMIT @limit`)
    .all(params);
}

module.exports = { insert, findByTicketId, findGlobal };
