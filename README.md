# Rekap FRS — Teknik Informatika

Web app full-stack untuk mengelola rekap status pengisian FRS (Formulir Rencana
Studi) mahasiswa Program Studi Teknik Informatika, menggantikan proses manual
lewat Excel. Semester Ganjil 2026/2027.

- **Baca data (dashboard, rekap, pencarian)**: terbuka untuk siapa saja.
- **Aksi tulis** (tandai sudah isi FRS, tambah mahasiswa, import Excel):
  wajib kode akses yang divalidasi di server.

## Stack

| Bagian | Teknologi |
| --- | --- |
| Framework | Next.js 15 (App Router) + TypeScript |
| UI | shadcn/ui + Tailwind CSS 4, tema tunggal hitam–hijau (gelap) |
| Database | Supabase (PostgreSQL) via `@supabase/supabase-js` |
| Excel | `exceljs` untuk export maupun import |
| Deploy | Siap Vercel (semua state permanen di Supabase) |

Tidak ada dependency Python di proyek ini.

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>.

Untuk uji coba tanpa Supabase, isi dulu kode akses di `.env.local`
(bawaan lokal: `frs-dev-2026`). Selama variabel Supabase masih kosong,
aplikasi otomatis memakai **penyimpanan lokal (in-memory)** — semua fitur
(import, tandai FRS, tambah data, export) tetap jalan, tetapi data hilang saat
proses server berhenti. Baris "Sumber data" di dashboard menampilkan mode yang
sedang aktif.

## Environment variables

Salin `.env.example` menjadi `.env.local` lalu isi:

| Variabel | Isi dari | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | URL project (aman terekspos ke browser) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | idem | Anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | idem | **Server-only.** Jangan diberi prefix `NEXT_PUBLIC_` |
| `EDIT_ACCESS_CODE` | buat sendiri | Kode akses semua aksi tulis. Jangan di-hardcode di source |
| `SESSION_SECRET` | buat sendiri | Penanda tanda tangan cookie sesi edit |

