# IHG Learning Journey Tracker

**Holiday Inn Resort Bali Nusa Dua (`DPSND`) — prefix dokumen `HIR-NDU/LJ`**

Aplikasi demo *Learning Journey* trainee hotel: checklist onboarding dan departemen, tinjauan item oleh Supervisor, permintaan kelulusan, verifikasi HRD, ringkasan AI, tanda tangan akhir General Manager, dan e-sertifikat.

- **Demo online:** <https://uasaihrdihg.vercel.app>
- **Repo:** <https://github.com/nimademiajuana-jpg/uasaihrdihg>
- Seluruh data adalah **dummy/demo**. Jangan masukkan data tamu atau kredensial produksi.

Dibangun untuk **UAS AI in Business — Opsi A**.

---

## 1. Fitur Utama

- **Enam peran:** `trainee`, `probation`, `supervisor`, `hrd_staff`, `hrd`, dan `gm`.
- **Checklist autosave:** perubahan tersimpan otomatis (debounce + flush saat tab disembunyikan atau halaman ditutup) dan ada *exit guard* jika perubahan belum tersimpan.
- **Review berjenjang:** Supervisor menyetujui / meminta revisi / menandai item belum lengkap, lalu mengajukan permintaan kelulusan. Permintaan parsial didukung dan wajib memuat alasan.
- **Verifikasi HRD:** HRD menyetujui permintaan Supervisor, menulis catatan untuk GM, mengelola modul, template/sertifikat, dan akun operasional.
- **AI Auto-Summary:** skor penguasaan 0–100, kekuatan/gap, ringkasan naratif, dan `evidence_refs` ke audit log. HRD dapat melakukan override; sistem tetap bisa jalan dengan engine rule-based.
- **Portal GM yang disederhanakan:** GM hanya melihat ringkasan akhir trainee, catatan HRD, status tanda tangan, dan aksi tanda tangan. Tidak ada menu review, modul, sertifikat, analitik, ekspor, atau manajemen akun untuk GM.
- **Tanda tangan akhir + sertifikat:** setelah HRD menyetujui, GM menandatangani penyelesaian akhir. E-sertifikat dibuat otomatis; HRD kemudian menerbitkannya agar tampil di halaman trainee.
- **Audit dan ekspor:** aksi penting tercatat. Ekspor CSV rekap/audit dan laporan analitik hanya tersedia untuk HRD.
- **Keamanan operasional:** login username + PIN 6 digit, lockout setelah 5 percobaan gagal, sesi JWT HttpOnly, guard di halaman dan API, serta pembatasan akses per properti dan peran.

---

## 2. Alur Bisnis

1. **Trainee / Probation** mengisi checklist onboarding umum dan checklist departemen, termasuk catatan learning journal.
2. **Supervisor Departemen** meninjau setiap item: `approved`, `revision`, atau `incomplete`. Setelah paket selesai atau saat masa training berakhir, Supervisor mengajukan permintaan kelulusan lengkap/parsial ke HRD.
3. **HRD Manager / HRD Staff** membuka **Verifikasi**, meninjau checklist, catatan Supervisor, AI Auto-Summary, dan konteks permintaan parsial. HRD kemudian menyetujui permintaan dan dapat menambahkan **catatan HRD untuk GM**.
4. **General Manager** hanya melihat trainee yang sudah disetujui HRD atau sudah ditandatangani. GM membuka ringkasan akhir + catatan HRD, lalu menekan **Tandatangani Penyelesaian Akhir**. Tindakan GM bersifat satu kali dan tidak dapat diubah dari UI.
5. Saat GM menandatangani, sistem mengunci checklist terkait dan **menerbitkan e-sertifikat**. HRD dapat mengunggah/mempublikasikan sertifikat ke halaman trainee.
6. **Trainee** dapat melihat dan mengunduh sertifikat miliknya setelah dipublikasikan HRD.

---

## 3. Akun Demo

Semua akun seed memakai PIN **`123456`**. Akun demo yang sudah di-seed tidak dipaksa mengganti PIN; akun baru yang dibuat HRD atau PIN yang direset HRD akan ditandai wajib ganti PIN.

### HRD & General Manager

| Peran | Username | Nama | Keterangan |
|---|---|---|---|
| HRD Manager paten | `hrd.dps` | Made Ayu Wulandari | Verifikasi, AI override, akun, modul, template, publikasi sertifikat |
| General Manager | `gm.dps` | I Ketut Mahendra | Hanya ringkasan akhir, catatan HRD, dan tanda tangan |

### Trainee / Probation

