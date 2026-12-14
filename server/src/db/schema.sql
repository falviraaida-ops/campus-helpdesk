PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL CHECK (role IN ('REPORTER', 'TECHNICIAN', 'ADMIN')),
    is_active     INTEGER NOT NULL DEFAULT 1,
    nim           TEXT    UNIQUE,
    program_study TEXT,
    phone         TEXT,
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT    NOT NULL,
    updated_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    code           TEXT    NOT NULL UNIQUE,
    name           TEXT    NOT NULL,
    description    TEXT,
    is_active      INTEGER NOT NULL DEFAULT 1,
    is_physical    INTEGER NOT NULL DEFAULT 0,
    requires_photo INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT    NOT NULL,
    updated_at     TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    code           TEXT    NOT NULL UNIQUE,
    title          TEXT    NOT NULL,
    category       TEXT    NOT NULL,
    category_code  TEXT,
    location       TEXT    NOT NULL,
    description    TEXT    NOT NULL,
    urgency        TEXT    NOT NULL,
    priority       TEXT    NOT NULL DEFAULT 'MEDIUM',
    status         TEXT    NOT NULL DEFAULT 'Open'
                           CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    verification_status TEXT NOT NULL DEFAULT 'PENDING'
                           CHECK (verification_status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    rejection_reason TEXT,
    verified_by    INTEGER REFERENCES users(id),
    verified_at    TEXT,
    facility_name  TEXT,
    version        INTEGER NOT NULL DEFAULT 1,
    reporter_name  TEXT    NOT NULL,
    assignee_name  TEXT,
    created_by     INTEGER REFERENCES users(id),
    assigned_to    INTEGER REFERENCES users(id),
    sla_deadline   TEXT    NOT NULL,
    created_at     TEXT    NOT NULL,
    updated_at     TEXT    NOT NULL,
    resolved_at    TEXT
);

CREATE TABLE IF NOT EXISTS sla_policies (
    priority   TEXT    PRIMARY KEY,
    hours      INTEGER NOT NULL CHECK (hours > 0),
    updated_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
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

CREATE TABLE IF NOT EXISTS ticket_comments (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id   INTEGER NOT NULL,
    author_id   INTEGER REFERENCES users(id),
    author_name TEXT    NOT NULL,
    body        TEXT    NOT NULL,
    is_internal INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id)
);

CREATE TABLE IF NOT EXISTS ticket_attachments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id     INTEGER NOT NULL,
    comment_id    INTEGER REFERENCES ticket_comments(id),
    uploader_id   INTEGER REFERENCES users(id),
    uploader_name TEXT    NOT NULL,
    original_name TEXT    NOT NULL,
    stored_name   TEXT    NOT NULL UNIQUE,
    mime_type     TEXT    NOT NULL,
    size_bytes    INTEGER NOT NULL,
    created_at    TEXT    NOT NULL,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    ticket_id  INTEGER,
    type       TEXT    NOT NULL,
    title      TEXT    NOT NULL,
    message    TEXT    NOT NULL,
    is_read    INTEGER NOT NULL DEFAULT 0,
    dedupe_key TEXT    UNIQUE,
    created_at TEXT    NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (ticket_id) REFERENCES tickets(id)
);

CREATE TABLE IF NOT EXISTS ticket_ratings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id   INTEGER NOT NULL UNIQUE,
    reporter_id INTEGER REFERENCES users(id),
    score       INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment     TEXT,
    created_at  TEXT    NOT NULL,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id)
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_sla_deadline ON tickets(sla_deadline);
CREATE INDEX IF NOT EXISTS idx_audit_ticket ON audit_logs(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_ticket ON ticket_comments(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attachments_ticket ON ticket_attachments(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at);
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active);

INSERT OR IGNORE INTO categories (code, name, description, is_active, is_physical, requires_photo, created_at, updated_at)
VALUES
    ('BUILDING', 'Gedung & Fasilitas', 'Kerusakan gedung, ruang kelas, listrik, dan fasilitas umum.', 1, 1, 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
    ('IT', 'IT & Jaringan', 'Masalah komputer, jaringan, akun, dan perangkat IT kampus.', 1, 0, 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
    ('LABORATORY', 'Laboratorium', 'Perangkat dan fasilitas laboratorium kampus.', 1, 1, 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO sla_policies (priority, hours, updated_at)
VALUES
    ('LOW', 48, '2026-01-01T00:00:00.000Z'),
    ('MEDIUM', 24, '2026-01-01T00:00:00.000Z'),
    ('HIGH', 4, '2026-01-01T00:00:00.000Z'),
    ('URGENT', 2, '2026-01-01T00:00:00.000Z');

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
    SELECT RAISE(ABORT, 'audit_logs bersifat append-only (UPDATE ditolak)');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
    SELECT RAISE(ABORT, 'audit_logs bersifat append-only (DELETE ditolak)');
END;
