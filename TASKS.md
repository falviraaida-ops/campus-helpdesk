# TASKS — Campus Helpdesk System

Checklist implementasi bertahap dari fondasi sampai pengujian edge case. Urutan fase bersifat **dependensi**: jangan lanjut sebelum fase sebelumnya hijau. Rujukan aturan: [`RULES.md`](./RULES.md), desain: [`ARCHITECTURE.md`](./ARCHITECTURE.md), kriteria: [`REQUIREMENTS.md`](./REQUIREMENTS.md).

**Legenda:** `[ ]` belum · `[x]` selesai · 🔒 prasyarat fase · 🧪 wajib test

---

## Ringkasan Fase

| Fase | Fokus | Gate Keluar |
| --- | --- | --- |
| 0 | Setup & tooling | Proyek jalan, DB tersambung |
| 1 | Fondasi database | Migrasi + seed + constraint hijau |
| 2 | Fondasi MVC REST API | CRUD dasar + auth + error handler |
| 3 | State machine | Transisi legal/ilegal akurat (422) |
| 4 | Optimistic locking + audit atomik | 409 & rollback terbukti 🧪 |
| 5 | SLA | Perhitungan server benar |
| 6 | UI Pelapor & Teknisi | Alur end-to-end |
| 7 | Pengujian edge case | Konkurensi & transisi ilegal lulus |
| 8 | Dokumentasi & rilis | Siap demo |

---

## Fase 0 — Setup & Tooling

- [ ] Inisialisasi repo & struktur folder (`server/`, `client/`) sesuai `ARCHITECTURE.md` §7.
- [ ] Setup backend: Node + Express + TypeScript (strict), lint & formatter.
- [ ] Setup frontend: React + Vite + TypeScript, lint & formatter.
- [ ] Siapkan `docker-compose.yml` untuk PostgreSQL.
- [ ] `config/env.ts`: validasi environment (`DATABASE_URL`, `JWT_SECRET`, `PORT`).
- [ ] `config/constants.ts`: `SLA_HOURS = {HIGH:4, MEDIUM:24, LOW:48}`, `AT_RISK_THRESHOLD = 0.25`.
- [ ] `db/pool.ts` + `db/transaction.ts` (helper `withTransaction`).
- [ ] `.env.example` lengkap, **tanpa** secret asli.
- [ ] Script `npm run dev`, `npm run test`, `npm run lint` berfungsi.
- [ ] 🧪 Smoke test: koneksi DB & health-check endpoint `GET /health` → `200`.

**Gate:** aplikasi start, migrasi kosong jalan, lint bersih.

---

## Fase 1 — Fondasi Database

- [ ] Migrasi `001_init.sql`: tabel `users`, `tickets`, `ticket_audit_logs`.
- [ ] `users`: `role CHECK IN ('REPORTER','TECHNICIAN','ADMIN')`, `email UNIQUE`.
- [ ] `tickets`: `status CHECK IN ('Open','In Progress','Resolved')`.
- [ ] `tickets`: `category CHECK IN ('BUILDING','IT')`, `urgency CHECK IN ('HIGH','MEDIUM','LOW')`.
- [ ] `tickets`: kolom **`version INTEGER NOT NULL DEFAULT 1`** (optimistic locking).
- [ ] `tickets`: `created_by`, `assigned_to`, `created_at`, `updated_at`, `resolved_at`, `sla_due_at`.
- [ ] `ticket_audit_logs`: `ticket_id`, `actor_id`, `action`, `old_status`, `new_status`, `created_at`.
- [ ] FK `tickets.created_by → users`, `tickets.assigned_to → users`.
- [ ] FK `ticket_audit_logs.ticket_id → tickets`, `actor_id → users`.
- [ ] Index: `tickets(status)`, `tickets(assigned_to)`, `tickets(sla_due_at)`, `audit_logs(ticket_id, created_at)`.
- [ ] Trigger **append-only** pada `ticket_audit_logs` (tolak `UPDATE`/`DELETE`).
- [ ] Seed: 1 admin, 2 teknisi, 1 reporter, 2–3 contoh tiket.
- [ ] 🧪 Test constraint: insert `status` ilegal ditolak; `UPDATE` audit ditolak.
- [ ] 🧪 Test migrasi idempotent (up dari kosong & dari versi sebelumnya).