| Peran | Username | Nama | Departemen | Kondisi demo |
|---|---|---|---|---|
| Trainee FO | `trainee.a.dps` | Alya Putri | Front Office | 50/50 item, AI 100, ditandatangani GM, sertifikat `HIR-NDU/LJ/2026/0001` |
| Trainee FO | `trainee.b.dps` | Bima Pratama | Front Office | Progres awal; sebagian onboarding & FO sudah ditinjau, ada revisi/draft |
| Trainee F&B Service | `trainee.c.dps` | Citra Lestari | F&B Service | Permintaan parsial terkonfirmasi, AI 70% |
| Trainee HK | `trainee.d.dps` | Dwi Anggraini | Housekeeping | Beberapa revisi berulang; belum ada permintaan kelulusan |
| Trainee FO | `trainee.k.dps` | Komang Aditya | Front Office | Paket parsial + disetujui HRD, AI 86%, **menunggu tanda tangan GM** |
| Trainee F&B Service | `trainee.p.dps` | Putu Indah | F&B Service | Learning journey masih berjalan |

### Supervisor Departemen

| Departemen | Username | Nama |
|---|---|---|
| Front Office | `sup.fo.dps` | Wayan Surya Pratama |
| Information Technology | `sup.it.dps` | Gede Arya Saputra |
| Housekeeping | `sup.hk.dps` | Ni Luh Putu Sari |
| Marketing | `sup.mkt.dps` | Kadek Dwi Permata |
| F&B Product | `sup.fbp.dps` | I Made Agus Setiawan |
| F&B Service | `sup.fbs.dps` | Ni Komang Ayu Lestari |
| Human Resources | `sup.hrd.dps` | Putu Eka Yulianti |
| Finance | `sup.fin.dps` | Ida Bagus Rai Wijaya |

Peran `hrd_staff` didukung oleh sistem dan dapat dibuat melalui manajemen akun HRD, tetapi belum memiliki akun demo khusus.

---

## 4. Menjalankan di Lokal

Prasyarat:

