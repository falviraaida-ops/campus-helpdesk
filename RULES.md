# RULES — Campus Helpdesk System

Aturan wajib implementasi yang diturunkan dari [`REQUIREMENTS.md`](./REQUIREMENTS.md) dan [`ARCHITECTURE.md`](./ARCHITECTURE.md). Dokumen ini bersifat **normatif** — pelanggaran aturan berarti bug/temuan review.

---

## Daftar Isi

1. [Aturan Clean Code](#1-aturan-clean-code)
2. [Aturan Layering MVC](#2-aturan-layering-mvc)
3. [State Machine — Transisi Legal & Ilegal](#3-state-machine--transisi-legal--ilegal)
4. [Transaksi ACID & Audit Trail Atomik](#4-transaksi-acid--audit-trail-atomik)
5. [Optimistic Locking & HTTP 409 Conflict](#5-optimistic-locking--http-409-conflict)
6. [Aturan Error Handling](#6-aturan-error-handling)
7. [Validasi & Otorisasi](#7-validasi--otorisasi)
8. [Aturan SLA](#8-aturan-sla)
9. [Aturan Pengujian](#9-aturan-pengujian)
10. [Checklist Do / Don't](#10-checklist-do--dont)

---

## 1. Aturan Clean Code

### 1.1 Penamaan

- **WAJIB** nama deskriptif dan konsisten: `claimTicket`, `resolveTicket`, `assertCanTransition`.
- **DILARANG** singkatan ambigu: `tkt`, `stat`, `tmp`, `data1`, `x`.
- Boolean diawali `is/has/can/should` (`isResolved`, `canTransition`).
- Konstanta memakai `UPPER_SNAKE_CASE` (`SLA_HOURS`, `AT_RISK_THRESHOLD`).

### 1.2 Fungsi & Modul

- Satu fungsi = **satu tanggung jawab**. Panjang wajar ≤ ~40 baris.
- **DILARANG** *magic number/string* — gunakan konstanta/enum (`'Resolved'`, `409`, `4` jam → konstanta).
- Hindari *nested* `if` yang dalam; gunakan *early return*.
- Tidak ada kode mati (*dead code*) atau `console.log` yang tertinggal di produksi (pakai logger).

### 1.3 Komentar

- Komentar menjelaskan **mengapa**, bukan **apa**. Kode harus terbaca sendiri.
- **WAJIB** komentar/tag di bagian kritis: transaksi ACID, klausa `WHERE version = ?`, dan penanganan `409`.

### 1.4 Tipe & Konsistensi

- Gunakan **TypeScript strict** (atau typing ketat di bahasa lain).
- **DILARANG** `any` tanpa alasan terdokumentasi.
- Status/kategori/urgensi memakai **union type/enum**, bukan string bebas.

```ts
type TicketStatus = 'Open' | 'In Progress' | 'Resolved';
type Urgency = 'HIGH' | 'MEDIUM' | 'LOW';
type Category = 'BUILDING' | 'IT';
```

### 1.5 DRY & KISS

- **DILARANG** menduplikasi logika transisi/SLA di lebih dari satu tempat. Satu sumber: `state-machine.ts` dan `sla.service.ts`.
- Solusi paling sederhana yang benar lebih diutamakan.

---

## 2. Aturan Layering MVC

| Lapisan | BOLEH | DILARANG |
| --- | --- | --- |
| **Controller** | Baca request, panggil validator, panggil service, set status code & response. | Query DB, aturan transisi, membuka/menutup transaksi, `if status === ...` domain. |
| **Service** | State machine, SLA, optimistic locking, orkestrasi transaksi, tulis audit. | Menyentuh `req`/`res` mentah, memformat HTTP response. |
| **Repository** | Query SQL, mapping row→entity, menerima `tx`. | Aturan bisnis, melempar status code HTTP. |
| **Validator** | Validasi skema payload. | Akses DB/business rule. |

**Aturan tegas:**

- Semua aturan bisnis **WAJIB** di Service — bukan di Controller/UI.
- Repository **WAJIB** menerima objek transaksi (`tx`) agar operasi gabungan atomik.
- Controller **DILARANG** memanggil dua repository terpisah untuk satu operasi bisnis; gunakan Service.

---

## 3. State Machine — Transisi Legal & Ilegal

Status tiket **hanya** tiga: `Open`, `In Progress`, `Resolved`.

### 3.1 Transisi Legal (satu-satunya yang diizinkan)

| Dari | Ke | Aksi | Aktor | Efek |
| --- | --- | --- | --- | --- |
| `Open` | `In Progress` | `CLAIM` | Teknisi/Admin | `assigned_to` diisi, `version++`, audit `CLAIM`. |
| `In Progress` | `Resolved` | `RESOLVE` | Teknisi/Admin | `resolved_at` diisi, `version++`, audit `RESOLVE`. |
| `In Progress` | `In Progress` | `UPDATE_NOTE` | Teknisi/Admin | Catatan ditambah, `version++`, audit `UPDATE_NOTE`. |

### 3.2 Transisi Ilegal (WAJIB Ditolak)

| Dari | Ke | Alasan |
| --- | --- | --- |
| `Open` | `Resolved` | **Melompati** `In Progress`. Dilarang keras. |
| `Resolved` | `Open` | `Resolved` adalah *terminal state* — final. |
| `Resolved` | `In Progress` | Tiket selesai tidak boleh dibuka kembali lewat update biasa. |
| `In Progress` | `Open` | Tidak boleh melepas tiket ke antrean. |

### 3.3 Aturan Implementasi

- **WAJIB** memvalidasi transisi **di server** (`state-machine.ts`), bukan hanya UI.
- **WAJIB** menolak transisi ilegal dengan **HTTP 422 `INVALID_STATE_TRANSITION`**.
- Saat transisi ditolak: **DILARANG** mengubah status, **DILARANG** menaikkan `version`, **DILARANG** menulis audit.
- **DILARANG** "memperbaiki" status diam-diam (mis. otomatis mengubah `Open` ke `In Progress` saat resolve).

```ts
const LEGAL_TRANSITIONS: Record<TicketStatus, Partial<Record<TicketStatus, string>>> = {
  'Open':        { 'In Progress': 'CLAIM' },
  'In Progress': { 'Resolved': 'RESOLVE', 'In Progress': 'UPDATE_NOTE' },
  'Resolved':    {}, // final — tidak ada transisi keluar
};

function assertCanTransition(from: TicketStatus, to: TicketStatus): void {
  if (!LEGAL_TRANSITIONS[from][to]) {
    throw new AppError('INVALID_STATE_TRANSITION', 422,
      `Transisi dari '${from}' ke '${to}' tidak diizinkan.`);
  }
}
```

### 3.4 Catatan Reopen

Jika kelak butuh *reopen*, **WAJIB** dibuat aksi/status eksplisit baru (mis. `OPENED_AGAIN` dengan audit tersendiri). **DILARANG** mengubah tiket `Resolved` secara diam-diam.

---

## 4. Transaksi ACID & Audit Trail Atomik

### 4.1 Aturan Transaksi

- Setiap operasi yang **mengubah status tiket** **WAJIB** membungkus **update tiket + insert audit log** dalam **satu transaksi database**.
- **DILARANG** menulis audit secara *fire-and-forget*, async terpisah, atau setelah `COMMIT`.
- Jika salah satu langkah gagal (termasuk insert audit), **WAJIB** `ROLLBACK` seluruh transaksi.
- **DILARANG** menelan error DB; lempar agar transaksi rollback.

### 4.2 Isi Audit Log (WAJIB lengkap)

| Field | Wajib | Keterangan |
| --- | :---: | --- |
| `ticket_id` | ✅ | Tiket yang berubah. |
| `actor_id` | ✅ | Siapa yang melakukan aksi. |
| `action` | ✅ | `CREATE`/`CLAIM`/`RESOLVE`/`UPDATE_NOTE`. |
| `old_status` | ✅* | Status sebelum (null untuk CREATE). |
| `new_status` | ✅ | Status sesudah. |
| `created_at` | ✅ | Waktu UTC (default `NOW()`). |

### 4.3 Pola Wajib (satu transaksi)

```ts
return db.transaction(async (tx) => {
  const ticket = await tx.ticketRepo.findById(ticketId);
  if (!ticket) throw new AppError('NOT_FOUND', 404);

  assertCanTransition(ticket.status, 'Resolved');
  if (ticket.version !== expectedVersion) {
    throw new AppError('VERSION_CONFLICT', 409);
  }

  const affected = await tx.ticketRepo.updateStatus({
    id: ticketId, newStatus: 'Resolved',
    expectedVersion, resolvedAt: new Date(),
  });
  if (affected !== 1) throw new AppError('VERSION_CONFLICT', 409);

  await tx.auditRepo.insert({              // GAGAL → transaksi rollback otomatis
    ticketId, actorId, action: 'RESOLVE',
    oldStatus: ticket.status, newStatus: 'Resolved',
  });
});
```

### 4.4 Audit Append-Only

- **DILARANG** `UPDATE`/`DELETE` pada `ticket_audit_logs` dari aplikasi.
- Lindungi dengan trigger DB (lihat `ARCHITECTURE.md` §6.4).
- Audit **DILARANG** diedit untuk "merapikan" riwayat.

### 4.5 Rollback Terbukti

- **WAJIB** ada test yang mensimulasikan kegagalan insert audit dan membuktikan status/`version` **tidak berubah**.

---

## 5. Optimistic Locking & HTTP 409 Conflict

### 5.1 Kolom `version`

- Tabel `tickets` **WAJIB** punya `version INTEGER NOT NULL DEFAULT 1`.
- Setiap update **WAJIB** menaikkan versi: `version = version + 1`.
- `version` **DILARANG** diubah klien menjadi nilai sembarang; klien hanya **mengirim versi yang dibacanya**.

### 5.2 Kewajiban Klien

- **WAJIB** mengirim `version` pada setiap request update (claim/resolve/note).
- Tanpa `version` → **HTTP 400 `VALIDATION_ERROR`**.

### 5.3 Kewajiban Server

- **WAJIB** memakai klausa atomik:

```sql
UPDATE tickets
SET status = :new_status,
    assigned_to = :assigned_to,
    updated_at = NOW(),
    resolved_at = :resolved_at,
    version = version + 1
WHERE id = :id
  AND version = :expected_version;
```

- Jika `rows_affected = 0` → **ROLLBACK** → **HTTP 409**.
- **DILARANG** melakukan `SELECT` lalu `UPDATE` tanpa klausa `version` (rawan *race condition*).
- **DILARANG** menimpa perubahan pihak lain diam-diam (*last-write-wins*).

### 5.4 Respons 409

```json
{
  "error": "VERSION_CONFLICT",
  "message": "Tiket telah diubah pengguna lain. Muat ulang data lalu coba lagi.",
  "expected_version": 2,
  "current_version": 3
}
```

- **WAJIB** menyertakan `current_version` agar klien bisa *refresh*.
- **DILARANG** retry otomatis dengan `version` lama di server; retry adalah keputusan klien setelah memuat ulang.

### 5.5 Jaminan

- Dari N update bersamaan pada `version` yang sama, **tepat satu** berhasil; sisanya `409`.
- **Tidak boleh** ada *lost update*: perubahan yang kalah **tidak** tersimpan.

---

## 6. Aturan Error Handling

### 6.1 Status Code

| HTTP | Kode | Kapan |
| --- | --- | --- |
| `200` | — | Update berhasil. |
| `201` | — | Tiket berhasil dibuat. |
| `400` | `VALIDATION_ERROR` | Payload tidak valid / `version` hilang. |
| `401` | `UNAUTHORIZED` | Token tidak ada/invalid. |
| `403` | `FORBIDDEN` | Role tidak berhak. |
| `404` | `NOT_FOUND` | Tiket tidak ditemukan. |
| `409` | `VERSION_CONFLICT` | Versi kadaluarsa. |
| `422` | `INVALID_STATE_TRANSITION` | Transisi status ilegal. |
| `500` | `INTERNAL_ERROR` | Gagal tak terduga (mis. audit gagal → rollback). |

### 6.2 Bentuk Error Konsisten

Semua error **WAJIB** memakai envelope seragam:

```json
{
  "error": "KODE_ERROR",
  "message": "Pesan yang dapat dibaca pengguna.",
  "request_id": "req_abc123"
}
```

### 6.3 Prinsip

- **WAJIB** satu *global error handler* (middleware) — jangan menulis `try/catch` berulang di setiap controller.
- **DILARANG** membocorkan detail internal (stack trace, SQL, password) ke klien. Log detail di server dengan `request_id`.
- **DILARANG** mengembalikan `200` untuk operasi yang gagal.
- Bedakan **error domain** (`AppError` dengan kode & status) dari error tak terduga.
- **WAJIB** logging terstruktur (level, `request_id`, `actor_id`, `ticket_id`) tanpa data sensitif.
- Error konsistensi data (mis. audit gagal) **WAJIB** memicu rollback dan **HTTP 500**.

### 6.4 Idempotensi & Retry

- Transisi yang sudah tidak valid (mis. resolve tiket `Resolved`) **DILARANG** dianggap sukses diam-diam; kembalikan `422`.
- Klien **DILARANG** retry buta pada `409`; wajib memuat ulang `version` dulu.

---

## 7. Validasi & Otorisasi

- **WAJIB** validasi payload di server (skema) — input klien tidak dipercaya.
- Field wajib create: `title`, `description`, `category`, `urgency`.
- Field wajib update: `version`.
- Enum divalidasi ketat (`category`, `urgency`, `status`).
- **WAJIB** otorisasi berbasis role:
  - Reporter hanya tiket miliknya, tidak boleh klaim/resolve.
  - Teknisi/Admin boleh klaim/resolve; audit sesuai kepemilikan (Teknisi) atau global (Admin).
- **DILARANG** mengandalkan penyembunyian tombol di UI sebagai proteksi — server tetap memeriksa.
- **DILARANG** mempercayai `actor_id` dari body; ambil dari token.

---

## 8. Aturan SLA

- **WAJIB** `sla_due_at = created_at + SLA_HOURS[urgency]` (HIGH 4, MEDIUM 24, LOW 48 jam).
- Perhitungan status SLA **WAJIB di server**; klien hanya menampilkan.
- Ambang **At Risk = 25%** sisa waktu, dikonfigurasi sebagai konstanta.
- `Breached` bila `now > sla_due_at` dan belum `Resolved`.
- Untuk tiket `Resolved`: `Met` jika `resolved_at ≤ sla_due_at`, selain itu `Breached`.
- **WAJIB** UTC di seluruh sistem.
- **DILARANG** menaruh logika keputusan SLA hanya di frontend.

---

## 9. Aturan Pengujian

- **WAJIB** test otomatis untuk: state machine, SLA, optimistic locking, audit atomik.
- **WAJIB** test konkurensi: kirim ≥2 update paralel dengan `version` sama → tepat satu `200`, sisanya `409`.

```ts
const [a, b] = await Promise.all([
  api.claim(ticketId, { version: 2 }, tokenA),
  api.claim(ticketId, { version: 2 }, tokenB),
]);
const codes = [a.status, b.status].sort();
expect(codes).toEqual([200, 409]);
// pastikan version hanya naik 1 dan hanya 1 audit log baru
```

- **WAJIB** test rollback: mock insert audit gagal → status & `version` tidak berubah, respons `500`.
- **WAJIB** test transisi ilegal: `Open → Resolved` → `422`, tanpa audit baru.
- **DILARANG** menandai tugas selesai tanpa test yang lulus.

---

## 10. Checklist Do / Don't

### ✅ WAJIB (Do)

- [ ] Validasi state machine di server sebelum update.
- [ ] Bungkus update status + insert audit dalam **satu transaksi ACID**.
- [ ] Naikkan `version` pada setiap update dan pakai `WHERE id = ? AND version = ?`.
- [ ] Kembalikan **409** saat `rows_affected = 0`.
- [ ] Rollback penuh jika audit gagal; kembalikan **500**.
- [ ] Audit log append-only dan lengkap (aktor, aksi, status lama/baru, waktu).
- [ ] Hitung SLA di server dengan UTC dan konstanta terpusat.
- [ ] Global error handler + envelope error konsisten.
- [ ] Test konkurensi & rollback otomatis.

### ❌ DILARANG (Don't)

- [ ] ❌ `Open → Resolved` atau transisi keluar dari `Resolved`.
- [ ] ❌ Menulis audit di luar transaksi (async/fire-and-forget).
- [ ] ❌ `UPDATE` tanpa klausa `version` (last-write-wins / lost update).
- [ ] ❌ Melempar `200` untuk operasi yang gagal.
- [ ] ❌ Membocorkan stack trace/SQL ke klien.
- [ ] ❌ Menaruh business logic di Controller/UI.
- [ ] ❌ Mengubah/menghapus baris `ticket_audit_logs`.
- [ ] ❌ Mengandalkan validasi klien sebagai proteksi tunggal.
- [ ] ❌ Mengubah `actor_id` dari body request.

---

## Referensi

- [`REQUIREMENTS.md`](./REQUIREMENTS.md)
- [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- [`TASKS.md`](./TASKS.md)
