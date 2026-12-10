# Panduan Demo Web Rekap FRS — untuk Sidang PKL

## 1. Pembuka (±1 menit) — Masalah & Solusi

> "Rekap pengisian FRS mahasiswa sebelumnya dikerjakan **manual di Excel**:
> data dikumpulkan per kelas, dihitung sendiri, lalu dikirim bolak-balik
> lewat WhatsApp. Akibatnya: angka total sering tidak akurat, banyak versi
> file, perubahan status tidak langsung terlihat, dan prosesnya lama.
>
> Saya membangun **web dashboard Rekap FRS** yang menggantikan alur tersebut:
> data mahasiswa disimpan di satu database, semua angka **dihitung
> real-time**, dan petugas cukup menandai status FRS dari satu halaman."

**Kalimat kunci:** "Semua angka di layar ini bukan ketik manual — dihitung
langsung dari data."

---

## 2. Alur Demo (klik sambil menjelaskan, ±7 menit)

### Langkah 1 — Dashboard (`/`)
- Tunjukkan 4 kartu statistik: **Total mahasiswa, Sudah isi FRS, Belum,
  Persentase** → "ini real-time, bukan hasil copy-paste."
- Tunjukkan **tabel rekap per kelas** (18 kelompok kelas): jumlah, sudah,
  belum, bar persentase per kelas, dan baris TOTAL.
- Kalimat: "Rekap TOTAL **tidak disimpan sebagai tabel terpisah** — selalu
  dihitung ulang dengan GROUP BY tahun & kelas setiap halaman dibuka, jadi
  tidak pernah basi."

### Langkah 2 — Cari Mahasiswa
- Ketik NIM (contoh: `D112311002`) atau sebagian nama di kolom pencarian.
- "Satu mahasiswa langsung kelihatan status FRS-nya: Sudah/Belum."

### Langkah 3 — Kode Akses (demo KEAMANAN)
- Klik tombol **Tandai Sudah Mengisi FRS** → masukkan NIM → kalau sesi
  belum ada, dialog **Kode Akses** muncul.
- **Demo dramatis:** sengaja masukkan kode salah dulu → muncul
  **"Kode akses salah"** → baru masukkan kode benar (`frs-dev-2026`).
- Kalimat: "Aksi yang mengubah data (tandai, tambah, hapus, import)
  divalidasi **di server**, bukan cuma disembunyikan di layar. Melihat data
  bebas, mengubah data harus kode."

### Langkah 4 — Tandai FRS (`/mark`)
- Masukkan NIM mahasiswa yang statusnya **Belum** → Enter.
- Tunjukkan hasil: nama + kelas + badge berubah jadi **Sudah**.
- Buka dashboard → angka "Sudah" bertambah, "Belum" berkurang.
- Kalimat: "Perubahan langsung terlihat di rekap — ini keunggulan dibanding
  file Excel yang harus dihitung ulang manual."
- *(Opsional)* Tandai juga NIM yang tidak ada → pesan
  **"Data FRS tidak ada"** + tombol lanjut ke form tambah.

### Langkah 5 — Tambah Data (`/add`)
- Isi NIM baru (format `D1` + 8 digit) → **Tahun otomatis terisi** dari NIM
  ("20xx") → pilih kelas dari dropdown → simpan.
- Tunjukkan data baru muncul di dashboard.
- *(Opsional)* Tambah NIM yang sudah ada → ditolak:
  **"NIM ini sudah terdaftar di kelas ..."** → "ini mencegah data ganda."

### Langkah 6 — Hapus Data (fitur tambahan)
- Di dashboard, cari mahasiswa → kolom Aksi → tombol **Hapus**.
- Tunjukkan **dialog konfirmasi** yang menampilkan NIM/nama/kelas:
  "tidak ada hapus tanpa konfirmasi" → klik "Ya, hapus" → kode akses →
  baris hilang, angka rekap otomatis berkurang.

### Langkah 7 — Import Excel (`/api/import`)
- Klik **Import Excel** → pilih file rekap lama (`.xlsx`).
- Hasil: **diproses / insert baru / update / baris dilewati + alasannya**.
- Kalimat: "File lama tetap bisa dipakai — parser membaca **per blok kelas**,
  baris header dan baris TOTAL dilewati, dan NIM yang sudah ada
  **di-upsert** (diperbarui, tidak diduplikasi). Sheet TOTAL dan
  IF-MENGULANG otomatis dilewati."

### Langkah 8 — Export Excel (`/api/export`)
- Klik **Export Excel** → buka file hasilnya.
- Tunjukkan: **1 sheet per tahun angkatan** (2023–2027), per blok kelas
  mirip format file asli, dan **sheet TOTAL** dengan label kelas
  (`IF 2025-A`, `IF 2024-K`, dst).
- Kalimat: "Sheet-nya dibuat **dinamis dari data di database**, bukan
  template mati — kalau ada angkatan baru, otomatis ikut."

### Penutup demo
> "Jadi alurnya: **Import file lama → pantau rekap real-time → tandai
> status → export untuk pelaporan.** Semua dari satu halaman, tanpa Excel
> bolak-balik."

---

## 3. Daftar Fitur (ringkas, untuk disebut saat ditanya "apa saja fiturnya")

| No | Fitur | Halaman/Endpoint |
|----|-------|------------------|
| 1 | Dashboard rekap real-time (statistik + tabel per kelas) | `/` |
| 2 | Pencarian mahasiswa (NIM/nama) | `/` + `GET /api/students` |
| 3 | Tandai sudah mengisi FRS | `/mark` + `POST /api/mark-frs` |
| 4 | Tambah mahasiswa baru (validasi NIM, cek duplikat) | `/add` + `POST /api/students` |
| 5 | Hapus mahasiswa (konfirmasi + kode akses) | `DELETE /api/students/:nim` |
| 6 | Import Excel lama (parsing defensif per blok, upsert) | `POST /api/import` |
| 7 | Export Excel dinamis (sheet per tahun + TOTAL) | `GET /api/export` |
| 8 | Kode akses untuk semua aksi tulis (sesi 12 jam) | `/api/verify-code` |

