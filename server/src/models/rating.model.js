'use strict';

function toRatingResponse(row) {
  if (!row) return null;
  return {
    id: row.id,
    ticketId: row.ticket_id,
    reporterId: row.reporter_id,
    score: row.score,
    comment: row.comment,
    createdAt: row.created_at,
  };
}

module.exports = { toRatingResponse };