**Gate:** skema sesuai `ARCHITECTURE.md` §6, semua constraint teruji.

---

## Fase 2 — Fondasi MVC REST API

- [ ] `models/`: entity & union type (`TicketStatus`, `Urgency`, `Category`).
- [ ] `utils/errors.ts`: `AppError` (kode + status), subclass `ConflictError` (409), `ValidationError` (400).
- [ ] `middlewares/error.middleware.ts`: global handler → envelope `{error, message, request_id}`.
- [x] `middlewares/request-id.ts` + `middlewares/auth.middleware.ts` (JWT + role guard).
- [x] `repositories/`: `user.repository`, `ticket.repository`, `audit-log.repository`.
- [x] `services/auth.service.ts` + `POST /auth/login` (token) dan `GET /auth/me`.
- [ ] `validators/ticket.schema.ts`: wajib `title/description/category/urgency`; update wajib `version`.
- [ ] `POST /tickets`: buat tiket (`Open`, `version=1`), hitung `sla_due_at`, audit `CREATE` dalam transaksi.
- [ ] `GET /tickets`: Reporter (miliknya) / Teknisi/Admin (semua), sertakan `version` & `sla_status`.
- [ ] `GET /tickets/:id`: detail, otorisasi kepemilikan/role.
- [ ] `GET /tickets/queue`: antrean `Open` urut urgensi + SLA.
- [ ] 🧪 Test otorisasi: Reporter tak bisa akses tiket orang lain / endpoint teknisi.
- [ ] 🧪 Test create: respons `201`, `version=1`, `sla_due_at` benar, audit `CREATE` ada.

**Gate:** endpoint baca/tulis dasar jalan, error handler & auth aktif.

---

## Fase 3 — State Machine

- [ ] `services/state-machine.ts`: `LEGAL_TRANSITIONS` + `assertCanTransition(from, to)`.
- [ ] `services/ticket.service.ts`: `claimTicket` (`Open → In Progress`).
- [ ] `services/ticket.service.ts`: `resolveTicket` (`In Progress → Resolved`, isi `resolved_at`).
- [ ] Tolak **`Open → Resolved`** dengan **422 `INVALID_STATE_TRANSITION`**.
- [ ] Tolak semua transisi keluar dari **`Resolved`** dengan 422.
- [ ] Tolak `In Progress → Open` dengan 422.
- [ ] Pastikan transisi ilegal **tidak** mengubah status/`version`/audit.
- [ ] `POST /tickets/:id/claim`, `POST /tickets/:id/resolve` memanggil service (controller tipis).
- [ ] `GET /tickets/:id/audit`: audit trail read-only (Teknisi miliknya / Admin).
- [ ] 🧪 Unit test matriks transisi (semua kombinasi legal & ilegal).
- [ ] 🧪 Test API: `Open → Resolved` → `422`, tanpa baris audit baru.

**Gate:** matriks transisi 100% sesuai `RULES.md` §3.

---

## Fase 4 — Optimistic Locking + Audit Trail Atomik (Hard Problem)

> 🔒 Prasyarat: Fase 3 selesai.

- [ ] Pastikan `version` dikembalikan di setiap GET detail.
- [ ] Wajibkan `version` pada semua request update; tanpa itu → **400**.
- [ ] Implementasi `ticket.repository.updateStatus` atomik:
  - [ ] `UPDATE ... SET ..., version = version + 1 WHERE id = ? AND version = ?`.
  - [ ] Return `rows_affected`.