---

## 4. Teknologi (kalau penguji menanyakan stack)

- **Next.js 15 (App Router) + TypeScript** — framework utama, satu codebase
  untuk halaman + API.
- **Tailwind CSS + shadcn/ui** — tampilan dashboard gelap (black/green),
  komponen tombol/dialog/tabel siap pakai.
- **Supabase (PostgreSQL)** — basis data produksi; saat ini masih mode
  penyimpanan lokal (in-memory) karena kunci Supabase belum diisi —
  tinggal isi `.env` untuk langsung pindah tanpa ubah kode.
- **exceljs** — membaca file Excel saat import & menulis file export.
- **Cookie HttpOnly + HMAC (SESSION_SECRET)** — sesi kode akses 12 jam,
  token ditandatangani server, tidak bisa dipalsukan dari browser.
- Deploy: siap di **Vercel** (tinggal push repo + isi environment variables).

---

## 5. Konsep Nilai Plus (sebutkan ini untuk menonjolkan kedalaman)

1. **Keamanan server-side** — validasi kode akses dilakukan di server untuk
   setiap request tulis; cookie HttpOnly tidak bisa dibaca JavaScript
   halaman; pesan error sengaja hanya "Kode akses salah" (tanpa petunjuk).
2. **Rekap selalu real-time** — tidak ada tabel TOTAL tersimpan; semua
   agregasi `GROUP BY tahun_angkatan, kelas`, sehingga tidak ada masalah
   data sinkronisasi yang basi.
3. **Parser Excel defensif** — mengenali blok kelas dari baris "Semester",
   header "NO./NIM", berhenti saat NIM tidak cocok pola → aman untuk file
   berformat acak sekalipun; baris "Jumlah Mhs" otomatis dilewati.
4. **Upsert berbasis NIM** — NIM sebagai kunci unik: import ulang tidak
   pernah membuat data ganda, justru memperbarui data lama.
5. **Tahun angkatan diturunkan dari NIM** (`D1` + 8 digit → "20xx"), bukan
   dari teks bebas → menghilangkan salah ketik tahun.
6. **Dua mode backend** — kode lapisan data abstrak: Supabase atau lokal;
   otomatis memilih berdasarkan isi `.env` (poin: siap produksi & mudah
   didemokan tanpa internet).

---

## 6. Pertanyaan Umum Penguita + Jawaban

**Q: Kenapa tidak pakai login, hanya kode akses?**
> Karena ini tool internal dengan 1–3 operator yang saling kenal. Kode akses
> sudah divalidasi di server dan sesinya 12 jam — cukup aman tanpa kerumitan
> akun, lupa password, dan tabel user. Kalau nanti butuh akun per orang,
> arsitekturnya tinggal ditambah (tidak perlu dibongkar).

**Q: Kalau kode aksesnya bocor?**
> Cukup ganti nilai `EDIT_ACCESS_CODE` di environment variable — tidak ada
> kode yang di-hardcode di program.

**Q: Data disimpan di mana?**
> Rencananya Supabase (PostgreSQL) lewat environment variable. Untuk demo
> ini masih penyimpanan lokal di server — begitu kunci Supabase diisi,
> aplikasi langsung memakai database tanpa mengubah kode.

**Q: Bagaimana kalau data mahasiswa banyak (ribuan)?**
> Pencarian memakai filter di database dengan batas hasil (limit), NIM
> berindex sebagai kunci unik, dan import diproses per batch 200 baris.

**Q: Kenapa pakai Next.js?**
> Satu framework untuk halaman dan API route, cocok untuk dashboard yang
> butuh server-side validation, dan mudah di-deploy ke Vercel.

**Q: Apa bedanya dengan Excel?**
> Excel: angka dihitung manual, banyak versi file, tidak ada kontrol akses.
> Web ini: satu sumber data, angka real-time, aksi dilindungi kode akses,
> dan riwayat file lama tetap bisa di-import/di-export.

**Q: Kenapa baris "Jumlah Mhs" dan sheet TOTAL tidak di-import?**
> Karena itu baris/sheet hasil hitung ulang, bukan data mahasiswa — kalau
> ikut di-import, angkanya jadi dobel dan tidak konsisten dengan hitungan
> real-time aplikasi.

**Q: Kalau NIM sama di dua kelas bagaimana?**
> NIM adalah kunci unik. Saat import, NIM yang sudah ada diperbarui
> (kelasnya bisa diganti sesuai file terbaru), bukan ditambah dua kali.

---

## 7. Checklist Sebelum Sidang

- [ ] `npm run build` sukses (biarkan saya yang build kalau ragu).
- [ ] Server jalan: `npx next start -p 3000` → buka `http://localhost:3000`.
- [ ] **Import data referensi dulu** (file Excel rekap) — mode lokal
      menghapus data saat server berhenti, jadi wajib import ulang setelah
      restart.
- [ ] Catat kode akses: **`frs-dev-2026`**.
- [ ] Siapkan 1 NIM contoh yang statusnya **Belum** untuk demo Tandai.
- [ ] Siapkan 1 NIM baru untuk demo Tambah Data.
- [ ] Siapkan file Excel contoh untuk demo Import.
- [ ] Tutup tab browser lain; buka hanya `localhost:3000`.
- [ ] Cadangan kalau laptop mati: foto/screenshot dashboard sebagai
      materi pendukung.
