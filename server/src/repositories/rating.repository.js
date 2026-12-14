'use strict';

const db = require('../db');

function findByTicketId(ticketId) {
  return db.prepare('SELECT * FROM ticket_ratings WHERE ticket_id = ?').get(ticketId);
}

function findById(id) {
  return db.prepare('SELECT * FROM ticket_ratings WHERE id = ?').get(id);
}

function insert(rating) {
  const info = db.prepare(`
    INSERT INTO ticket_ratings (ticket_id, reporter_id, score, comment, created_at)
    VALUES (@ticketId, @reporterId, @score, @comment, @createdAt)
  `).run({
    ticketId: rating.ticketId,
    reporterId: rating.reporterId,
    score: rating.score,
    comment: rating.comment || null,
    createdAt: rating.createdAt,
  });
  return Number(info.lastInsertRowid);
}

module.exports = { findByTicketId, findById, insert };
