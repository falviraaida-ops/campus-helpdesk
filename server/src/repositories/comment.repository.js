'use strict';

const db = require('../db');

const insertStmt = db.prepare(`
  INSERT INTO ticket_comments (ticket_id, author_id, author_name, body, is_internal, created_at)
  VALUES (@ticketId, @authorId, @authorName, @body, @isInternal, @createdAt)
`);

function insert(comment) {
  const info = insertStmt.run({
    ticketId: comment.ticketId,
    authorId: comment.authorId ?? null,
    authorName: comment.authorName,
    body: comment.body,
    isInternal: comment.isInternal ? 1 : 0,
    createdAt: comment.createdAt,
  });
  return Number(info.lastInsertRowid);
}

function listByTicket(ticketId, { includeInternal = true } = {}) {
  const internalClause = includeInternal ? '' : 'AND is_internal = 0';
  return db.prepare(`
    SELECT * FROM ticket_comments
    WHERE ticket_id = @ticketId ${internalClause}
    ORDER BY created_at ASC, id ASC
  `).all({ ticketId });
}

function findById(id) {
  return db.prepare('SELECT * FROM ticket_comments WHERE id = ?').get(id);
}

module.exports = { insert, listByTicket, findById };
