'use strict';

const db = require('../db');

const insertStmt = db.prepare(`
  INSERT OR IGNORE INTO notifications (
    user_id, ticket_id, type, title, message, is_read, dedupe_key, created_at
  )
  VALUES (
    @userId, @ticketId, @type, @title, @message, 0, @dedupeKey, @createdAt
  )
`);

function insert(notification) {
  const info = insertStmt.run({
    userId: notification.userId,
    ticketId: notification.ticketId ?? null,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    dedupeKey: notification.dedupeKey ?? null,
    createdAt: notification.createdAt || new Date().toISOString(),
  });
  return info.changes;
}

function listForUser(userId, { unreadOnly = false, limit = 30 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const unreadClause = unreadOnly ? 'AND is_read = 0' : '';
  return db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = @userId ${unreadClause}
    ORDER BY created_at DESC, id DESC
    LIMIT @limit
  `).all({ userId, limit: safeLimit });
}

function countUnread(userId) {
  return db.prepare('SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(userId).total;
}

function markRead(id, userId) {
  const info = db
    .prepare('UPDATE notifications SET is_read = 1 WHERE id = @id AND user_id = @userId')
    .run({ id, userId });
  return info.changes;
}

function markAllRead(userId) {
  return db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0')
    .run(userId).changes;
}

module.exports = { insert, listForUser, countUnread, markRead, markAllRead };
