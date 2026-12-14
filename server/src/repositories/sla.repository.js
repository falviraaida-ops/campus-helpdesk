'use strict';

const db = require('../db');

const findByPriorityStmt = db.prepare('SELECT * FROM sla_policies WHERE priority = @priority');

const upsertStmt = db.prepare(`
  INSERT INTO sla_policies (priority, hours, updated_at)
  VALUES (@priority, @hours, @updatedAt)
  ON CONFLICT(priority) DO UPDATE SET
    hours = excluded.hours,
    updated_at = excluded.updated_at
`);

function findByPriority(priority) {
  return findByPriorityStmt.get({ priority: String(priority ?? '').toUpperCase() });
}

function list() {
  return db.prepare(`
    SELECT * FROM sla_policies
    ORDER BY CASE priority
      WHEN 'URGENT' THEN 1
      WHEN 'HIGH' THEN 2
      WHEN 'MEDIUM' THEN 3
      ELSE 4
    END
  `).all();
}

function upsert({ priority, hours, updatedAt }) {
  upsertStmt.run({ priority, hours, updatedAt });
  return findByPriority(priority);
}

module.exports = { findByPriority, list, upsert };
