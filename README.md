# IHG Learning Journey Tracker (Multi-Property) v1.1

Aplikasi web pengelolaan *Learning Journey* trainee hotel — checklist onboarding & 8 departemen,
review Duty Manager, verifikasi HRD, keputusan final General Manager, AI Auto-Summary, hingga
e-sertifikat dinamis per hotel. Dibangun untuk **UAS AI in Business — Opsi A**.

> Seluruh data bersifat **dummy/demo**. Jangan memasukkan data tamu atau kredensial produksi.

## Fitur Utama

- **5 level akses** — Trainee, Duty Manager, HRD Manager, General Manager, IT (portal terisolasi).
- **Checklist autosave** — perubahan tersimpan otomatis <1 detik (debounce + flush saat tab
  disembunyikan/page unload) dan exit guard saat meninggalkan halaman dengan perubahan belum tersimpan.
- **Review per item** — DM menyetujui / merevisi / menandai belum lengkap, lalu mengirim paket ke
  HRD & GM; konfirmasi parsial (`is_partial`) didukung saat probation berakhir.
- **AI Auto-Summary** — readiness score 0–100, *strengths/gaps*, `recommended_action`
  (`Lanjut Kontrak` / `Perpanjang Probation` / `Tidak Dilanjutkan`), dan `evidence_refs` yang
  menunjuk `log_id` asli. Override manual oleh HRD/GM selalu tersimpan bersama hasil AI.
  Fallback rule-based (`rule-based-v1`) aktif bila AI endpoint tidak dikonfigurasi.
- **Keputusan final GM** — hanya setelah verifikasi HRD; otomatis menerbitkan e-sertifikat.
- **E-sertifikat dinamis** — template per hotel (nama, logo/monogram, warna aksen, penandatangan,
  prefix nomor), tampilan A4 landscape siap cetak + unduh SVG.
- **Portal IT terisolasi** (`/it/*`, login email + password) — kelola properti, HRD Manager paten,
  akun operasional, dan audit autentikasi. Dilarang mengakses halaman Learning Journey
  (redirect otomatis ke `/it/hotels`).
- **Keamanan operasional** — login username + 6-digit PIN, 5 percobaan gagal → lockout 15 menit;
  HRD paten (`is_anchor_hrd`) tidak dapat dihapus role mana pun (hanya IT reset/nonaktifkan).
- **Audit log + ekspor CSV** — seluruh aksi penting tercatat, tersedia filter kategori & unduhan CSV.

## Stack