- [ ] Service: jika `rows_affected = 0` → **rollback** → **409 `VERSION_CONFLICT`** dengan `current_version`.
- [ ] Service: update tiket + **insert audit** dalam **satu** `db.transaction`.
- [ ] Audit berisi `actor_id` (dari token), `action`, `old_status`, `new_status`, `created_at`.
- [ ] Jika insert audit gagal → **rollback** seluruh transaksi → **500** (tidak ada perubahan tersimpan).
- [ ] `sla_status` dihitung ulang di respons setelah update.
- [ ] 🧪 Test: dua `claim` paralel dengan `version` sama → tepat satu `200`, satu `409`.
- [ ] 🧪 Test: setelah konflik, `version` hanya naik **1** dan hanya **1** audit baru.
- [ ] 🧪 Test: klien memuat ulang lalu retry dengan `version` baru → sukses/422, bukan 409.
- [ ] 🧪 Test: mock insert audit gagal → status & `version` tetap, respons `500`.
- [ ] 🧪 Test: `UPDATE` tanpa `version` → 400.

**Gate:** 409 & rollback terbukti otomatis; tidak ada lost update.

---

## Fase 5 — Pemantauan SLA

- [ ] `services/sla.service.ts`: `computeDueAt(createdAt, urgency)`.
- [ ] `computeSlaStatus(ticket, now)` → `On Track` / `At Risk` / `Breached` / `Met`.
- [ ] Ambang `At Risk` = 25% sisa waktu (dari konstanta).
- [ ] Resolved: `Met` bila `resolved_at ≤ sla_due_at`, selain itu `Breached`.
- [ ] Sertakan `sla_status` & `sla_due_at` pada semua respons tiket.
- [ ] Endpoint/layar monitoring tiket `At Risk`/`Breached` untuk Teknisi/Admin.
- [ ] Pastikan semua perhitungan memakai **UTC**.
- [ ] 🧪 Test batas: tepat di 25%, sebelum/sesudah deadline, resolved tepat waktu/terlambat.

**Gate:** nilai SLA sesuai contoh di `REQUIREMENTS.md` §4.4.

---

## Fase 6 — UI Pelapor & Teknisi

### 6.1 Pelapor

- [x] `CreateTicketForm`: kategori (Gedung/IT), urgensi, judul, lokasi, deskripsi + validasi.
- [x] `TicketsPage` + `TicketTable`: daftar tiket, pencarian, filter status/urgensi, badge status & SLA.
- [x] `TicketDetailModal`: status, `sla_due_at`, indikator SLA, fakta tiket, linimasa.
- [x] Tangani error API (400/401/500) dengan pesan jelas.
- [x] Dashboard ringkasan (statistik, distribusi status/urgensi, aktivitas, tiket terbaru) dari data tiket sesuai peran.
- [x] Shell UI responsif: sidebar Sage + drawer mobile, topbar, design system pastel, loading/empty state.

### 6.2 Teknisi / Admin

- [x] `TicketsPage`: antrean dan semua tiket dengan filter, urut prioritas/SLA, aksi klaim/resolve.
- [x] Aksi **Klaim** & **Resolve** mengirim `version` tiket saat ini.
- [x] Tangani **409**: tampilkan pesan "diubah pengguna lain", muat ulang data, sembunyikan retry buta.
- [x] `AuditTrail`: timeline aktor, aksi, status lama/baru, waktu (read-only).
- [x] Sembunyikan aksi ilegal di UI (tetap divalidasi server).
- [x] `api/http.ts`: wrapper token, parsing envelope error, deteksi 409.

### 6.3 Integrasi

- [ ] 🧪 E2E: Reporter buat tiket → Teknisi klaim → resolve → Pelapor lihat `Resolved` & SLA `Met`.
- [ ] 🧪 E2E: dua tab teknisi membuka tiket sama, salah satu `409` dan UI memuat ulang.

**Gate:** alur happy path lengkap dari UI.

---

## Fase 7 — Pengujian Edge Case & Konkurensi

- [ ] 🧪 **2 update bersamaan** (`Promise.all`) pada tiket & `version` sama:
  - [ ] tepat satu `200`, satu `409`;
  - [ ] `version` naik tepat 1;
  - [ ] hanya 1 audit log baru.
