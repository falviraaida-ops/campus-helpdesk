# SINGA — Sistem Informasi Pengaduan

Implementasi **Tema 4 — Helpdesk & Pengaduan Layanan** dengan arsitektur **3-Tier**:

- **Tier 1 — Frontend:** SPA React + Vite + TypeScript di `client/`.
- **Tier 2 — Backend:** REST API Express dengan pola MVC di `server/`.
- **Tier 3 — Database:** SQLite melalui `better-sqlite3` di `server/data/`.

Dokumen acuan:

- [`REQUIREMENTS.md`](./REQUIREMENTS.md) — kebutuhan, aktor, state machine, SLA, dan acceptance criteria.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — desain arsitektur 3-Tier, kontrak API, dan skema data.
- [`RULES.md`](./RULES.md) — aturan normatif implementasi (MVC, transaksi ACID, optimistic locking, error handling).
- [`TASKS.md`](./TASKS.md) — checklist implementasi bertahap.

> **Catatan implementasi aktif:** dokumen arsitektur memakai referensi PostgreSQL + TypeScript, sedangkan implementasi yang berjalan di repo ini memakai **SQLite (`better-sqlite3`)** dan Express JavaScript/Node.js. Autentikasi memakai **JWT** dengan password di-hash (**bcrypt**). Identitas aktor audit diambil dari token yang diverifikasi server — bukan dari `actorName`/`actorId` yang dikirim browser.

---

## Status Implementasi SINGA

- Registrasi mandiri mahasiswa (selalu `REPORTER`), login dengan email atau NIM, profil, dan ganti password.
- Identitas pelapor diambil dari akun JWT; frontend tidak dapat mengirim nama/NIM/email pelapor.
- Verifikasi admin: tiket baru `PENDING`, admin menerima/menolak dengan alasan, tiket `REJECTED` tidak masuk antrean teknisi.
- Kategori dinamis dengan aturan fasilitas fisik + wajib foto; lampiran JPG/JPEG/PNG/PDF maksimal 5 MB.
- Prioritas `LOW`/`MEDIUM`/`HIGH`/`URGENT` dan SLA configurable; monitor SLA berjalan di server.
- Komentar (termasuk catatan internal), lampiran susulan, rating pelapor, notifikasi, laporan/ekspor CSV, dan pengaturan admin.
- Penugasan teknisi, ubah prioritas, optimistic locking `version`, serta audit trail append-only.

Dokumen `REQUIREMENTS.md`, `ARCHITECTURE.md`, dan `TASKS.md` tetap memuat desain awal; implementasi berjalan mencakup fitur SINGA di atas.

---

## Fitur Utama & Integritas Data

- **Pemantauan SLA:** batas waktu dihitung server berdasarkan prioritas — `URGENT` 2 jam, `HIGH` 4 jam, `MEDIUM` 24 jam, `LOW` 48 jam, dan dapat diubah admin. Status SLA (`On Track`, `At Risk`, `Breached`, `Met`) ditampilkan dari respons API, bukan dihitung final di klien.
- **State machine ketat:** hanya `Open → In Progress` (CLAIM) dan `In Progress → Resolved` (RESOLVE) yang legal. Transisi ilegal seperti `Open → Resolved` atau perubahan dari `Resolved` ditolak dengan **HTTP 422 `INVALID_STATE_TRANSITION`** tanpa mengubah data.
- **Optimistic locking:** setiap tiket memiliki kolom `version`. Update memakai klausa `WHERE id = ? AND version = ?`; versi basi menghasilkan **HTTP 409 `VERSION_CONFLICT`** beserta `current_version` agar klien memuat ulang data terbaru.
- **Transaksi ACID & audit trail atomik:** update status tiket dan insert audit log dilakukan dalam **satu transaksi database**. Jika insert audit gagal, seluruh perubahan di-rollback dan API mengembalikan **HTTP 500**. Tabel audit bersifat **append-only** (UPDATE/DELETE ditolak trigger database).

---

## Autentikasi & Otorisasi

- **Login:** `POST /api/auth/login` dengan `{ identifier, password }`, di mana `identifier` adalah email atau NIM → `{ data: { token, user } }`.
- **Registrasi:** `POST /api/auth/register` selalu membuat akun `REPORTER`.
- **Profil:** `PATCH /api/auth/profile` dan `POST /api/auth/change-password` memakai identitas dari token.
- **Profil sesi:** `GET /api/auth/me` (butuh header `Authorization: Bearer <token>`).
- **Logout:** `POST /api/auth/logout`. JWT bersifat *stateless*, sehingga logout menghapus token di klien; server tidak menyimpan sesi.
- Password disimpan sebagai hash **bcrypt** (`password_hash`), tidak pernah plaintext.
- Secret JWT dibaca dari environment `JWT_SECRET` (lihat `server/.env.example`). Di mode `production`, server menolak start bila `JWT_SECRET` kosong.
- Aktor audit (`audit_logs.actor_id`, `tickets.created_by`, `tickets.assigned_to`) selalu berasal dari **token terverifikasi**.