| Lapisan    | Teknologi                                                      |
| ---------- | -------------------------------------------------------------- |
| Framework  | Next.js 16.5.3 (App Router, Turbopack) + React 19.3.1          |
| Bahasa     | TypeScript                                                      |
| Styling    | Tailwind CSS v4 (`@tailwindcss/turbopack`) + kelas desain custom |
| Ikon       | lucide-react (outline)                                          |
| Database   | PostgreSQL (Neon) via driver `pg` (pool async + transaksi)      |
| Auth       | JWT HS256 (jose) via cookie HttpOnly + middleware (`src/proxy.ts`) |
| AI         | Endpoint OpenAI-compatible opsional (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`) dengan fallback rule-based |
| Evaluasi   | `scripts/evaluate:ai` (tsx)                                      |

## Menjalankan

Prasyarat: **Node.js 20.12+** (disarankan 24), npm, dan database **PostgreSQL** (mis. Neon —
paket gratis sudah cukup).

```bash
npm install
cp .env.example .env        # isi DATABASE_URL (connection string Neon/Postgres) dan AUTH_SECRET (acak ≥32 karakter)
npm run dev                 # predev otomatis menjalankan seed bila DB kosong
```

> Tanpa `DATABASE_URL`, aplikasi akan menampilkan pesan error yang jelas. Skema tabel juga dibuat
> otomatis saat pertama kali koneksi dipakai (lengkap dengan auto-seed data demo bila database masih
> kosong dan `AUTO_SEED` tidak diset `false`).

Buka <http://localhost:3000>.

> **Windows:** bila `node` tidak ada di PATH, jalankan dengan prefix:
> `$env:Path = "$env:LOCALAPPDATA\nodejs\node-v26.15.1-win-x64;$env:Path"` lalu `npm.cmd run dev`.

Script lain:

```bash
npm run typecheck           # tsc --noEmit
npm run lint                # eslint
npm run build               # build produksi
npm run evaluate:ai         # evaluasi 20 skenario AI vs penilaian manual
npm run seed:force          # reset & seed ulang database dummy
```

## Akun Demo

Semua akun operasional memakai **PIN `123456`** (PIN default wajib diganti saat login pertama).

| Role              | Username          | Catatan demo                                              |
| ----------------- | ----------------- | --------------------------------------------------------- |
| Trainee FO (JKT)  | `trainee.a.jkt`   | Paket lengkap, final, e-sertifikat terbit                 |
| Trainee FO (JKT)  | `trainee.b.jkt`   | Onboarding 5/6 approved, 1 revisi, 1 belum diisi          |
| Trainee F&B (JKT) | `trainee.c.jkt`   | Konfirmasi parsial, AI 56 → Perpanjang Probation          |
| Trainee HK (JKT)  | `trainee.d.jkt`   | 3 item revisi, riwayat revisi berulang                    |
| Duty Manager FO   | `dm.fo.jkt`       | Review item Bima & Alya, konfirmasi paket                 |
| Duty Manager F&B  | `dm.fbs.jkt`      | Review item Citra, konfirmasi parsial                     |
| Duty Manager HK   | `dm.hk.jkt`       | Review item Dwi, konfirmasi parsial                       |
| HRD Manager JKT   | `hrd.jkt`         | HRD paten — verifikasi, override AI, kelola akun/modul    |
| General Manager   | `gm.jkt`          | Keputusan final + penerbitan e-sertifikat                 |
| HRD Manager Bali  | `hrd.dps`         | Properti Bali — uji isolasi data antar-hotel              |
| General Manager   | `gm.dps`          | Menunggu keputusan GM untuk Komang                        |
| Trainee FO (DPS)  | `trainee.k.dps`   | Paket parsial, AI 71                                      |

**Akun IT (portal terpisah, login email + password):**

```
Email  : it.portal@ihg.com
Sandi  : IhgIt#2026
```

## Rute Penting

| Rute                     | Akses                       | Fungsi                                          |
| ------------------------ | --------------------------- | ----------------------------------------------- |
| `/login`                 | publik                      | Login operasional (username + PIN)              |
| `/it/login`              | publik                      | Login portal IT (email + password)              |
| `/dashboard`             | trainee, DM, HRD, GM        | Dashboard per role                               |
| `/onboarding`            | trainee, DM, HRD, GM        | Checklist onboarding umum (6 modul)             |
| `/checklist/[dept]`      | trainee, DM, HRD, GM        | Checklist departemen (8 slug: `fo`, `hk`, `fb-service`, …) |
| `/reviews`               | DM                          | Workspace review per item + konfirmasi paket    |
| `/evaluations/[traineeId]` | DM, HRD, GM               | AI summary, override, verifikasi, keputusan final |
| `/hr/users`              | HRD                         | Manajemen akun operasional properti             |
| `/hr/modules`            | HRD, GM                     | Master modul onboarding + 8 departemen (GM baca) |
| `/hr/certificates`       | HRD, GM                     | Template e-sertifikat + daftar sertifikat terbit |
| `/certificates/[id]`     | pemilik / HRD / GM          | Cetak & unduh sertifikat (A4 landscape)         |
| `/settings`              | semua operasional           | Ganti PIN (wajib saat login pertama)            |
| `/it/hotels`             | IT                          | Pilih & kelola properti                         |
| `/it/hrd-managers`       | IT                          | CRUD HRD Manager (proteksi HRD paten)           |
| `/it/accounts`           | IT                          | Reset PIN / aktif-nonaktif / hapus akun         |
| `/it/audit-auth`         | IT                          | Audit autentikasi + filter kategori + ekspor    |

API utama berada di `/api/*` (login, submissions, reviews, confirm, ai-summary, evaluations,
export, hr/*, it/*, certificates/[id]/image).

## Arsitektur Singkat

```
src/
├── proxy.ts                 # middleware: guard rute operasional vs portal IT
├── lib/
│   ├── db.ts                # pool PostgreSQL (pg) + inisialisasi skema/auto-seed + transaksi
│   ├── schema.ts / seed.ts  # skema Postgres + data dummy 2 properti
│   ├── auth.ts              # sesi JWT, guard role, rate limit/lockout
│   ├── ai-engine.ts         # readiness + rekomendasi rule-based (murni, tanpa I/O)
│   ├── ai.ts                # klien AI OpenAI-compatible + fallback rule-based
│   ├── queries.ts           # kueri read untuk semua halaman
│   └── audit.ts / format.ts / constants.ts / types.ts
├── components/              # shell, checklist autosave, review workspace, AI panel,
│                            # final decision, form template sertifikat, portal IT, dll.
└── app/
    ├── (app)/               # rute operasional (dashboard, checklist, reviews, hr/*, …)
    ├── it/                  # login + portal IT terisolasi
    ├── certificates/[id]/   # halaman cetak sertifikat
    └── api/                 # route handlers
scripts/evaluate-ai.ts       # evaluasi AI (20 skenario)
```

## Evaluasi AI

```bash
npm run evaluate:ai
```

Membandingkan rekomendasi engine (`computeRuleBasedSummary`) dengan **penilaian manual HR**
pada 20 skenario dummy. Hasil saat ini:

- **Akurasi kesesuaian: 90% (18/20)** — confusion matrix & rincian dicetak oleh script.
- Rentang skor sesuai penilaian manual: 14/14 skenario ber-rentang.
- 2 selisih (S05 "setengah jalan", S06 "checklist kosong") = **kandidat override manual HRD/GM**
  — kasus data minim/masa awal probation di mana HR memberi kesempatan perbaikan.

Prinsip penilaian manual terdokumentasi di header `scripts/evaluate-ai.ts`.
AI selalu berstatus **bahan pertimbangan**: override HRD/GM tersimpan dan ditampilkan di audit trail.

## Keamanan & Konfigurasi

- `AUTH_SECRET` wajib diisi (minimal 32 karakter) — **tidak pernah di-commit**; salin dari
  `.env.example`. Repo ini tidak berisi secret/API key apa pun.
- Cookie sesi HttpOnly + SameSite Lax; portal IT memakai cookie terpisah (`ihg_it_session`).
- Rate limit login: 5 gagal → lockout 15 menit (dicatat di audit autentikasi).
- Data dummy saja; reset dengan `npm run seed:force`.

### Catatan deploy (Vercel / Neon, dsb.)

Data disimpan di **PostgreSQL (Neon)** sehingga aman untuk deployment serverless (Vercel) yang
filesystem-nya read-only/ephemeral.

1. Buat database di [Neon](https://neon.tech) (atau Postgres lain), lalu salin connection string
   (`postgresql://...?sslmode=require`). Driver `pg` di `src/lib/db.ts` mengabaikan parameter khusus
   libpq (`channel_binding`, `uselibpqcompat`) dan memakai SSL untuk host non-lokal.
2. Di dashboard Vercel → **Settings → Environment Variables**, tambahkan:
   - `DATABASE_URL` = connection string Postgres/Neon (wajib)
   - `AUTH_SECRET` = string acak ≥32 karakter (wajib; nilai lokal bisa disalin dari `.env`)
   - opsional: `DATABASE_POOL_MAX` (default `5`), `AUTO_SEED` (default `true` — isi `false` bila
     tidak ingin data demo dibuat otomatis saat database kosong), `AI_API_KEY`, `AI_BASE_URL`,
     `AI_MODEL`.
3. Deploy ulang. Pada request pertama, aplikasi otomatis membuat skema (dilindungi
   `pg_advisory_lock`) dan mengisi data demo bila tabel `properties` masih kosong. Untuk mengisi/
   mereset data dari komputer lokal: `npm run seed:force` (membaca `.env`).
4. Jangan pernah commit `.env`; `.env.example` hanya berisi placeholder.

AI opsional: tanpa `AI_API_KEY`, sistem tetap jalan penuh dengan fallback rule-based.

## Lisensi / Konteks

Data & skenario dummy untuk keperluan UAS AI in Business — Opsi A. Keputusan akhir selalu berada
pada HRD dan GM; AI tidak mengambil keputusan otomatis.
