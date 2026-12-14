'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const defaultDbPath = path.join(__dirname, '..', '..', 'data', 'campus-helpdesk.db');
const dbFile = process.env.DATABASE_FILE || defaultDbPath;

if (dbFile !== ':memory:') {
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
}

const db = new Database(dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schemaSql);

// Migrasi aditif idempoten untuk database lama yang dibuat sebelum SINGA.
// CREATE TABLE IF NOT EXISTS tidak menambah kolom pada tabel yang sudah ada,
// sehingga kolom baru ditambahkan di sini tanpa menghapus data.
function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((info) => info.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('users', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('users', 'nim', 'TEXT');
ensureColumn('users', 'program_study', 'TEXT');
ensureColumn('users', 'phone', 'TEXT');
ensureColumn('users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0');

ensureColumn('tickets', 'created_by', 'INTEGER REFERENCES users(id)');
ensureColumn('tickets', 'assigned_to', 'INTEGER REFERENCES users(id)');
ensureColumn('tickets', 'category_code', 'TEXT');
ensureColumn('tickets', 'priority', 'TEXT');
ensureColumn('tickets', 'verification_status', 'TEXT');
ensureColumn('tickets', 'rejection_reason', 'TEXT');
ensureColumn('tickets', 'verified_by', 'INTEGER REFERENCES users(id)');
ensureColumn('tickets', 'verified_at', 'TEXT');
ensureColumn('tickets', 'facility_name', 'TEXT');

ensureColumn('categories', 'is_physical', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('categories', 'requires_photo', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('audit_logs', 'actor_id', 'INTEGER REFERENCES users(id)');

// Database lama masih memakai CHECK pada action dan ticket_id NOT NULL.
// Keduanya menghalangi audit untuk entitas pengguna/kategori/SLA, sehingga
// tabel audit dibangun ulang sambil mempertahankan seluruh baris lama.
function auditLogsNeedMigration() {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'audit_logs'")
    .get();
  if (!row || !row.sql) return false;

  const hasEntityType = /\bentity_type\b/.test(row.sql);
  const ticketIsNotNull = /ticket_id\s+INTEGER\s+NOT\s+NULL/i.test(row.sql);
  const hasActionCheck = /action\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(\s*action\s+IN/i.test(row.sql);

  return !hasEntityType || ticketIsNotNull || hasActionCheck;
}

function createAuditTable() {
  db.exec(`
    CREATE TABLE audit_logs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id   INTEGER,
      entity_type TEXT    NOT NULL DEFAULT 'TICKET',
      entity_id   INTEGER,
      actor_name  TEXT    NOT NULL,
      actor_id    INTEGER REFERENCES users(id),
      action      TEXT    NOT NULL,
      old_status  TEXT,
      new_status  TEXT,
      old_value   TEXT,
      new_value   TEXT,
      details     TEXT,
      request_id  TEXT,
      created_at  TEXT    NOT NULL,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id)
    );
  `);
}

function recreateAuditIndexesAndTriggers() {
  db.exec('CREATE INDEX IF NOT EXISTS idx_audit_ticket ON audit_logs(ticket_id, created_at)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id, created_at)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id)');
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'audit_logs bersifat append-only (UPDATE ditolak)');
    END;
  `);
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'audit_logs bersifat append-only (DELETE ditolak)');
    END;
  `);
}

function migrateAuditLogs() {
  if (!auditLogsNeedMigration()) return;

  db.exec('DROP TRIGGER IF EXISTS trg_audit_logs_no_update');
  db.exec('DROP TRIGGER IF EXISTS trg_audit_logs_no_delete');
  db.pragma('foreign_keys = OFF');

  try {
    const migrate = db.transaction(() => {
      db.exec('ALTER TABLE audit_logs RENAME TO audit_logs_legacy');
      createAuditTable();

      const legacyColumns = new Set(
        db.prepare('PRAGMA table_info(audit_logs_legacy)').all().map((info) => info.name),
      );
      const actorId = legacyColumns.has('actor_id') ? 'actor_id' : 'NULL';

      db.exec(`
        INSERT INTO audit_logs (
          ticket_id, entity_type, entity_id, actor_name, actor_id, action,
          old_status, new_status, created_at
        )
        SELECT
          ticket_id, 'TICKET', ticket_id, actor_name, ${actorId}, action,
          old_status, new_status, created_at
        FROM audit_logs_legacy
        ORDER BY id ASC
      `);

      db.exec('DROP TABLE audit_logs_legacy');
    });

    migrate();
    recreateAuditIndexesAndTriggers();
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

migrateAuditLogs();

// Backfill data lama agar tiket tetap dapat diproses setelah penambahan kolom.
const backfillTimestamp = new Date().toISOString();
db.prepare(`
  UPDATE tickets
  SET category_code = COALESCE(category_code, category)
  WHERE category_code IS NULL
`).run();
db.prepare(`
  UPDATE tickets
  SET priority = COALESCE(priority, urgency, 'MEDIUM')
  WHERE priority IS NULL
`).run();
db.prepare(`
  UPDATE tickets
  SET verification_status = 'ACCEPTED'
  WHERE verification_status IS NULL
`).run();
db.prepare(`
  UPDATE tickets
  SET facility_name = location
  WHERE facility_name IS NULL AND category_code = 'BUILDING'
`).run();

// Pastikan kebijakan SLA selalu tersedia untuk database lama.
const insertSla = db.prepare(`
  INSERT OR IGNORE INTO sla_policies (priority, hours, updated_at)
  VALUES (@priority, @hours, @updatedAt)
`);
for (const [priority, hours] of [['LOW', 48], ['MEDIUM', 24], ['HIGH', 4], ['URGENT', 2]]) {
  insertSla.run({ priority, hours, updatedAt: backfillTimestamp });
}

// Index untuk kolom baru dibuat setelah migrasi agar database lama aman.
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_nim ON users(nim) WHERE nim IS NOT NULL');
db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_created_by ON tickets(created_by)');
db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to)');
db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_priority ON tickets(priority)');
db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_category_code ON tickets(category_code)');
db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_verification ON tickets(verification_status)');
recreateAuditIndexesAndTriggers();

module.exports = db;
