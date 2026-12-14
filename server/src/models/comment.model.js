'use strict';

function toCommentResponse(row) {
  if (!row) return null;
  return {
    id: row.id,
    ticketId: row.ticket_id,
    authorId: row.author_id,
    authorName: row.author_name,
    body: row.body,
    isInternal: Boolean(row.is_internal),
    createdAt: row.created_at,
  };
}

module.exports = { toCommentResponse };