- [ ] 🧪 Stress ringan: 10 request paralel `version` sama → 1 sukses, 9 `409`.
- [ ] 🧪 Transisi ilegal `Open → Resolved` → `422`, tanpa perubahan.
- [ ] 🧪 Update tiket `Resolved` → `422`, tanpa perubahan.
- [ ] 🧪 Request tanpa `version` → `400`.
- [ ] 🧪 Audit gagal (mock) → `500` + rollback penuh.
- [ ] 🧪 Otorisasi: Reporter klaim tiket → `403`.
- [ ] 🧪 SLA: `Breached` saat lewat deadline; `Met` saat resolve tepat waktu.
- [ ] 🧪 Verifikasi DB langsung: konsistensi `tickets` vs `ticket_audit_logs`.
- [ ] Pastikan test suite jalan di CI/lokal via satu perintah.

**Gate:** semua skenario `REQUIREMENTS.md` §6 hijau.

---

## Fase 8 — Dokumentasi, Keamanan & Rilis

- [ ] README: cara setup, migrasi, seed, jalankan, dan test.
- [ ] Dokumentasi API (contoh request/response, termasuk `409`/`422`).
- [ ] Pastikan `.env` tidak ter-commit; secret tidak di source.
- [ ] Rate limit / validasi input / sanitasi dasar pada endpoint publik.
- [x] Seed akun demo (admin/teknisi/reporter) untuk presentasi dengan password di-hash.
- [ ] Jalankan lint + test penuh; perbaiki semua temuan.
- [ ] Siapkan skenario demo: happy path + demo konflik 409 + rollback audit.

**Gate:** aplikasi bisa dijalankan ulang dari nol dengan dokumentasi.

---

## Fase 9 — Autentikasi & Otorisasi JWT (implementasi aktual)

- [x] Tabel `users`: `id`, `name`, `email` unik, `password_hash`, `role` (`REPORTER`/`TECHNICIAN`/`ADMIN`), `created_at`, `updated_at`.
- [x] Migrasi aditif idempoten: `tickets.created_by`, `tickets.assigned_to`, `audit_logs.actor_id` (FK ke `users`) tanpa menghapus data lama.
- [x] Password di-hash **bcrypt**; tidak ada plaintext.
- [x] `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- [x] Middleware `authenticate` (verifikasi JWT) dan `requireRole(...roles)`.
- [x] Aktor audit diambil dari `req.user` (token terverifikasi), bukan body.
- [x] Otorisasi: Reporter hanya tiket miliknya; Teknisi antrean + tiket; Admin semua tiket & audit global.
- [x] Transaksi atomik update tiket + audit tetap dipertahankan dengan `actor_id` terverifikasi.
- [x] Seed akun demo ketiga role dengan password di-hash.
- [x] 🧪 Test: login sukses/gagal, token tidak valid, tanpa token (`401`), role terlarang (`403`), kepemilikan tiket, 409, 422, rollback 500, append-only.

**Gate:** `npm test` backend lulus dan `npm run build` frontend lulus.

---

## Checklist Definition of Done (Proyek)

- [ ] State machine divalidasi server; transisi ilegal → `422`.
- [ ] Optimistic locking (`version`) aktif pada semua update; versi basi → `409`.
- [ ] Update status + audit log **satu transaksi ACID**; gagal → rollback → `500`.
- [ ] Audit log append-only & lengkap (aktor, aksi, status lama/baru, waktu).
- [ ] SLA dihitung server (UTC), konstanta terpusat, status akurat.
- [ ] UI Pelapor & Teknisi berfungsi, menangani `409` dengan benar.
- [ ] Semua test edge case & konkurensi lulus.
- [ ] Dokumentasi setup & demo lengkap.

---

## Referensi

- [`REQUIREMENTS.md`](./REQUIREMENTS.md)
- [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- [`RULES.md`](./RULES.md)
