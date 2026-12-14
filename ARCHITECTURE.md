# ARCHITECTURE — Campus Helpdesk System

Dokumen ini merancang arsitektur **3-Tier** Campus Helpdesk System dan menjadi acuan implementasi atas [`REQUIREMENTS.md`](./REQUIREMENTS.md). Fokus: pemisahan tanggung jawab, state machine, SLA, serta **optimistic locking** dan **audit trail atomik**.

> **Implementasi aktual:** Frontend **React + TypeScript + Vite**, Backend **Node.js + Express (MVC) JavaScript**, Database **SQLite (`better-sqlite3`)**. Autentikasi memakai **JWT** dan password di-hash **bcrypt**. Dokumen tetap memakai PostgreSQL sebagai referensi konseptual; pola 3-tier, transaksi atomik, optimistic locking, dan audit identity tetap sama. Identitas aktor audit diambil dari token terverifikasi di server.

---

## Daftar Isi

1. [Prinsip Arsitektur](#1-prinsip-arsitektur)
2. [Diagram 3-Tier](#2-diagram-3-tier)
3. [Tier 1 — Frontend (Klien App)](#3-tier-1--frontend-klien-app)
4. [Tier 2 — MVC REST API (Logika Bisnis)](#4-tier-2--mvc-rest-api-logika-bisnis)
5. [Tier 3 — Relational Database](#5-tier-3--relational-database)
6. [Skema Tabel Database](#6-skema-tabel-database)
7. [Struktur Folder MVC](#7-struktur-folder-mvc)
8. [API Contract](#8-api-contract)
9. [Alur Request-Response](#9-alur-request-response)
10. [Error Envelope & HTTP Status](#10-error-envelope--http-status)
11. [Penempatan Logika SLA](#11-penempatan-logika-sla)

---

## 1. Prinsip Arsitektur

| Prinsip | Konsekuensi |
| --- | --- |
| **Separation of Concerns** | UI, business logic, dan data terpisah fisik (folder/proses berbeda). |
| **Server is the source of truth** | State tiket, SLA, dan validasi transisi hanya diputuskan di server. |
| **Database as the source of truth** | Tidak ada state kritis yang hanya hidup di klien/in-memory. |
| **Atomic writes** | Update status + audit log = satu transaksi ACID. |
| **Optimistic concurrency** | Setiap update tiket memakai kolom `version`; versi kadaluarsa → `409`. |
| **Fail loudly & safely** | Error tidak boleh meninggalkan data setengah jadi (rollback). |
| **Stateless API** | Autentikasi via token (JWT), API tidak menyimpan sesi bisnis di memori. |

---

## 2. Diagram 3-Tier

```mermaid
flowchart TB
    subgraph T1["TIER 1 — FRONTEND / KLIEN APP"]
        R["Web App Pelapor<br/>(buat tiket, pantau status & SLA)"]
        T["Web App Teknisi/Admin<br/>(antrean, klaim, resolve, audit)"]
    end

    subgraph T2["TIER 2 — MVC REST API"]
        C["Controllers<br/>(HTTP, validasi input, status code)"]
        S["Services<br/>(state machine, SLA, locking, transaksi)"]
        M["Models / Repositories<br/>(query & mapping data)"]
    end

    subgraph T3["TIER 3 — RELATIONAL DATABASE"]
        DB[("PostgreSQL / MySQL<br/>users · tickets · ticket_audit_logs")]
    end

    R -- "HTTPS / JSON" --> C
    T -- "HTTPS / JSON" --> C
    C --> S
    S --> M
    M -- "SQL (pool + transaksi ACID)" --> DB
```

**Batas kepercayaan:**

- Tier 1 **tidak dipercaya** — semua aturan bisnis divalidasi ulang di Tier 2.
- Tier 2 satu-satunya yang boleh menulis ke Tier 3.
- Tier 3 menegakkan integritas lewat constraint (PK/FK/UNIQUE/CHECK) dan transaksi.

---

## 3. Tier 1 — Frontend (Klien App)

Frontend melayani **dua persona** dengan tanggung jawab yang berbeda.

### 3.1 Tanggung Jawab

- Merender UI, menangani interaksi, dan melakukan **validasi form ringan** (mis. field wajib).
- Memanggil REST API, menyimpan token autentikasi, dan menangani error (termasuk `409`).
- Menampilkan **status tiket** dan **indikator SLA** yang **dihitung server**.
- Menyertakan `version` tiket pada setiap request update.

### 3.2 Yang TIDAK boleh dilakukan klien

- ❌ Menentukan atau mengubah status tiket sendiri.
- ❌ Menghitung SLA sebagai keputusan final (hanya boleh menampilkan hasil server).
- ❌ Menyembunyikan opsi transisi ilegal sebagai satu-satunya proteksi (server tetap wajib menolak).
- ❌ Menyimpan business logic kritis hanya di state lokal.

### 3.3 Layar Utama

| Persona | Layar | Fungsi |
| --- | --- | --- |
| Semua | Dashboard | Ringkasan statistik status, distribusi urgensi, aktivitas, dan tiket terbaru dari data tiket sesuai peran. |
| Pelapor | Tiket Saya | Tabel tiket miliknya dengan pencarian, filter status/urgensi, badge status & SLA, dan detail. |
| Pelapor | Buat Tiket | Form kategori (`BUILDING`/`IT`), urgensi, judul, lokasi, deskripsi + ringkasan SLA. |
| Teknisi | Antrean & Semua Tiket | Tiket `Open`/`In Progress`/`Resolved` dengan filter, urutan prioritas/SLA, aksi **Klaim** dan **Resolve** mengirim `version`. |
| Teknisi/Admin | Detail Tiket | Badge status/SLA, fakta tiket, linimasa, aksi transisi, dan audit trail (read-only). |

Shell UI memakai sidebar Sage responsif (drawer di layar kecil), topbar dengan tanggal/jam dan aksi muat ulang, serta design system pastel (Cream/Sage/Soft Blue/Soft Peach) dengan komponen reusable.

### 3.4 Pola Data Klien

- **Server state** diambil ulang setelah mutasi (atau di-invalidate cache-nya).
- Saat menerima `409`, klien **wajib** memuat ulang tiket terbaru sebelum retry (jangan retry dengan `version` lama).
- Simpan `version` per tiket di cache/detail view, bukan global.

---

## 4. Tier 2 — MVC REST API (Logika Bisnis)

Backend menerapkan **MVC** dengan pemisahan lapisan yang tegas:

| Lapisan MVC | Peran | Tanggung Jawab | Dilarang |
| --- | --- | --- | --- |
| **Controller** | `C` | Terima HTTP, autentikasi/otorisasi awal, panggil service, ubah hasil jadi response & status code. | Query DB langsung, aturan transisi, transaksi. |
| **Service** | Business logic | State machine, perhitungan SLA, optimistic locking, orkestrasi transaksi ACID, tulis audit. | Tahu detail HTTP request/response mentah. |
| **Model / Repository** | `M` | Query SQL, mapping row↔entity, operasi dalam transaksi. | Aturan bisnis, status code. |
| **Validator** | Cross-cutting | Skema payload (wajib `version`, enum kategori/urgensi). | — |
| **Middleware** | Cross-cutting | Auth (JWT), error handler global, logging, request-id. | Aturan bisnis domain. |

### 4.1 Aturan Lapisan

1. **Controller tipis** — hanya orkestrasi; logika ada di Service.
2. **Service** adalah satu-satunya tempat aturan transisi & transaksi.
3. **Repository** menerima objek transaksi (`tx`) agar update tiket + insert audit berjalan atomik.
4. Tidak ada akses DB dari Controller.

### 4.2 Titik Kritis (Hard Problem)

```
resolveTicket(ticketId, actorId, expectedVersion):
  BEGIN TRANSACTION
    ticket = repo.findById(ticketId)               // untuk validasi
    assertCanTransition(ticket.status, 'Resolved') // Open→Resolved ditolak
    if ticket.version != expectedVersion:          // cek awal (fail fast)
        ROLLBACK; return 409
    rows = repo.updateStatusAtomic(id, expectedVersion, ...) // UPDATE ... WHERE version = ?
    if rows == 0:
        ROLLBACK; return 409                       // kalah balapan
    repo.insertAuditLog(ticketId, actorId, old, new) // GAGAL → ROLLBACK; return 500
  COMMIT
  return 200
```

Detail aturan lengkap ada di [`RULES.md`](./RULES.md).

### 4.3 Autentikasi & Otorisasi

- **Stateless JWT:** login menerbitkan token bertanda tangan (`JWT_SECRET` dari environment). Server memverifikasi token pada setiap request dan memuat ulang user dari database.
- **Password:** disimpan sebagai hash **bcrypt** (`users.password_hash`); tidak ada password plaintext.
- **Sumber identitas aktor:** `req.user` hasil verifikasi token. Nilai `actorId`/`actorName`/`actor_id` dari body **diabaikan**. `tickets.created_by`, `tickets.assigned_to`, dan `audit_logs.actor_id` diisi dari `req.user`.
- **Middleware:** `authenticate` (verifikasi token → `req.user`) dan `requireRole(...roles)` (guard role).
- **Kepemilikan tiket:** Reporter hanya dapat membaca tiket dengan `created_by = req.user.id`; Teknisi/Admin dapat membaca semua tiket. Audit hanya untuk Teknisi (tiket yang ditangani/dibuatnya) dan Admin (global).
- **Atomisitas tetap dijaga:** perubahan status + audit log tetap dalam satu transaksi; `actor_id` hanya berasal dari token.

---

## 5. Tier 3 — Relational Database

- **RDBMS:** PostgreSQL (default) atau MySQL 8.
- **Isolasi transaksi:** `READ COMMITTED` cukup karena konkurensi ditangani **optimistic locking** (`version`), bukan lock baca panjang.
- **Sumber kebenaran** untuk `status`, `version`, `sla_due_at`, dan `audit_logs`.

### 5.1 ERD

```mermaid
erDiagram
    users ||--o{ tickets : "created_by"
    users ||--o{ tickets : "assigned_to"
    users ||--o{ ticket_audit_logs : "actor_id"
    tickets ||--o{ ticket_audit_logs : "ticket_id"

    users {
        bigint id PK
        varchar name
        varchar email UK
        varchar role
        timestamptz created_at
    }
    tickets {
        bigint id PK
        varchar title
        text description
        varchar category
        varchar urgency
        varchar status
        bigint assigned_to FK
        bigint created_by FK
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz resolved_at
        timestamptz sla_due_at
    }
    ticket_audit_logs {
        bigint id PK
        bigint ticket_id FK
        bigint actor_id FK
        varchar action
        varchar old_status
        varchar new_status
        timestamptz created_at
    }
```

---

## 6. Skema Tabel Database

### 6.1 `users`

```sql
CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(180) NOT NULL UNIQUE,
    password_hash TEXT         NOT NULL,
    role          VARCHAR(20)  NOT NULL
                  CHECK (role IN ('REPORTER', 'TECHNICIAN', 'ADMIN')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

### 6.2 `tickets`

```sql
CREATE TABLE tickets (
    id           BIGSERIAL PRIMARY KEY,
    title        VARCHAR(200) NOT NULL,
    description  TEXT         NOT NULL,
    category     VARCHAR(20)  NOT NULL
                 CHECK (category IN ('BUILDING', 'IT')),
    urgency      VARCHAR(10)  NOT NULL
                 CHECK (urgency IN ('HIGH', 'MEDIUM', 'LOW')),
    status       VARCHAR(20)  NOT NULL DEFAULT 'Open'
                 CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    assigned_to  BIGINT       NULL REFERENCES users(id),
    created_by   BIGINT       NOT NULL REFERENCES users(id),
    -- Optimistic locking:
    version      INTEGER      NOT NULL DEFAULT 1,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    resolved_at  TIMESTAMPTZ  NULL,
    sla_due_at   TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_tickets_status      ON tickets(status);
CREATE INDEX idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX idx_tickets_sla_due_at  ON tickets(sla_due_at);
```

> **Catatan `version`:** dinaikkan `version = version + 1` pada setiap update tiket. `UPDATE` selalu menyertakan `WHERE id = ? AND version = ?` (lihat [§4.2](#42-titik-kritis-hard-problem)).

### 6.3 `ticket_audit_logs`

```sql
CREATE TABLE ticket_audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    ticket_id   BIGINT      NOT NULL REFERENCES tickets(id),
    actor_id    BIGINT      NOT NULL REFERENCES users(id),
    action      VARCHAR(30) NOT NULL
                CHECK (action IN ('CREATE', 'CLAIM', 'RESOLVE', 'UPDATE_NOTE')),
    old_status  VARCHAR(20) NULL,
    new_status  VARCHAR(20) NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_ticket_created
    ON ticket_audit_logs(ticket_id, created_at);
```

### 6.4 Aturan Append-Only Audit

Audit log tidak boleh diubah/dihapus dari aplikasi. Lindungi di level DB (PostgreSQL):

```sql
CREATE OR REPLACE FUNCTION deny_audit_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'ticket_audit_logs bersifat append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_no_update
    BEFORE UPDATE OR DELETE ON ticket_audit_logs
    FOR EACH ROW EXECUTE FUNCTION deny_audit_mutation();
```

### 6.5 Ringkasan Constraint Penting

| Tabel | Constraint | Tujuan |
| --- | --- | --- |
| `users` | `UNIQUE(email)` | Cegah duplikasi akun. |
| `tickets` | `CHECK(status IN ...)` | Batasi 3 status sah. |
| `tickets` | `CHECK(urgency IN ...)` | Batasi urgensi valid. |
| `tickets` | `version NOT NULL DEFAULT 1` | Dasar optimistic locking. |
| `ticket_audit_logs` | `FK(ticket_id)`, `FK(actor_id)` | Integritas referensial. |
| `ticket_audit_logs` | trigger no-update/no-delete | Append-only. |

---

## 7. Struktur Folder MVC

### 7.1 Backend (MVC REST API)

```text
server/
├─ src/
│  ├─ config/
│  │  ├─ env.ts                 # baca & validasi environment
│  │  └─ constants.ts           # SLA durasi, ambang At Risk (25%)
│  ├─ db/
│  │  ├─ pool.ts                # connection pool
│  │  ├─ transaction.ts         # helper withTransaction(fn)
│  │  ├─ migrations/            # DDL versioned (001_init.sql, ...)
│  │  └─ seeds/                 # data awal (admin, teknisi, contoh tiket)
│  ├─ models/                   # entity & tipe domain
│  │  ├─ ticket.ts
│  │  ├─ user.ts
│  │  └─ audit-log.ts
│  ├─ repositories/             # akses data (menerima tx)
│  │  ├─ ticket.repository.ts
│  │  ├─ user.repository.ts
│  │  └─ audit-log.repository.ts
│  ├─ services/                 # BUSINESS LOGIC (state machine, SLA, locking)
│  │  ├─ ticket.service.ts
│  │  ├─ state-machine.ts       # tabel transisi legal/ilegal
│  │  ├─ sla.service.ts
│  │  └─ auth.service.ts
│  ├─ controllers/              # HTTP layer (tipis)
│  │  ├─ ticket.controller.ts
│  │  ├─ auth.controller.ts
│  │  └─ audit.controller.ts
│  ├─ routes/                   # definisi endpoint + middleware
│  │  ├─ index.ts
│  │  ├─ ticket.routes.ts
│  │  └─ auth.routes.ts
│  ├─ validators/               # skema payload (zod/joi)
│  │  └─ ticket.schema.ts
│  ├─ middlewares/
│  │  ├─ auth.middleware.ts     # verifikasi JWT + role
│  │  ├─ error.middleware.ts    # error handler global
│  │  └─ request-id.ts
│  ├─ utils/
│  │  ├─ errors.ts              # AppError, ConflictError, ...
│  │  └─ logger.ts
│  ├─ app.ts                    # rakit express app (tanpa listen)
│  └─ server.ts                 # entrypoint (listen)
├─ tests/
│  ├─ unit/                     # state-machine, sla
│  ├─ integration/             # repository + transaksi
│  └─ e2e/                      # API + uji konkurensi (409)
├─ .env.example
├─ package.json
└─ tsconfig.json
```

**Pemetaan MVC:**

| Komponen MVC | Folder |
| --- | --- |
| Controller | `controllers/` + `routes/` |
| Service (logic) | `services/` |
| Model | `models/` + `repositories/` |
| View/Representasi | serializer/DTO di `controllers/` atau `models/` |

### 7.2 Frontend (Klien App)

```text
client/
├─ src/
│  ├─ api/
│  │  ├─ http.ts                # fetch wrapper (token, error, 409 handling)
│  │  ├─ tickets.api.ts
│  │  └─ auth.api.ts
│  ├─ features/
│  │  ├─ auth/
│  │  │  └─ LoginScreen.tsx
│  │  ├─ dashboard/
│  │  │  └─ Dashboard.tsx
│  │  ├─ tickets/
│  │  │  ├─ CreateTicketForm.tsx
│  │  │  ├─ TicketsPage.tsx
│  │  │  ├─ TicketTable.tsx
│  │  │  └─ TicketDetailModal.tsx
│  │  └─ audit/
│  │     └─ AuditTrail.tsx
│  ├─ components/               # Sidebar, Topbar, Icon, StatCard, DonutChart,
│  │                            # Badges, Modal, NoticeBanner, Skeleton, EmptyState.
│  ├─ types/                    # tipe DTO selaras API + ViewKey
│  ├─ utils/                    # format tanggal/waktu relatif, error mapping
│  ├─ styles.css                # design tokens pastel + seluruh layout responsif
│  ├─ App.tsx
│  └─ main.tsx
├─ package.json
└─ vite.config.ts
```

---

## 8. API Contract

| Method | Endpoint | Akses | Fungsi |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | Publik | Login, dapat token JWT + data user. |
| `GET` | `/auth/me` | Terautentikasi | Profil user dari token. |
| `POST` | `/auth/logout` | Terautentikasi | Logout stateless (klien menghapus token). |
| `POST` | `/tickets` | Reporter+ | Buat tiket (`Open`, `version=1`, hitung `sla_due_at`); `created_by` dari token. |
| `GET` | `/tickets` | Reporter (miliknya) / Teknisi/Admin (semua) | Daftar tiket + status SLA. |
| `GET` | `/tickets/:id` | Pemilik / Teknisi / Admin | Detail + `version` + SLA. |
| `GET` | `/tickets/queue` | Teknisi/Admin | Antrean tiket `Open`. |
| `POST` | `/tickets/:id/claim` | Teknisi/Admin | `Open → In Progress` (butuh `version`). |
| `POST` | `/tickets/:id/resolve` | Teknisi/Admin | `In Progress → Resolved` (butuh `version`). |
| `GET` | `/tickets/:id/audit-logs` | Teknisi (ditangani) / Admin | Audit trail (read-only). |

Semua endpoint selain `/auth/login` memerlukan header `Authorization: Bearer <token>`. Identitas aktor (`actor_id`) tidak pernah dibaca dari body.

**Contoh payload claim/resolve:**

```json
{
  "version": 2,
  "note": "Sudah dicek, kabel jaringan putus (opsional)"
}
```

**Contoh respons tiket:**

```json
{
  "id": 101,
  "title": "AC ruang 302 rusak",
  "category": "BUILDING",
  "urgency": "HIGH",
  "status": "In Progress",
  "assigned_to": 42,
  "version": 3,
  "created_at": "2026-01-01T08:00:00Z",
  "sla_due_at": "2026-01-01T12:00:00Z",
  "sla_status": "On Track"
}
```

---

## 9. Alur Request-Response

### 9.1 Buat Tiket (Happy Path)

```mermaid
sequenceDiagram
    participant U as Pelapor (Frontend)
    participant C as Controller
    participant S as TicketService
    participant R as TicketRepository
    participant DB as Database

    U->>C: POST /tickets {title, category, urgency}
    C->>C: validasi payload + auth
    C->>S: createTicket(payload, userId)
    S->>S: hitung sla_due_at (urgensi)
    S->>R: insert(...)
    R->>DB: INSERT tickets (status='Open', version=1)
    DB-->>R: id, ...
    S->>R: insertAudit(CREATE, null→Open)  %% dalam transaksi yang sama
    R->>DB: INSERT ticket_audit_logs
    DB-->>R: ok
    S-->>C: ticket
    C-->>U: 201 Created (ticket + version=1)
```

### 9.2 Klaim Tiket — Dua Teknisi Bersamaan (Optimistic Locking)

```mermaid
sequenceDiagram
    participant T1 as Teknisi A
    participant T2 as Teknisi B
    participant C as Controller
    participant S as TicketService
    participant DB as Database

    T1->>C: POST /tickets/101/claim {version: 2}
    T2->>C: POST /tickets/101/claim {version: 2}
    Note over C,S: Keduanya membawa version lama = 2
    C->>S: claim(101, A, expected=2)
    C->>S: claim(101, B, expected=2)
    S->>DB: BEGIN
    S->>DB: UPDATE tickets SET status='In Progress', version=3<br/>WHERE id=101 AND version=2
    DB-->>S: rows affected = 1 (A menang)
    S->>DB: INSERT audit CLAIM (Open→In Progress)
    S->>DB: COMMIT
    S-->>T1: 200 OK (version=3)
    S->>DB: BEGIN
    S->>DB: UPDATE tickets SET ... WHERE id=101 AND version=2
    DB-->>S: rows affected = 0 (versi sudah 3)
    S->>DB: ROLLBACK
    S-->>T2: 409 Conflict (current_version=3)
```

### 9.3 Resolve + Audit Atomik

```mermaid
sequenceDiagram
    participant T as Teknisi
    participant C as Controller
    participant S as TicketService
    participant DB as Database

    T->>C: POST /tickets/101/resolve {version: 3}
    C->>S: resolve(101, actor, expected=3)
    S->>DB: BEGIN
    S->>DB: SELECT status, version FROM tickets WHERE id=101
    DB-->>S: status='In Progress', version=3
    S->>S: assertCanTransition('In Progress' → 'Resolved') ✓
    S->>DB: UPDATE ... SET status='Resolved', resolved_at=NOW(), version=4<br/>WHERE id=101 AND version=3
    DB-->>S: rows affected = 1
    S->>DB: INSERT audit RESOLVE (In Progress → Resolved)
    alt audit insert GAGAL
        S->>DB: ROLLBACK
        S-->>T: 500 (tidak ada perubahan tersimpan)
    else audit OK
        S->>DB: COMMIT
        S-->>T: 200 OK (version=4, status=Resolved)
    end
```

---

## 10. Error Envelope & HTTP Status

Semua error memakai bentuk konsisten:

```json
{
  "error": "VERSION_CONFLICT",
  "message": "Tiket telah diubah pengguna lain. Muat ulang lalu coba lagi.",
  "request_id": "req_abc123"
}
```

| HTTP | Kode Error | Kapan |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Payload tidak lengkap/invalid (mis. `version` tidak ada). |
| `401` | `UNAUTHORIZED` | Token tidak ada/invalid. |
| `403` | `FORBIDDEN` | Role tidak berhak (mis. Reporter klaim tiket). |
| `404` | `NOT_FOUND` | Tiket tidak ditemukan. |
| `409` | `VERSION_CONFLICT` | **Versi tiket kadaluarsa (lost update dicegah).** |
| `422` | `INVALID_STATE_TRANSITION` | Transisi status ilegal (mis. `Open → Resolved`). |
| `500` | `INTERNAL_ERROR` | Kegagalan tak terduga (termasuk audit gagal → rollback). |

Penanganan detail ada di [`RULES.md`](./RULES.md#6-aturan-error-handling).

---

## 11. Penempatan Logika SLA

- **Perhitungan final di Tier 2** (`sla.service.ts`): `sla_due_at` dihitung saat tiket dibuat; status `On Track`/`At Risk`/`Breached`/`Met` dihitung saat dibaca.
- **Konstanta terpusat** di `config/constants.ts`:
  - `SLA_HOURS = { HIGH: 4, MEDIUM: 24, LOW: 48 }`
  - `AT_RISK_THRESHOLD = 0.25`
- **Frontend hanya menampilkan** nilai `sla_status` dari API (tidak menghitung keputusan final).
- Waktu menggunakan **UTC** di seluruh sistem.

---

## Referensi

- [`REQUIREMENTS.md`](./REQUIREMENTS.md) — kebutuhan & acceptance criteria.
- [`RULES.md`](./RULES.md) — aturan clean code, state machine, ACID, 409, error handling.
- [`TASKS.md`](./TASKS.md) — checklist implementasi bertahap.