- **Node.js 20.12+** (pengembangan saat ini memakai Node 26), npm.
- Database PostgreSQL — misalnya [Neon](https://neon.tech) (paket gratis cukup untuk demo).

```bash
git clone https://github.com/nimademiajuana-jpg/uasaihrdihg.git
cd uasaihrdihg
npm install

# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Isi `.env`:

```env
DATABASE_URL=postgresql://user:password@host/neondb?sslmode=require
AUTH_SECRET=isi-dengan-string-acak-minimal-32-karakter

# Opsional
DATABASE_POOL_MAX=8
AUTO_SEED=true
AI_API_KEY=
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

Jalankan:

```bash
npm run dev
```

Buka <http://localhost:3000>.

> **Catatan env:** Next.js membaca `.env` dan `.env.local`. Helper `predev`/seed pada repo ini secara eksplisit memuat `.env`, jadi untuk `npm run dev` cara paling sederhana adalah menyimpan `DATABASE_URL` dan `AUTH_SECRET` di `.env`.

### Script

```bash
npm run dev            # Next.js development (predev menjalankan seed jika DB kosong)
npm run build          # Build produksi
npm run start          # Menjalankan build produksi lokal
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm run evaluate:ai    # Evaluasi 5 skenario rule-based AI summary
npm run seed           # Seed hanya jika tabel properties kosong
npm run seed:force     # RESET total database lalu seed ulang (destruktif)
```

---

## 5. Database, Migrasi, dan Data Demo

Aplikasi memakai PostgreSQL via `pg` dengan pool async dan transaksi.

- Schema dibuat otomatis saat query database pertama melalui `SCHEMA_SQL`.
- Migrasi bersifat idempoten (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `DROP COLUMN IF EXISTS`).
- `isSchemaReady()` melakukan pengecekan cepat kolom/wajib migrasi; jika skema lama terdeteksi, aplikasi menjalankan migrasi yang diperlukan.
- Versi ini menyederhanakan penyelesaian akhir menjadi catatan HRD dan tanda tangan GM; kolom serta metadata lama yang tidak lagi dipakai dibersihkan oleh migrasi idempoten.
- Seed otomatis hanya berjalan jika tabel `properties` kosong. **Tidak ada reset otomatis** pada database demo bersama.
- `npm run seed:force` akan drop dan membuat ulang seluruh tabel — jangan dipakai pada database demo bersama kecuali memang ingin reset.

Untuk database Neon bersama, deploy kode baru ke Vercel lalu akses aplikasi; migrasi berjalan otomatis pada request database pertama tanpa menghapus data.

---

## 6. Rute dan Hak Akses

| Rute | Akses | Fungsi |
|---|---|---|
| `/login` | Publik | Login username + PIN |
| `/dashboard` | Semua peran | Dashboard khusus peran; GM hanya melihat penyelesaian akhir |
| `/onboarding` | Trainee/Probation | Checklist onboarding umum |
| `/checklist/[dept]` | Trainee/Probation | Checklist departemen (`fo`, `it`, `hk`, `marketing`, `fb-product`, `fb-service`, `hrd`, `finance`) |
| `/profile` | Trainee/Probation | Profil peserta |
| `/reviews` | Supervisor + HRD | Ruang tinjauan Supervisor; HRD mode baca |
| `/evaluations/[traineeId]` | HRD + GM | Ringkasan AI/checklist, persetujuan HRD, catatan HRD, dan panel tanda tangan GM |
| `/hr/verification` | HRD | Verifikasi permintaan kelulusan, catatan HRD, publikasi sertifikat |
| `/hr/users` | HRD | Manajemen akun operasional |
| `/hr/modules` | HRD | Master modul onboarding + departemen |
| `/hr/certificates` | HRD | Template sertifikat dan daftar sertifikat terbit |
| `/certificates/[id]` | Pemilik sertifikat / HRD | Halaman cetak dan unduh sertifikat |
| `/settings` | Semua peran | Ganti PIN |

Untuk GM, `/evaluations/[traineeId]` hanya dapat diakses bila trainee sudah disetujui HRD atau sudah ditandatangani GM. Trainee lain mengembalikan halaman tidak ditemukan.

### API penting

- `/api/auth/login`, `/api/auth/logout`, `/api/settings/pin`
- `/api/submissions` dan `/api/reviews` — autosave serta tinjauan item Supervisor
- `/api/reviews/confirm` — pengajuan permintaan kelulusan Supervisor
- `/api/evaluations/[traineeId]/verify` — persetujuan/catatan HRD (`HRD_ROLES`)
- `/api/evaluations/[traineeId]/decision` — **tanda tangan akhir GM saja** (`gm`)
- `/api/ai-summary` — pembuatan dan override AI summary (`HRD_ROLES`)
- `/api/export`, `/api/export/analytics` — ekspor CSV/laporan (`HRD_ROLES`)
- `/api/hr/users`, `/api/hr/modules`, `/api/hr/certificate-template` — manajemen HRD
- `/api/certificates/[id]/image` — aset sertifikat, dibatasi untuk pemilik atau HRD

---

## 7. AI Auto-Summary

AI **bukan pengambil keputusan**. Ringkasan hanya menghitung penguasaan dari item yang:

1. `is_checked = true`, dan
2. `approval_status = 'approved'` oleh Supervisor.

Item `submitted`, `revision`, `incomplete`, draft, atau approved tetapi tidak dicentang tetap dihitung belum dikuasai. Konteks permintaan parsial dan masa training berakhir dijelaskan sebagai bahan pertimbangan HRD/GM, tetapi AI tidak menentukan kelulusan atau penyelesaian ketenagakerjaan.

Jika `AI_API_KEY` tidak diisi, sistem memakai engine rule-based (`rule-based-v2`). Evaluasi lokal:

```bash
npm run evaluate:ai
```

Saat ini terdapat **5 skenario** (checklist penuh, status campuran, approved tanpa centang, checklist kosong, dan konteks permintaan parsial); seluruh skenario lolos.

---

## 8. Keamanan dan Konfigurasi

- `AUTH_SECRET` wajib diisi minimal 32 karakter acak dan tidak boleh di-commit.
- Cookie sesi: HttpOnly, SameSite `Lax`, nama `ihg_ops_session`, JWT HS256.
- Login gagal 5 kali → akun terkunci 15 menit; peristiwa login dicatat di audit log.
- Halaman server dan route API sama-sama memeriksa peran serta `property_id`.
- Akun HRD paten (`is_anchor_hrd`) dan GM paten tidak dapat dihapus/dinonaktifkan lewat manajemen akun HRD.
- Ekspor, AI summary, master modul, template sertifikat, dan manajemen akun dibatasi untuk HRD.
- GM tidak memiliki akses ke export, AI override, modul, sertifikat HRD, review Supervisor, atau checklist peserta.

---

## 9. Deploy ke Vercel + Neon

1. Buat database PostgreSQL/Neon dan salin connection string.
2. Di Vercel → **Settings → Environment Variables**, tambahkan:
   - `DATABASE_URL` — connection string Postgres/Neon (wajib)
   - `AUTH_SECRET` — string acak ≥32 karakter (wajib)
   - `DATABASE_POOL_MAX` — opsional, default `8`
   - `AUTO_SEED` — opsional, default `true`
   - `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` — opsional
3. Deploy dari branch `main`.
4. Pada request pertama, aplikasi menjalankan migrasi schema dan mengisi data demo bila database kosong.
5. Jangan commit `.env` atau `.env.local`; `.env.example` hanya berisi placeholder.

---

## 10. Lisensi / Konteks

Data dan skenario bersifat dummy untuk keperluan UAS AI in Business — Opsi A. Verifikasi paket dilakukan HRD, sedangkan tanda tangan penyelesaian akhir dilakukan General Manager. AI tidak menentukan kelulusan atau keputusan ketenagakerjaan secara otomatis.