Generate `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Jika `EDIT_ACCESS_CODE` belum diisi, semua aksi tulis ditolak dan server
memberi pesan bahwa kode akses belum diatur (tidak ada kode yang bisa ditebak).

## Setup Supabase

1. Buat project baru di <https://supabase.com/dashboard>.
2. Buka **SQL Editor**, jalankan seluruh isi [`supabase/schema.sql`](supabase/schema.sql)
   (tabel `students`, index, trigger `updated_at`, function `frs_summary`,
   dan policy baca publik).
3. Ambil 3 kunci dari **Project Settings → API** lalu isi di `.env.local`.
4. Restart `npm run dev`. Baris "Sumber data" di dashboard berubah menjadi
   `Supabase (PostgreSQL)`.

Rekap TOTAL **tidak** disimpan sebagai tabel terpisah — selalu dihitung lewat
`GROUP BY tahun_angkatan, kelas` (function `frs_summary`) setiap dibutuhkan,
sehingga selalu real-time dan tidak perlu sinkronisasi manual.

## Fitur

### Dashboard (`/`)
- Ringkasan cepat: total mahasiswa, sudah isi FRS, belum, persentase.
- Tabel rekap per kelas (tahun, kelas, jumlah, sudah, belum, persentase),
  diurutkan per tahun lalu nama kelas, dihitung dari data aktual.
- Pencarian mahasiswa berdasarkan NIM/nama (status FRS langsung terlihat),
  dengan tombol **Hapus** per baris + dialog konfirmasi.
- Tombol **Export Excel** (`GET /api/export`) dan **Import Excel**.
- Navigasi ke form Tandai FRS dan Input Data Baru.

### Hapus Data Mahasiswa (`DELETE /api/students/:nim`)
- Tersedia dari tombol **Hapus** pada tabel hasil pencarian di dashboard.
- Selalu ada dialog konfirmasi (menampilkan NIM, nama, kelas) sebelum
  dihapus — tidak ada hapus tanpa konfirmasi.
- Dilindungi kode akses seperti aksi tulis lainnya; NIM divalidasi pola
  `D1` + 8 digit; NIM tidak ditemukan → `404 Data mahasiswa tidak ada`.

### Tandai Sudah Mengisi FRS (`/mark`)
- Satu input NIM, divalidasi di client (`D1` + 8 digit) dan di server.
- NIM ada → status berubah jadi **Sudah**, kelas tidak berubah; ditampilkan
  nama + kelas + badge status.
- NIM tidak ada → pesan persis **"Data FRS tidak ada"** plus tombol lanjut ke
  `/add?nim=...` (NIM ter-prefill otomatis).

### Input Data FRS Baru (`/add`)
- NIM, Nama, Tahun (read-only, hasil parse NIM), Kelas (dropdown dari
  `GET /api/classes?tahun=...`; kalau tahun itu belum punya kelas, tersedia
  input teks bebas), checkbox "Sudah mengisi FRS", KET (REG/KIP).
- NIM sudah ada → ditolak: `NIM ini sudah terdaftar di kelas <kelas>`.

### Import Excel (`POST /api/import`)
- Parsing defensif per blok: deteksi baris `Semester` (label kelas), baris
  header `NO.`/`NIM`, baris data valid selama kolom NIM match pola.
- Sheet `TOTAL`, `IF-MENGULANG`, dan `Data yang belum Kumpul FRS` dilewati.
- `tahun_angkatan` diambil dari NIM, bukan dari nama sheet.
- Upsert berdasarkan NIM (yang sudah ada diperbarui, tidak diduplikasi).
- Ringkasan hasil: diproses / insert baru / update / baris dilewati + alasannya.

### Export Excel (`GET /api/export`)
- 1 sheet per tahun angkatan yang ada di database (tidak hardcode),
  1 blok tabel per kelas dengan format mirip file asli, plus sheet `TOTAL`
  (NO, KELAS, JUMLAH SISWA, JUMLAH ISI FRS, PERSENTASE) memakai label
  `IF <tahun>-<kode>` — kode kelas diturunkan dari nama kelas
  (`SORE` → `K`, `REGULER A` → `A`, dst), **bukan** dengan mencocokkan string
  label sheet lama.
- Nama file: `Rekap_FRS_<tanggal>.xlsx`.

## Kode akses

- Tidak ada sistem login/akun.
- `POST /api/verify-code { code }` membandingkan kode dengan `EDIT_ACCESS_CODE`
  (timing-safe). Jika cocok, server menaruh cookie HttpOnly
  `frs_edit_session` berisi token HMAC (`SESSION_SECRET`) yang berlaku
  **12 jam**.
- `GET /api/verify-code` hanya melapor `verified: true/false` — dipakai client
  supaya dialog kode akses tidak muncul lagi selama sesi berlangsung.
- Setiap route tulis memeriksa cookie tersebut **di server**; memanggil API
  langsung lewat curl/Postman tanpa kode yang benar tetap ditolak (401).
- Pesan untuk kode salah hanya `Kode akses salah` — tanpa petunjuk lain.

## Struktur proyek

```
app/
  layout.tsx                 root layout (tema gelap, font, header, toaster)
  globals.css                CSS variables tema hitam–hijau
  page.tsx                   Dashboard
  mark/page.tsx              Form "Tambahkan Sudah Mengisi FRS"
  add/page.tsx               Form "Input Data FRS Baru"
  api/
    students/route.ts        GET (list/search), POST (tambah manual)
    students/[nim]/route.ts  DELETE (hapus data mahasiswa per NIM)
    students/summary/route.ts GET rekap TOTAL per kelas (real-time)
    mark-frs/route.ts        POST { nim } -> tandai sudah isi FRS
    classes/route.ts         GET daftar kelas unik per tahun_angkatan
    export/route.ts          GET -> generate & return file .xlsx
    import/route.ts          POST (multipart) -> parse & upsert ke DB
    verify-code/route.ts     GET status sesi, POST { code } -> set cookie
components/
  ui/                        komponen shadcn/ui
  site-header.tsx            navigasi antar halaman
  access-code-gate.tsx       dialog + authorizedFetch untuk aksi tulis
lib/
  supabase.ts                client Supabase (server, service role)
  db.ts                      lapisan data: Supabase / fallback lokal in-memory
  nim.ts                     parseTahunFromNim / validasi pola NIM
  excel-export.ts            generate workbook dari data students
  excel-import.ts            parse workbook upload jadi array students
  access-code.ts             buat/validasi token sesi & kode akses
  types.ts                   tipe bersama
supabase/schema.sql          migrasi awal (tabel, trigger, frs_summary, RLS)
```

## Catatan data referensi

File contoh `REKAP FRS GANJIL 2026-2027 - IF.xlsx` berisi **421 baris**
mahasiswa valid di sheet `2023`–`2026` (18 blok kelas, tanpa duplikat NIM).
Baris `Jumlah Mhs` (footer tiap blok) dan sheet `TOTAL`, `IF-MENGULANG`,
`Data yang belum Kumpul FRS` dilewati karena bukan data mahasiswa.
