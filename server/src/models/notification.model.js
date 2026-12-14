'use strict';

function toNotificationResponse(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    ticketId: row.ticket_id,
    type: row.type,
    title: row.title,
    message: row.message,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

module.exports = { toNotificationResponse };
