# REQUIREMENTS — Campus Helpdesk System

**Final Project — Tema 4: Helpdesk & Pengaduan Layanan**

| Field | Keterangan |
| --- | --- |
| Nama Proyek | Campus Helpdesk System |
| Tema | Helpdesk & Pengaduan Layanan |
| Versi Dokumen | 1.0 |
| Status | Final |
| Fokus Nilai | Arsitektur 3-Tier, State Machine, SLA, **Concurrency Control (Optimistic Locking) & Audit Trail Atomik** |

---

## Daftar Isi

1. [Tujuan & Arsitektur 3-Tier](#1-tujuan--arsitektur-3-tier)
2. [Aktor & Fitur](#2-aktor--fitur)
3. [State Machine Status Tiket](#3-state-machine-status-tiket)
4. [Pemantauan SLA](#4-pemantauan-sla)
5. [The 30% Hard Problem](#5-the-30-hard-problem)
6. [Acceptance Criteria](#6-acceptance-criteria)

---

## 1. Tujuan & Arsitektur 3-Tier

### 1.1 Tujuan

Membangun **Campus Helpdesk System** yang memungkinkan seluruh warga kampus (mahasiswa, dosen, staf) melaporkan kerusakan fasilitas **Gedung** maupun **IT**, lalu memantau penanganannya secara transparan. Sistem harus:

- Menyediakan alur pelaporan dan penanganan tiket yang terstruktur.
- Menjamin **integritas data** saat banyak teknisi bekerja bersamaan (tanpa *lost update*).
- Menyediakan **jejak audit** yang tidak dapat diubah untuk setiap perubahan status.
- Memantau **SLA** sehingga tiket tidak terlantar.

### 1.2 Arsitektur 3-Tier

Sistem wajib diimplementasikan dalam **tiga lapisan terpisah** dengan tanggung jawab yang jelas:

```
┌─────────────────────────────────────────────────────────────┐
│                    TIER 1 — CLIENT APP                       │
│  Web/Mobile UI (SPA) — Pelapor & Teknisi/Admin               │
│  Tanggung jawab: render UI, validasi form ringan,           │
│  memanggil REST API, menampilkan status & SLA.              │
│  TIDAK menyimpan business logic / status tiket.             │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTPS / JSON (REST)
┌───────────────────────────▼─────────────────────────────────┐
│                TIER 2 — MVC REST API (Server)                │
│  Controller  → menerima request, HTTP status, validasi      │
│  Service     → business logic, state machine, SLA, locking  │
│  Model/Repo  → akses data, transaksi ACID                   │
│  Tanggung jawab: otorisasi, aturan transisi status,         │
│  optimistic locking, penulisan audit trail atomik.          │
│  TIDAK mempercayai validasi dari klien.                     │
└───────────────────────────┬─────────────────────────────────┘
                            │ SQL (connection pool + transaksi)
┌───────────────────────────▼─────────────────────────────────┐
│              TIER 3 — RELASIONAL DATABASE                    │
│  PostgreSQL / MySQL — tabel tickets, users,                 │
│  ticket_audit_logs.                                         │
│  Tanggung jawab: constraint (PK/FK/UNIQUE), transaksi       │
│  ACID, isolasi antar-query.                                 │
└─────────────────────────────────────────────────────────────┘
```

**Aturan arsitektur:**

- Klien **hanya** berkomunikasi dengan API melalui REST/JSON.
- Business logic (state machine, SLA, locking) **hanya** ada di Tier 2.
- Semua operasi tulis multi-tabel (update tiket + audit log) **wajib** dibungkus satu transaksi database di Tier 3.
- Database relasional menjadi *source of truth*; tidak ada state kritis yang hanya hidup di klien.

### 1.3 Model Data Minimum

| Tabel | Kolom Inti | Catatan |
| --- | --- | --- |
| `users` | `id`, `name`, `email` (unik), `password_hash`, `role` (`REPORTER`, `TECHNICIAN`, `ADMIN`), `created_at`, `updated_at` | Aktor sistem; password disimpan sebagai hash (bcrypt), bukan plaintext. |
| `tickets` | `id`, `title`, `description`, `category` (`BUILDING`, `IT`), `urgency` (`HIGH`, `MEDIUM`, `LOW`), `status`, `assigned_to`, `created_by`, **`version`**, `created_at`, `updated_at`, `resolved_at`, `sla_due_at` | `version` = kolom optimistic locking |
| `ticket_audit_logs` | `id`, `ticket_id`, `actor_id`, `action`, `old_status`, `new_status`, `created_at` | *Append-only*, tidak boleh di-update/delete |

---

## 2. Aktor & Fitur

### 2.1 Pelapor (Reporter)

| Fitur | Deskripsi |
| --- | --- |
| Buat tiket | Membuat tiket kerusakan kategori **Gedung** atau **IT**. Wajib mengisi judul, deskripsi, kategori, dan urgensi. Status awal otomatis `Open`. |
| Pantau status | Melihat status tiket miliknya (`Open` / `In Progress` / `Resolved`). |
| Pantau SLA | Melihat batas waktu (`sla_due_at`) dan indikator SLA (`On Track` / `At Risk` / `Breached`). |
| Riwayat tiket | Melihat daftar tiket yang pernah dibuat beserta timeline-nya. |

**Batasan:** Pelapor tidak dapat mengubah status tiket, tidak dapat mengklaim tiket, dan hanya dapat melihat tiket miliknya sendiri.

### 2.2 Teknisi (Technician)

| Fitur | Deskripsi |
| --- | --- |
| Lihat antrean | Melihat daftar tiket `Open` yang belum diklaim (queue), diurutkan berdasarkan urgensi dan SLA. |
| Klaim tiket | Mengambil tiket `Open` → status berubah `In Progress`, `assigned_to` diisi teknisi. |
| Update tiket | Mengubah status (`In Progress` → `Resolved`) dan/atau menambah catatan penanganan. |
| Lihat audit trail | Melihat riwayat perubahan tiket yang ditanganinya. |

### 2.3 Admin

| Fitur | Deskripsi |
| --- | --- |
| Semua fitur teknisi | Dapat melihat seluruh antrean dan seluruh tiket. |
| Kelola pengguna | Melihat/mengelola akun dan peran pengguna. |
| Audit trail global | Melihat audit trail seluruh tiket untuk keperluan audit dan sengketa. |
| Monitoring SLA | Melihat daftar tiket yang `At Risk` atau `Breached`. |

**Matriks Hak Akses:**

| Aksi | Reporter | Technician | Admin |
| --- | :---: | :---: | :---: |
| Buat tiket | ✅ | ✅ | ✅ |
| Lihat tiket sendiri | ✅ | ✅ | ✅ |
| Lihat seluruh tiket | ❌ | ✅ | ✅ |
| Klaim tiket (`Open` → `In Progress`) | ❌ | ✅ | ✅ |
| Resolve tiket (`In Progress` → `Resolved`) | ❌ | ✅ | ✅ |
| Lihat audit trail | ❌ | ✅ (tiket sendiri) | ✅ (semua) |

---

## 3. State Machine Status Tiket

Tiket memiliki **tepat tiga status**: `Open`, `In Progress`, `Resolved`.

### 3.1 Transisi Legal

| Dari | Ke | Aksi | Aktor | Keterangan |
| --- | --- | --- | --- | --- |
| `Open` | `In Progress` | `CLAIM` | Technician/Admin | Teknisi mengambil tiket; `assigned_to` diisi. |
| `In Progress` | `Resolved` | `RESOLVE` | Technician/Admin | Pekerjaan selesai; `resolved_at` diisi. |
| `Open` | `Open` | — | — | Tidak ada perubahan status (idempotent / no-op). |
| `In Progress` | `In Progress` | `UPDATE_NOTE` | Technician/Admin | Boleh menambah catatan tanpa mengubah status. |

### 3.2 Transisi Ilegal (WAJIB Ditolak)

| Dari | Ke | Alasan Penolakan |
| --- | --- | --- |
| `Open` | `Resolved` | **Melompati** `In Progress` — tidak diizinkan. |
| `Resolved` | `Open` | Tiket `Resolved` bersifat **final** (terminal state), tidak boleh diubah. |
| `Resolved` | `In Progress` | Tiket `Resolved` tidak boleh dibuka kembali. |
| `In Progress` | `Open` | Tidak boleh melepas tiket kembali ke antrean. |

> **Catatan:** Jika kebijakan *reopen* dibutuhkan di masa depan, harus dibuat sebagai status/aksi eksplisit baru — bukan sekadar mengubah tiket `Resolved`.

### 3.3 Aturan Implementasi

1. Transisi divalidasi di **Tier 2 (Service Layer)**, bukan hanya di UI.
2. Transisi ilegal harus mengembalikan **HTTP 422 Unprocessable Entity** (atau `400 Bad Request`) dengan body error yang jelas.
3. Setiap transisi legal **wajib** menghasilkan satu baris audit log dalam transaksi yang sama.

**Contoh body error transisi ilegal:**

```json
{
  "error": "INVALID_STATE_TRANSITION",
  "message": "Transisi dari 'Open' ke 'Resolved' tidak diizinkan. Tiket harus melalui 'In Progress'.",
  "current_status": "Open",
  "requested_status": "Resolved"
}
```

---

## 4. Pemantauan SLA

SLA (Service Level Agreement) menentukan batas waktu penanganan tiket berdasarkan **urgensi**. SLA dihitung dari `created_at`.

### 4.1 Batas Waktu SLA

| Urgensi | Batas Waktu (SLA) |
| --- | --- |
| `HIGH` | **4 jam** |
| `MEDIUM` | **24 jam** |
| `LOW` | **48 jam** |

`tickets.sla_due_at = created_at + (durasi SLA sesuai urgensi)`.

### 4.2 Status SLA

Status SLA dihitung **secara dinamis** dari sisa waktu menuju `sla_due_at`:

| Status | Kondisi | Makna |
| --- | --- | --- |
| `On Track` | Sisa waktu > 25% dari total durasi SLA. | Masih aman. |
| `At Risk` | Sisa waktu ≤ 25% dari total durasi SLA dan belum lewat deadline. | Hampir melewati batas, perlu perhatian. |
| `Breached` | Waktu sekarang > `sla_due_at` **dan** tiket belum `Resolved`. | SLA dilanggar. |

### 4.3 Aturan Perhitungan

- Perhitungan status SLA **dilakukan di server** (Tier 2) agar konsisten; klien hanya menampilkan.
- Untuk tiket `Resolved`, status SLA dinilai berdasarkan **apakah `resolved_at` ≤ `sla_due_at`**:
  - `resolved_at` ≤ `sla_due_at` → **`Met`**
  - `resolved_at` > `sla_due_at` → **`Breached`** (tetap tercatat sebagai pelanggaran).
- Ambang `At Risk` (25%) harus dikonfigurasi sebagai konstanta yang mudah diubah.
- Waktu server menggunakan **UTC** untuk menghindari perbedaan zona waktu.

### 4.4 Contoh

Tiket `HIGH` dibuat `2026-01-01T08:00:00Z` → `sla_due_at = 2026-01-01T12:00:00Z` (4 jam).

| Waktu Sekarang (UTC) | Sisa Waktu | Status |
| --- | --- | --- |
| `2026-01-01T09:00:00Z` | 3 jam (75%) | `On Track` |
| `2026-01-01T11:15:00Z` | 45 menit (18.75%) | `At Risk` |
| `2026-01-01T12:30:00Z` | −30 menit | `Breached` |

---

## 5. The 30% Hard Problem

Bagian ini adalah **inti penilaian** (30%). Sistem wajib menangani dua masalah konkurensi dan integritas data secara benar.

### 5.1 Cegah Lost Update Anomaly — Optimistic Locking

**Masalah:** Dua teknisi membuka tiket yang sama secara bersamaan. Teknisi A menyimpan perubahan lebih dulu; teknisi B menyimpan belakangan dengan data lama, sehingga perubahan A **hilang** (*lost update*).

**Solusi:** Setiap tiket memiliki kolom **`version`** (integer, default `1`). Setiap update menyertakan versi yang dibaca klien.

**Aturan:**

1. Saat klien membaca tiket, API mengembalikan `version` saat ini.
2. Klien **wajib** mengirim kembali `version` pada request update.
3. Update dieksekusi secara atomik dengan klausa pembanding versi:

```sql
UPDATE tickets
SET status = :new_status,
    assigned_to = :assigned_to,
    updated_at = NOW(),
    resolved_at = :resolved_at,
    version = version + 1
WHERE id = :ticket_id
  AND version = :expected_version;
```

4. Jika **jumlah baris terpengaruh = 0** (versi sudah berubah), server:
   - Melakukan **rollback** transaksi.
   - Mengembalikan **HTTP 409 Conflict**.

**Respons sukses (HTTP 200):** menyertakan `version` baru.

**Respons konflik (HTTP 409):**

```json
{
  "error": "VERSION_CONFLICT",
  "message": "Tiket telah diubah oleh pengguna lain. Muat ulang data terbaru lalu coba lagi.",
  "expected_version": 3,
  "current_version": 4
}
```

**Jaminan:** Hanya satu dari dua update bersamaan yang berhasil; update kedua mendapat `409`, sehingga tidak ada perubahan yang hilang diam-diam.

> **Catatan implementasi:** Optimistic locking dipilih (bukan pessimistic `SELECT ... FOR UPDATE`) agar antrean teknisi tidak saling memblokir saat hanya membaca. `409` juga dapat dihasilkan oleh constraint `version` + pemeriksaan baris terpengaruh.

### 5.2 Audit Trail Atomik dalam Satu Transaksi ACID

**Masalah:** Jika update status berhasil tetapi penulisan audit log gagal (mis. error DB, disk penuh), riwayat menjadi tidak konsisten dan tidak dapat dipercaya.

**Solusi:** Update tiket **dan** insert audit log dilakukan dalam **satu transaksi database ACID**. Jika salah satu gagal, **seluruhnya di-rollback**.

**Alur transaksi (Tier 2 → Tier 3):**

```
BEGIN TRANSACTION;
  1. Baca tiket (validasi state machine & otorisasi).
  2. UPDATE tickets ... WHERE id = :id AND version = :expected_version;
     └─ jika rows_affected = 0 → ROLLBACK → HTTP 409.
  3. INSERT INTO ticket_audit_logs
        (ticket_id, actor_id, action, old_status, new_status, created_at)
     VALUES (:id, :actor, :action, :old, :new, NOW());
     └─ jika insert GAGAL → ROLLBACK → HTTP 500 (tidak ada perubahan tersimpan).
COMMIT;
```

**Isi audit log (wajib lengkap):**

| Field | Contoh |
| --- | --- |
| `actor_id` | `42` (teknisi yang melakukan aksi) |
| `action` | `CLAIM` / `RESOLVE` |
| `old_status` | `In Progress` |
| `new_status` | `Resolved` |
| `created_at` | `2026-01-01T11:00:00Z` |

**Aturan:**

- `ticket_audit_logs` bersifat **append-only**: tidak ada `UPDATE`/`DELETE` dari aplikasi.
- `actor_id` **wajib** berasal dari identitas token yang sudah diverifikasi server (JWT), bukan dari `actorName`/`actorId` pada request browser.
- Audit log **tidak boleh** ditulis di luar transaksi update status (mis. fire-and-forget / async terpisah) karena melanggar jaminan atomik.
- Jika insert audit gagal, API **wajib** mengembalikan error (HTTP 500) dan **tidak ada** perubahan status yang tersimpan.

**Pseudocode Service Layer:**

```ts
async function resolveTicket(ticketId, actorId, expectedVersion) {
  return db.transaction(async (tx) => {
    const ticket = await tx.tickets.findByIdForUpdateMeta(ticketId);
    if (!ticket) throw new NotFoundError();

    assertCanTransition(ticket.status, 'Resolved');        // Open → Resolved ditolak
    if (ticket.version !== expectedVersion) throw new ConflictError(ticket.version);

    const affected = await tx.tickets.updateStatus({
      id: ticketId, newStatus: 'Resolved',
      expectedVersion, resolvedAt: new Date(),
    });
    if (affected !== 1) throw new ConflictError(ticket.version);

    await tx.auditLogs.insert({                            // GAGAL → rollback seluruhnya
      ticketId, actorId, action: 'RESOLVE',
      oldStatus: ticket.status, newStatus: 'Resolved',
    });

    return { ...ticket, status: 'Resolved', version: expectedVersion + 1 };
  });
}
```

---

## 6. Acceptance Criteria

Setiap kriteria di bawah harus dapat diuji secara otomatis (API/integration test) maupun manual (UI).

### 6.1 Happy Path

| ID | Skenario | Langkah | Hasil yang Diharapkan |
| --- | --- | --- | --- |
| HP-01 | Pelapor membuat tiket | Reporter mengirim tiket kategori `IT`, urgensi `HIGH` | **201 Created**; status `Open`; `version` = 1; `sla_due_at` = `created_at + 4 jam`. |
| HP-02 | Teknisi melihat antrean | Teknisi membuka queue | Tiket `Open` tampil, terurut urgensi/SLA. |
| HP-03 | Teknisi klaim tiket | Teknisi mengirim `CLAIM` dengan `version` = 1 | **200 OK**; status `In Progress`; `assigned_to` = teknisi; `version` = 2; audit log `Open → In Progress` tercatat. |
| HP-04 | Teknisi resolve tiket | Teknisi mengirim `RESOLVE` dengan `version` = 2 | **200 OK**; status `Resolved`; `resolved_at` terisi; `version` = 3; audit log `In Progress → Resolved` tercatat. |
| HP-05 | Status SLA tampil | Pelapor membuka detail tiket `HIGH` baru | Status SLA `On Track`; `sla_due_at` benar. |
| HP-06 | Audit trail lengkap | Admin membuka audit trail tiket | Dua entri berurutan dengan aktor, aksi, status lama/baru, dan waktu. |

### 6.2 Edge Case — Transisi Ilegal

| ID | Skenario | Langkah | Hasil yang Diharapkan |
| --- | --- | --- | --- |
| EC-01 | Open → Resolved (lompat) | Teknisi mengirim `RESOLVE` langsung pada tiket `Open` | **422** `INVALID_STATE_TRANSITION`; status tetap `Open`; tidak ada audit log baru. |
| EC-02 | Ubah tiket Resolved | Teknisi mencoba `RESOLVE`/`CLAIM` pada tiket `Resolved` | **422**; status tetap `Resolved`; tidak ada audit log baru. |
| EC-03 | Tanpa field version | Update tanpa `version` | **400 Bad Request** (`version` wajib). |
| EC-04 | SLA Breached | Waktu sekarang > `sla_due_at` dan status `Open` | Status SLA = `Breached`. |
| EC-05 | SLA Met (resolved tepat waktu) | `RESOLVE` sebelum `sla_due_at` | Status SLA akhir = `Met`. |

### 6.3 Edge Case — 2 Update Bersamaan pada Tiket yang Sama (Concurrency)

Skenario utama: **dua teknisi (T1 dan T2) membuka tiket yang sama pada `version` = 2 secara bersamaan, lalu mengirim update bersamaan.**

| ID | Skenario | Langkah | Hasil yang Diharapkan |
| --- | --- | --- | --- |
| CO-01 | Dua klaim bersamaan | T1 dan T2 sama-sama mengirim `CLAIM` dengan `version` = 2 secara paralel | **Tepat satu** mendapat **200 OK** (`version` = 3); yang lain mendapat **409 Conflict** (`expected_version` = 2, `current_version` = 3). |
| CO-02 | Tidak ada lost update | Setelah CO-01 | Status dan `assigned_to` konsisten dengan pemenang; perubahan pihak yang kalah **tidak** tersimpan. |
| CO-03 | Audit log konsisten | Setelah CO-01 | **Hanya satu** audit log `Open → In Progress` yang tercatat (dari pemenang). |
| CO-04 | Retry setelah konflik | Pihak yang kalah memuat ulang (mendapat `version` = 3) lalu mengulang dengan `version` = 3 | Berhasil **200 OK** (jika transisi masih valid) atau **422** (jika sudah tidak valid) — tidak pernah `409` lagi. |
| CO-05 | Gagal audit → rollback | Simulasi (mis. mock) insert audit log gagal saat `RESOLVE` | API mengembalikan **500**; **tidak ada** perubahan status/`version`; tidak ada audit parsial. |

**Metode uji konkurensi yang disarankan:**

- Kirim dua request paralel (`Promise.all` / dua thread) dengan `version` yang sama, lalu verifikasi tepat satu `200` dan satu `409`.
- Verifikasi di database bahwa `version` hanya naik **satu** dan hanya **satu** baris audit baru.
- (Opsional) Uji beban ringan: 10 request paralel dengan `version` sama → tepat **1** sukses, **9** gagal dengan `409`.

### 6.4 Definition of Done

- [ ] Semua endpoint memvalidasi state machine dan otorisasi di server.
- [ ] Optimistic locking (`version`) aktif pada semua endpoint update tiket.
- [ ] Perubahan status + audit log berada dalam satu transaksi; rollback terbukti lewat test.
- [ ] Perhitungan SLA konsisten (UTC) dan dapat dikonfigurasi.
- [ ] Semua skenario di atas lulus pada test suite otomatis.
