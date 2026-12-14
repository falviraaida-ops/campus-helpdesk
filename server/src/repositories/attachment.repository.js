'use strict';

const db = require('../db');

const insertStmt = db.prepare(`
  INSERT INTO ticket_attachments (
    ticket_id, comment_id, uploader_id, uploader_name, original_name,
    stored_name, mime_type, size_bytes, created_at
  )
  VALUES (
    @ticketId, @commentId, @uploaderId, @uploaderName, @originalName,
    @storedName, @mimeType, @sizeBytes, @createdAt
  )
`);

function insert(attachment) {
  const info = insertStmt.run({
    ticketId: attachment.ticketId,
    commentId: attachment.commentId ?? null,
    uploaderId: attachment.uploaderId ?? null,
    uploaderName: attachment.uploaderName,
    originalName: attachment.originalName,
    storedName: attachment.storedName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    createdAt: attachment.createdAt,
  });
  return Number(info.lastInsertRowid);
}

function listByTicket(ticketId) {
  return db.prepare(`
    SELECT * FROM ticket_attachments
    WHERE ticket_id = ?
    ORDER BY created_at ASC, id ASC
  `).all(ticketId);
}

function findById(id) {
  return db.prepare('SELECT * FROM ticket_attachments WHERE id = ?').get(id);
}

function findWithTicket(id) {
  return db.prepare(`
    SELECT a.*, t.created_by, t.assigned_to, t.verification_status
    FROM ticket_attachments a
    JOIN tickets t ON t.id = a.ticket_id
    WHERE a.id = ?
  `).get(id);
}

module.exports = { insert, listByTicket, findById, findWithTicket };
