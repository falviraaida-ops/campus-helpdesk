# Campus Helpdesk — Client SPA

Frontend SPA (Tier 1) untuk Campus Helpdesk System. Dibuat dengan React + Vite + TypeScript dan hanya berkomunikasi dengan REST API backend melalui JSON.

## Fitur

- Mode **Pelapor**: form pembuatan tiket (`title`, `category`, `location`, `description`, `urgency`, `reporterName`) dan daftar tiket dengan status serta indikator SLA dari server.
- Mode **Teknisi/Admin**: identitas teknisi (`actor_id` + nama), daftar tiket, aksi **Claim** (`Open → In Progress`) dan **Resolve** (`In Progress → Resolved`) yang selalu mengirim `version` terbaru.
- Penanganan **409 VERSION_CONFLICT**: notifikasi jelas + data dimuat ulang otomatis dan tombol muat ulang manual.
- Penanganan **422 INVALID_STATE_TRANSITION**: pesan bisnis ditampilkan tanpa mengubah state tampilan.
- Tombol transisi dinonaktifkan untuk tiket **Resolved**.
- Modal detail tiket dengan **Audit Trail** kronologis dari `GET /api/tickets/:id/audit-logs`.

## Menjalankan

Butuh dua terminal. Jalankan backend lebih dulu, lalu frontend.

### Terminal 1 — Backend

```powershell
cd server
npm install
npm start
```

API berjalan di `http://localhost:3000/api` (health check: `http://localhost:3000/health`).

### Terminal 2 — Frontend

```powershell
cd client
npm install
npm run dev
```

Buka `http://localhost:5173` (atau `http://127.0.0.1:5173`).

Saat dev, frontend memanggil `/api` pada origin yang sama dan **Vite mem-proxy** ke `http://127.0.0.1:3000` (lihat `vite.config.ts`). Ini menghindari perbedaan origin/IPv4-IPv6 antara `localhost` dan `127.0.0.1`. Bila backend berjalan di alamat lain, ubah `API_PROXY_TARGET` di `vite.config.ts`, atau lewati proxy dengan membuat `client/.env.local`:

```text
VITE_API_BASE_URL=http://127.0.0.1:3000/api
```

## CORS

Backend tetap mengizinkan origin SPA secara eksplisit (CORS tidak dinonaktifkan). Default:

```text
http://localhost:5173,http://127.0.0.1:5173,http://[::1]:5173
```

Override melalui environment `CORS_ORIGINS` (dipisahkan koma) di server, misalnya:

```powershell
$env:CORS_ORIGINS="http://localhost:5173,http://localhost:4173"; npm start
```

## Build produksi

```powershell
cd client
npm run build
npm run preview
```

Preview default berjalan di `http://localhost:4173`; tambahkan origin tersebut ke `CORS_ORIGINS` server bila diperlukan.