### Peran & hak akses

| Aksi | Reporter | Technician | Admin |
| --- | :---: | :---: | :---: |
| Registrasi mandiri / profil | Ya (miliknya) | Tidak | Tidak |
| Buat tiket | Ya (miliknya) | Ya | Ya |
| Lihat tiket sendiri | Ya | Ya | Ya |
| Lihat seluruh tiket | Tidak | Ya | Ya |
| Verifikasi tiket | Tidak | Tidak | Ya |
| Klaim / resolve tiket | Tidak | Ya | Ya |
| Assign teknisi / ubah prioritas | Tidak | Prioritas tiket sendiri | Ya |
| Komentar publik / internal | Publik | Ya | Ya |
| Lampiran | Miliknya | Ya | Ya |
| Rating | Tiket resolved miliknya | Tidak | Tidak |
| Notifikasi | Ya | Ya | Ya |
| Lihat audit trail | Tidak | Tiket yang ditangani | Semua |
| Kategori / pengguna / SLA | Tidak | Tidak | Ya |

Akses tanpa token → **401 `UNAUTHORIZED`**. Role terlarang → **403 `FORBIDDEN`**.

### Akun demo hasil seed

Jalankan `npm run seed` di folder `server` untuk membuat akun berikut (password di-hash saat seeding). **Hanya untuk demo, bukan kredensial produksi.**

| Role | Email | NIM | Password |
| --- | --- | --- | --- |
| Reporter | `pelapor@campus.test` | `20260001` | `Pelapor#2026` |
| Technician | `teknisi@campus.test` | - | `Teknisi#2026` |
| Admin | `admin@campus.test` | - | `Admin#2026` |

Login dapat memakai email atau NIM (khusus reporter).

---

## Menjalankan Server + Client

Gunakan dua terminal terpisah. Jalankan backend terlebih dahulu, lalu frontend.

### Terminal 1 — Backend

```powershell
cd server
npm install
Copy-Item .env.example .env
npm run seed
npm start
```

Sesuaikan `JWT_SECRET` di `server/.env` sebelum dipakai di luar demo. `npm run seed` bersifat idempoten: membuat akun demo (dan contoh tiket bila belum ada) tanpa menghapus data tiket yang sudah ada.

Backend berjalan di `http://localhost:3000` dengan API di `http://localhost:3000/api` dan health check di `http://localhost:3000/health`.

### Terminal 2 — Frontend

```powershell
cd client
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173` (atau `http://127.0.0.1:5173`).

Saat dev, frontend memanggil `/api` same-origin dan **Vite mem-proxy** ke `http://127.0.0.1:3000`, sehingga tidak ada perbedaan host/IPv4-IPv6 yang memicu blokir CORS. Jika API berada di alamat lain, ubah target proxy di `client/vite.config.ts` atau bypass proxy lewat `client/.env.local`:

```text
VITE_API_BASE_URL=http://127.0.0.1:3000/api
```

---

## CORS

Backend tetap mengizinkan origin SPA secara eksplisit melalui environment `CORS_ORIGINS` (CORS tidak dinonaktifkan). Nilai default:

```text
http://localhost:5173,http://127.0.0.1:5173,http://[::1]:5173
```

Contoh override di PowerShell (misalnya untuk menambahkan port preview Vite):

```powershell
cd server
$env:CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173,http://[::1]:5173,http://localhost:4173"
npm start
```

---

## Panduan Singkat Uji Konflik Versi (409)

1. Pastikan ada tiket berstatus **Open** dengan `version` = 1.
2. Buka tiket yang sama di **dua tab browser** (keduanya masih memegang `version` = 1).
3. Di **tab 1**, klik **Claim**. Tiket berubah menjadi **In Progress** dan `version` menjadi 2.
4. Di **tab 2**, klik **Claim** lagi dengan `version` lama (1).
5. API menolak dengan **HTTP 409 `VERSION_CONFLICT`**; UI menampilkan notifikasi bahwa tiket telah diubah pengguna lain, lalu memuat ulang data terbaru. Aksi yang kalah tidak boleh tersimpan (*no lost update*).

---

## Test & Build

Menjalankan test backend:

```powershell
cd server
npm test
```

Test suite mencakup: registrasi dan login email/NIM, token tidak valid, akses tanpa token (`401`), role terlarang (`403`), kepemilikan tiket reporter, verifikasi admin, transisi ilegal (`422`), optimistic locking (`409`), rollback audit (`500`), audit append-only, unggah/download lampiran, komentar, rating, dan notifikasi.

Membangun frontend untuk produksi:

```powershell
cd client
npm run build
```

Opsional, menjalankan hasil build frontend:

```powershell
cd client
npm run preview
```

Jika memakai `npm run preview` (default `http://localhost:4173`), tambahkan origin tersebut ke `CORS_ORIGINS` server.
