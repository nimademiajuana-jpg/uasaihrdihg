import bcrypt from "bcryptjs";
import { logAudit } from "./audit";
import { DEMO_PIN, DEPARTMENT_SLUGS } from "./constants";
import { get, resetDatabase, run, transaction } from "./db";
import type { EvidenceRef, RecommendedAction } from "./types";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MINUTE = 60_000;
const BASE_NOW = Date.now();

function at(daysAgo: number, hoursLater = 0, minutesLater = 0): string {
  return new Date(BASE_NOW - daysAgo * DAY + hoursLater * HOUR + minutesLater * MINUTE).toISOString();
}

function hoursAgo(hours: number): string {
  return new Date(BASE_NOW - hours * HOUR).toISOString();
}

function addMs(iso: string, ms: number): string {
  return new Date(new Date(iso).getTime() + ms).toISOString();
}

const ONBOARDING_MODULES = [
  {
    title: "Orientasi Budaya & Values IHG",
    description:
      "Memahami purpose, values, dan perilaku utama yang menjadi dasar layanan di seluruh properti IHG.",
  },
  {
    title: "Kebijakan HR, Kode Etik & Tata Tertib",
    description:
      "Mempelajari kebijakan kepegawaian, kode etik, anti-pelecehan, serta tata tertib properti.",
  },
  {
    title: "Keselamatan, Kesehatan Kerja & Keamanan",
    description:
      "Prosedur K3, tanggap darurat, evakuasi, dan pelaporan insiden di area operasional.",
  },
  {
    title: "Standar Layanan Tamu & Kebersihan",
    description:
      "Standar interaksi tamu, grooming, kebersihan area kerja, dan budaya keramahan IHG.",
  },
  {
    title: "Penggunaan Sistem Internal & Perlindungan Data Tamu",
    description:
      "Etika penggunaan sistem properti, kerahasiaan data tamu, dan prinsip UU PDP.",
  },
  {
    title: "Tur Properti & Pengenalan Fasilitas",
    description:
      "Mengenal area publik, fasilitas tamu, dan alur koordinasi antar-departemen di properti.",
  },
];

const DEPARTMENT_MODULES: Record<string, Array<{ title: string; description: string }>> = {
  FO: [
    { title: "Standar Check-in & Check-out", description: "Langkah layanan arrival, verifikasi identitas, dan departure tamu." },
    { title: "Manajemen Reservasi & Kamar", description: "Membaca status kamar, mengelola perubahan reservasi, dan koordinasi dengan Housekeeping." },
    { title: "Penanganan Keluhan Tamu", description: "Teknik mendengar aktif, empati, eskalasi, dan pencatatan keluhan tamu." },
    { title: "Opera PMS: Alur Dasar", description: "Pemahaman alur kerja dasar sistem properti tanpa integrasi langsung ke database produksi." },
  ],
  IT: [
    { title: "Manajemen Akun & Hak Akses", description: "Prinsip least privilege, pembuatan akun, dan pencabutan akses secara terkendali." },
    { title: "Jaringan & Perangkat Properti", description: "Topologi jaringan dasar, Wi-Fi tamu, dan penanganan gangguan perangkat." },
    { title: "Keamanan Siber & UU PDP", description: "Perlindungan data tamu, phishing, kata sandi kuat, dan pelaporan insiden keamanan." },
    { title: "Troubleshooting Perangkat Front Office", description: "Diagnosis gangguan printer, POS, dan workstation area front office." },
  ],
  HK: [
    { title: "Standar Kebersihan Kamar", description: "Urutan pembersihan kamar, standar inspeksi, dan kriteria kamar siap jual." },
    { title: "Tata Cara Linen & Amenities", description: "Pengelolaan linen bersih/kotor, stok amenities, dan pencatatan kehilangan." },
    { title: "Pelaporan Kerusakan & Maintenance", description: "Identifikasi kerusakan dan alur pelaporan cepat ke tim Engineering." },
    { title: "Keselamatan Bahan Kimia", description: "Penanganan, pencampuran, penyimpanan, dan APD untuk bahan pembersih." },
  ],
  Marketing: [
    { title: "Brand Guidelines & Tone of Voice", description: "Penerapan identitas merek IHG dan gaya komunikasi di kanal properti." },
    { title: "Pengelolaan Media Sosial Properti", description: "Kalender konten, moderasi komentar, dan standar respons tamu daring." },
    { title: "Fotografi & Konten Promosi", description: "Standar visual, persetujuan konten, dan dokumentasi event properti." },
    { title: "Evaluasi Kampanye & Laporan", description: "Membaca metrik dasar kampanye dan menyusun laporan kinerja sederhana." },
  ],
  "F&B Product": [
    { title: "Standar Resep & Presentasi Hidangan", description: "Konsistensi resep, plating, dan kontrol kualitas sebelum hidangan disajikan." },
    { title: "Kontrol Porsi & Food Cost", description: "Standar porsi, pencatatan waste, dan kesadaran biaya bahan baku." },
    { title: "Higiene & HACCP Dasar", description: "Suhu penyimpanan, cross-contamination, dan kebersihan area dapur." },
    { title: "Pengelolaan Stok Dapur", description: "Stock opname, FIFO/FEFO, dan koordinasi kebutuhan bahan dengan purchasing." },
  ],
  "F&B Service": [
    { title: "Standar Penyambutan & Table Setting", description: "Grooming, greeting, seating, dan penataan meja sesuai standar layanan." },
    { title: "Pengetahuan Menu & Upselling", description: "Menjelaskan menu, rekomendasi pairing, dan teknik upsell yang natural." },
    { title: "Penanganan Keluhan di Restoran", description: "Respon cepat terhadap keluhan tamu dan eskalasi ke supervisor." },
    { title: "Alur Billing & Kasir", description: "Penutupan bill, metode pembayaran, dan rekonsiliasi kasir akhir shift." },
  ],
  HRD: [
    { title: "Rekrutmen & Onboarding Staf", description: "Alur seleksi, penawaran kerja, dan orientasi karyawan baru." },
    { title: "Administrasi Kehadiran & Payroll", description: "Pencatatan absensi, lembur, dan kesiapan data penggajian." },
    { title: "Hubungan Industrial & Disiplin", description: "Penanganan pelanggaran, dokumentasi, dan komunikasi kebijakan perusahaan." },
    { title: "Pengembangan Pelatihan & Evaluasi", description: "Identifikasi kebutuhan pelatihan dan evaluasi dampak program learning." },
  ],
  Finance: [
    { title: "Prosedur Kas & Bank", description: "Pengelolaan petty cash, rekonsiliasi bank, dan pemisahan tugas." },
    { title: "Rekonsiliasi & Pelaporan Harian", description: "Pencocokan transaksi harian dan penyusunan laporan keuangan dasar." },
    { title: "Pengadaan & Verifikasi Invoice", description: "Pemeriksaan dokumen pengadaan, persetujuan, dan pembayaran vendor." },
    { title: "Kontrol Internal & Audit", description: "Prinsip kontrol internal, jejak audit, dan kesiapan dokumen pemeriksaan." },
  ],
};

async function insertProperty(brand: string, hotelName: string, code: string, createdAt: string): Promise<number> {
  return (
    await run(
      "INSERT INTO properties (brand, hotel_name, code, is_active, created_at) VALUES (?, ?, ?, 1, ?)",
      brand,
      hotelName,
      code,
      createdAt,
    )
  ).lastInsertRowid;
}

interface NewUser {
  propertyId: number | null;
  role: string;
  email?: string | null;
  username?: string | null;
  fullName: string;
  department?: string | null;
  cohort?: string | null;
  gender?: string | null;
  address?: string | null;
  birthDate?: string | null;
  trainingStartDate?: string | null;
  trainingEndDate?: string | null;
  hash: string;
  isAnchorHrd?: boolean;
  mustChangePin?: boolean;
  createdAt?: string;
}

async function insertUser(user: NewUser): Promise<number> {
  const now = user.createdAt ?? at(35, 0);
  // Trainee mendapat periode training default 6 bulan sejak tanggal dibuat.
  const trainingStart =
    user.trainingStartDate ?? (user.role === "trainee" ? now.slice(0, 10) : null);
  const trainingEnd =
    user.trainingEndDate ??
    (user.role === "trainee" ? addMs(now, 180 * DAY).slice(0, 10) : null);
  return (
    await run(
      `INSERT INTO users
         (property_id, role, email, username, full_name, department, cohort,
          gender, address, birth_date, training_start_date, training_end_date, secret_hash,
          is_anchor_hrd, must_change_pin, is_active, failed_attempts, locked_until, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, ?, ?)`,
      user.propertyId,
      user.role,
      user.email ?? null,
      user.username ?? null,
      user.fullName,
      user.department ?? null,
      user.cohort ?? null,
      user.gender ?? null,
      user.address ?? null,
      user.birthDate ?? null,
      trainingStart,
      trainingEnd,
      user.hash,
      user.isAnchorHrd ? 1 : 0,
      user.mustChangePin ? 1 : 0,
      now,
      now,
    )
  ).lastInsertRowid;
}

async function insertModules(
  propertyId: number,
  createdAt: string,
): Promise<{ onboarding: number[]; byDept: Record<string, number[]> }> {
  const onboarding: number[] = [];
  for (let index = 0; index < ONBOARDING_MODULES.length; index += 1) {
    const mod = ONBOARDING_MODULES[index];
    const id = (
      await run(
        `INSERT INTO modules (property_id, scope, department, title, description, order_no, is_active, created_at)
         VALUES (?, 'onboarding', NULL, ?, ?, ?, 1, ?)`,
        propertyId,
        mod.title,
        mod.description,
        index + 1,
        createdAt,
      )
    ).lastInsertRowid;
    onboarding.push(id);
  }
  const byDept: Record<string, number[]> = {};
  for (const [dept, mods] of Object.entries(DEPARTMENT_MODULES)) {
    const ids: number[] = [];
    for (let index = 0; index < mods.length; index += 1) {
      const mod = mods[index];
      const id = (
        await run(
          `INSERT INTO modules (property_id, scope, department, title, description, order_no, is_active, created_at)
           VALUES (?, 'department', ?, ?, ?, ?, 1, ?)`,
          propertyId,
          dept,
          mod.title,
          mod.description,
          index + 1,
          createdAt,
        )
      ).lastInsertRowid;
      ids.push(id);
    }
    byDept[dept] = ids;
  }
  return { onboarding, byDept };
}

async function insertTemplate(input: {
  propertyId: number;
  hotelName: string;
  accentColor: string;
  hrName: string;
  gmName: string;
  prefix: string;
  updatedBy: number;
  updatedAt: string;
}): Promise<number> {
  return (
    await run(
      `INSERT INTO certificate_templates
         (property_id, hotel_name, logo_url, accent_color, signatory_hr_name, signatory_gm_name,
          certificate_prefix, updated_by, updated_at)
       VALUES (?, ?, '', ?, ?, ?, ?, ?, ?)`,
      input.propertyId,
      input.hotelName,
      input.accentColor,
      input.hrName,
      input.gmName,
      input.prefix,
      input.updatedBy,
      input.updatedAt,
    )
  ).lastInsertRowid;
}

async function upsertSubmission(input: {
  userId: number;
  moduleId: number;
  checked: boolean;
  notes: string;
  status: string;
  note?: string;
  approvedBy?: number | null;
  approvedAt?: string | null;
  autosavedAt: string;
}): Promise<void> {
  await run(
    `INSERT INTO submissions
       (user_id, module_id, is_checked, notes, approval_status, approval_note, approved_by, approved_at, autosaved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, module_id) DO UPDATE SET
       is_checked = excluded.is_checked,
       notes = excluded.notes,
       approval_status = excluded.approval_status,
       approval_note = excluded.approval_note,
       approved_by = excluded.approved_by,
       approved_at = excluded.approved_at,
       autosaved_at = excluded.autosaved_at`,
    input.userId,
    input.moduleId,
    input.checked ? 1 : 0,
    input.notes,
    input.status,
    input.note ?? "",
    input.approvedBy ?? null,
    input.approvedAt ?? null,
    input.autosavedAt,
  );
}

async function moduleTitle(moduleId: number): Promise<string> {
  return (await get<{ title: string }>("SELECT title FROM modules WHERE id = ?", moduleId))?.title ?? "Modul";
}

async function logReview(input: {
  propertyId: number;
  traineeId: number;
  dmId: number;
  moduleId: number;
  status: "approved" | "revision" | "incomplete";
  note: string;
  createdAt: string;
  previousStatus?: string;
}): Promise<number> {
  return logAudit({
    propertyId: input.propertyId,
    actorId: input.dmId,
    action: "submission.reviewed",
    targetType: "trainee",
    targetId: input.traineeId,
    metadata: {
      trainee_id: input.traineeId,
      module_id: input.moduleId,
      module_title: await moduleTitle(input.moduleId),
      status: input.status,
      note: input.note,
      previous_status: input.previousStatus ?? "submitted",
    },
    createdAt: input.createdAt,
  });
}

function evidenceFromLog(
  logId: number,
  action: string,
  label: string,
  createdAt: string,
): EvidenceRef {
  return { log_id: logId, action, label, created_at: createdAt };
}

interface SeedAiInput {
  propertyId: number;
  traineeId: number;
  score: number;
  strengths: string[];
  gaps: string[];
  action: RecommendedAction;
  summaryText: string;
  evidence: EvidenceRef[];
  model: string;
  generatedBy: number;
  updatedAt: string;
}

async function insertAiSummary(input: SeedAiInput): Promise<void> {
  const core = {
    readiness_score: input.score,
    strengths: input.strengths,
    gaps: input.gaps,
    recommended_action: input.action,
    summary_text: input.summaryText,
    evidence_refs: input.evidence,
  };
  await run(
    `INSERT INTO ai_summaries
       (property_id, trainee_id, readiness_score, strengths_json, gaps_json, recommended_action,
        evidence_refs_json, summary_text, original_json, override_notes, override_by, is_overridden,
        model, generated_by, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', NULL, 0, ?, ?, ?, ?)`,
    input.propertyId,
    input.traineeId,
    input.score,
    JSON.stringify(input.strengths),
    JSON.stringify(input.gaps),
    input.action,
    JSON.stringify(input.evidence),
    input.summaryText,
    JSON.stringify(core),
    input.model,
    input.generatedBy,
    input.generatedBy,
    input.updatedAt,
  );
}

async function confirmPackage(input: {
  propertyId: number;
  traineeId: number;
  department: string;
  dmId: number;
  filled: number;
  approved: number;
  total: number;
  partial: boolean;
  note: string;
  confirmedAt: string;
}): Promise<number> {
  const id = (
    await run(
      `INSERT INTO journey_confirmations
         (property_id, trainee_id, department, confirmed_by, filled_count, approved_count, total_items,
          is_partial, note, confirmed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.propertyId,
      input.traineeId,
      input.department,
      input.dmId,
      input.filled,
      input.approved,
      input.total,
      input.partial ? 1 : 0,
      input.note,
      input.confirmedAt,
    )
  ).lastInsertRowid;
  const confirmLogId = await logAudit({
    propertyId: input.propertyId,
    actorId: input.dmId,
    action: "journey.confirmed",
    targetType: "trainee",
    targetId: input.traineeId,
    metadata: {
      confirmation_id: id,
      trainee_id: input.traineeId,
      filled_count: input.filled,
      approved_count: input.approved,
      total_items: input.total,
      is_partial: input.partial ? 1 : 0,
      note: input.note,
    },
    createdAt: input.confirmedAt,
  });
  // Kembalikan ID audit log (bukan ID konfirmasi) agar referensi bukti AI tepat.
  return confirmLogId;
}

async function upsertTemplate(
  propertyId: number,
  fields: { hotelName: string; accent: string; hr: string; gm: string; prefix: string },
  updatedBy: number,
  updatedAt: string,
): Promise<number> {
  return insertTemplate({
    propertyId,
    hotelName: fields.hotelName,
    accentColor: fields.accent,
    hrName: fields.hr,
    gmName: fields.gm,
    prefix: fields.prefix,
    updatedBy,
    updatedAt,
  });
}

async function seed(): Promise<void> {
  const pinHash = bcrypt.hashSync(DEMO_PIN, 10);
  const year = new Date().getUTCFullYear();

  // 1. Properties
  const propJkt = await insertProperty(
    "Holiday Inn Express",
    "Holiday Inn Express Jakarta Kemayoran",
    "JKTKM",
    at(90, 0),
  );
  const propDps = await insertProperty(
    "Holiday Inn Resort",
    "Holiday Inn Resort Bali Sanur",
    "DPSBA",
    at(90, 0),
  );

  // 2. Users
  // Property 1 - Jakarta
  const hrdJkt = await insertUser({ propertyId: propJkt, role: "hrd", email: "hrd.jkt@ihg.example", username: "hrd.jkt", fullName: "Rina Kartika", department: "HRD", isAnchorHrd: true, hash: pinHash, createdAt: at(70, 0) });
  const hrdJkt2 = await insertUser({ propertyId: propJkt, role: "hrd", email: "dimas.prasetyo@ihg.example", username: "hrd.jkt2", fullName: "Dimas Prasetyo", department: "HRD", hash: pinHash, createdAt: at(45, 0) });
  const gmJkt = await insertUser({ propertyId: propJkt, role: "gm", email: "gm.jkt@ihg.example", username: "gm.jkt", fullName: "Andreas Wijaya", hash: pinHash, createdAt: at(68, 0) });
  const dmFoJkt = await insertUser({ propertyId: propJkt, role: "duty_manager", email: "siti.rahmawati@ihg.example", username: "dm.fo.jkt", fullName: "Siti Rahmawati", department: "FO", hash: pinHash, createdAt: at(60, 0) });
  const dmFbsJkt = await insertUser({ propertyId: propJkt, role: "duty_manager", email: "budi.santoso@ihg.example", username: "dm.fbs.jkt", fullName: "Budi Santoso", department: "F&B Service", hash: pinHash, createdAt: at(60, 0) });
  const dmHkJkt = await insertUser({ propertyId: propJkt, role: "duty_manager", email: "maya.sari@ihg.example", username: "dm.hk.jkt", fullName: "Maya Sari", department: "HK", hash: pinHash, createdAt: at(60, 0) });
  const alya = await insertUser({ propertyId: propJkt, role: "trainee", email: "alya.putri@ihg.example", username: "trainee.a.jkt", fullName: "Alya Putri", department: "FO", cohort: "2026-Q4", gender: "Female", address: "Jl. Kebon Sirih No. 12, Jakarta Pusat", birthDate: "2004-03-14", hash: pinHash, createdAt: at(30, 0) });
  const bima = await insertUser({ propertyId: propJkt, role: "trainee", email: "bima.pratama@ihg.example", username: "trainee.b.jkt", fullName: "Bima Pratama", department: "FO", cohort: "2026-Q4", gender: "Male", address: "Jl. Menteng Raya No. 8, Jakarta Pusat", birthDate: "2003-08-22", hash: pinHash, createdAt: at(27, 0) });
  const citra = await insertUser({ propertyId: propJkt, role: "trainee", email: "citra.lestari@ihg.example", username: "trainee.c.jkt", fullName: "Citra Lestari", department: "F&B Service", cohort: "2026-Q4", gender: "Female", address: "Jl. Kemang Raya No. 21, Jakarta Selatan", birthDate: "2004-01-09", hash: pinHash, createdAt: at(28, 0) });
  const dwi = await insertUser({ propertyId: propJkt, role: "trainee", email: "dwi.anggraini@ihg.example", username: "trainee.d.jkt", fullName: "Dwi Anggraini", department: "HK", cohort: "2026-Q4", gender: "Female", address: "Jl. Tebet Barat Dalam No. 5, Jakarta Selatan", birthDate: "2003-11-30", hash: pinHash, createdAt: at(26, 0) });

  // Property 2 - Bali
  const hrdDps = await insertUser({ propertyId: propDps, role: "hrd", email: "hrd.dps@ihg.example", username: "hrd.dps", fullName: "Made Ayu Wulandari", department: "HRD", isAnchorHrd: true, hash: pinHash, createdAt: at(70, 0) });
  const gmDps = await insertUser({ propertyId: propDps, role: "gm", email: "gm.dps@ihg.example", username: "gm.dps", fullName: "I Ketut Mahendra", hash: pinHash, createdAt: at(68, 0) });
  const dmFoDps = await insertUser({ propertyId: propDps, role: "duty_manager", email: "putu.sari@ihg.example", username: "dm.fo.dps", fullName: "Ni Luh Putu Sari", department: "FO", hash: pinHash, createdAt: at(60, 0) });
  const dmFbsDps = await insertUser({ propertyId: propDps, role: "duty_manager", email: "gede.putra@ihg.example", username: "dm.fbs.dps", fullName: "Wayan Gede Putra", department: "F&B Service", hash: pinHash, createdAt: at(60, 0) });
  const komang = await insertUser({ propertyId: propDps, role: "trainee", email: "komang.aditya@ihg.example", username: "trainee.k.dps", fullName: "Komang Aditya", department: "FO", cohort: "2026-Q4", gender: "Male", address: "Jl. Danau Tamblingan No. 88, Denpasar, Bali", birthDate: "2004-07-02", hash: pinHash, createdAt: at(28, 0) });
  const putuIndah = await insertUser({ propertyId: propDps, role: "trainee", email: "putu.indah@ihg.example", username: "trainee.p.dps", fullName: "Putu Indah", department: "F&B Service", cohort: "2026-Q4", gender: "Female", address: "Jl. Raya Sanur No. 17, Denpasar, Bali", birthDate: "2005-02-18", hash: pinHash, createdAt: at(25, 0) });

  // 3. Certificate templates
  const tplJkt = await upsertTemplate(propJkt, {
    hotelName: "Holiday Inn Express Jakarta Kemayoran",
    accent: "#00704A",
    hr: "Rina Kartika",
    gm: "Andreas Wijaya",
    prefix: "HIE-JKT/LJ",
  }, hrdJkt, at(50, 0));
  const tplDps = await upsertTemplate(propDps, {
    hotelName: "Holiday Inn Resort Bali Sanur",
    accent: "#1B365D",
    hr: "Made Ayu Wulandari",
    gm: "I Ketut Mahendra",
    prefix: "HIR-DPS/LJ",
  }, hrdDps, at(50, 0));
  void tplJkt;
  void gmDps;
  void tplDps;

  // 4. Modules
  const modJkt = await insertModules(propJkt, at(75, 0));
  const modDps = await insertModules(propDps, at(75, 0));

  const notePool = [
    "Memahami alur dan contoh penerapan di area kerja.",
    "Sudah observasi lapangan bersama senior; perlu konsistensi.",
    "Materi dipelajari dan diskusi dengan supervisor selesai.",
    "Praktik langsung dilakukan dua shift; kendala utama sudah dicatat.",
    "Paham standar dan dokumen pendukung yang perlu disiapkan.",
    "Akan mendalami kembali bagian eskalasi dan pelaporan.",
  ];

  // ============================================================
  // SCENARIO 1 — Alya Putri (JKT, FO): lengkap -> final -> sertifikat
  // ============================================================
  {
    const modules = [...modJkt.onboarding, ...modJkt.byDept.FO];
    const confirmAt = at(11, 2);
    for (let index = 0; index < modules.length; index += 1) {
      const moduleId = modules[index];
      const reviewedAt = addMs(at(12, 0), index * 4 * MINUTE);
      const notes = notePool[index % notePool.length];
      await upsertSubmission({
        userId: alya,
        moduleId,
        checked: true,
        notes,
        status: "approved",
        note: "Sesuai standar; catatan belajar memadai.",
        approvedBy: dmFoJkt,
        approvedAt: reviewedAt,
        autosavedAt: addMs(reviewedAt, -2 * HOUR),
      });
      await logReview({
        propertyId: propJkt,
        traineeId: alya,
        dmId: dmFoJkt,
        moduleId,
        status: "approved",
        note: "Sesuai standar; catatan belajar memadai.",
        createdAt: reviewedAt,
      });
    }
    const confirmLog = await logAudit({
      propertyId: propJkt,
      actorId: dmFoJkt,
      action: "journey.confirmed",
      targetType: "trainee",
      targetId: alya,
      metadata: {
        trainee_id: alya,
        filled_count: 10,
        approved_count: 10,
        total_items: 10,
        is_partial: 0,
        note: "Seluruh item onboarding dan Front Office telah disetujui. Paket lengkap.",
      },
      createdAt: confirmAt,
    });
    await run(
      `INSERT INTO journey_confirmations
         (property_id, trainee_id, department, confirmed_by, filled_count, approved_count, total_items,
          is_partial, note, confirmed_at)
       VALUES (?, ?, 'FO', ?, 10, 10, 10, 0, ?, ?)`,
      propJkt,
      alya,
      dmFoJkt,
      "Seluruh item onboarding dan Front Office telah disetujui. Paket lengkap.",
      confirmAt,
    );
    const aiAt = at(10, 20);
    const strengths = [
      "Kelengkapan pengisian checklist mencapai 100% (10/10 item terisi).",
      "Seluruh 10 item telah disetujui Duty Manager.",
      "Tidak ada catatan revisi dalam riwayat tinjauan.",
      "Trainee mengisi catatan reflektif pada seluruh item checklist.",
    ];
    const gaps = [
      "Tidak ditemukan gap administratif signifikan; kualitas catatan belajar dan observasi lapangan tetap perlu diverifikasi.",
    ];
    const summaryText =
      "Trainee mengisi 10 dari 10 item (100%), dengan 10 item disetujui Duty Manager (100%). Paket telah dikonfirmasi lengkap oleh Duty Manager tanpa catatan revisi. Readiness score berbasis aturan adalah 96/100 dengan rekomendasi Lanjut Kontrak. Rekomendasi ini bersifat pendamping; keputusan akhir tetap berada pada HRD dan GM.";
    await insertAiSummary({
      propertyId: propJkt,
      traineeId: alya,
      score: 96,
      strengths,
      gaps,
      action: "Lanjut Kontrak",
      summaryText,
      evidence: [
        evidenceFromLog(confirmLog, "journey.confirmed", "Konfirmasi paket 10/10 item (lengkap)", confirmAt),
        evidenceFromLog(confirmLog - 1, "submission.reviewed", "Tinjauan \"Opera PMS: Alur Dasar\" (approved)", addMs(at(12, 0), 9 * 4 * MINUTE)),
        evidenceFromLog(confirmLog - 2, "submission.reviewed", "Tinjauan \"Penanganan Keluhan Tamu\" (approved)", addMs(at(12, 0), 8 * 4 * MINUTE)),
      ],
      model: "rule-based-v1",
      generatedBy: hrdJkt,
      updatedAt: aiAt,
    });
    await logAudit({ propertyId: propJkt, actorId: hrdJkt, action: "ai.generated", targetType: "ai_summary", targetId: alya, metadata: { readiness_score: 96, recommended_action: "Lanjut Kontrak", model: "rule-based-v1", evidence_count: 3 }, createdAt: aiAt });
    const hrdAt = at(9, 0);
    await logAudit({ propertyId: propJkt, actorId: hrdJkt, action: "evaluation.hrd_verified", targetType: "final_decision", targetId: alya, metadata: { trainee_id: alya }, createdAt: hrdAt });
    const gmAt = at(7, 0);
    await logAudit({ propertyId: propJkt, actorId: gmJkt, action: "evaluation.finalized", targetType: "final_decision", targetId: alya, metadata: { trainee_id: alya, decision: "lanjut_kontrak", notes: "Kinerja konsisten dan seluruh checklist terverifikasi." }, createdAt: gmAt });
    await run(
      `INSERT INTO final_decisions
         (property_id, trainee_id, hrd_approved_by, hrd_approved_at, gm_approved_by, gm_approved_at, decision, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'lanjut_kontrak', ?, ?)`,
      propJkt,
      alya,
      hrdJkt,
      hrdAt,
      gmJkt,
      gmAt,
      "Kinerja konsisten dan seluruh checklist terverifikasi.",
      gmAt,
    );
    const certAt = addMs(gmAt, 2 * MINUTE);
    const certNumber = `HIE-JKT/LJ/${year}/0001`;
    await run(
      `INSERT INTO certificates (property_id, trainee_id, template_id, certificate_number, issued_at)
       VALUES (?, ?, ?, ?, ?)`,
      propJkt,
      alya,
      tplJkt,
      certNumber,
      certAt,
    );
    await logAudit({ propertyId: propJkt, actorId: gmJkt, action: "certificate.issued", targetType: "certificate", targetId: alya, metadata: { trainee_id: alya, certificate_number: certNumber, template_id: tplJkt }, createdAt: certAt });
  }

  // ============================================================
  // SCENARIO 2 — Bima Pratama (JKT, FO): terisi sebagian, belum dikonfirmasi
  // ============================================================
  {
    const ob = modJkt.onboarding;
    const fo = modJkt.byDept.FO;
    let reviewIndex = 0;
    const reviewed = (moduleId: number, index: number) => addMs(at(4, 0), index * 5 * MINUTE);
    // 5 onboarding approved
    for (let i = 0; i < 5; i += 1) {
      const reviewedAt = reviewed(ob[i], reviewIndex++);
      await upsertSubmission({ userId: bima, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Baik, lanjutkan.", approvedBy: dmFoJkt, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propJkt, traineeId: bima, dmId: dmFoJkt, moduleId: ob[i], status: "approved", note: "Baik, lanjutkan.", createdAt: reviewedAt });
    }
    // onboarding 6: submitted
    await upsertSubmission({ userId: bima, moduleId: ob[5], checked: true, notes: "Tur properti selesai; menunggu konfirmasi pemahaman fasilitas.", status: "submitted", note: "", approvedBy: null, approvedAt: null, autosavedAt: hoursAgo(20) });
    // FO: 2 approved
    for (let i = 0; i < 2; i += 1) {
      const reviewedAt = reviewed(fo[i], reviewIndex++);
      await upsertSubmission({ userId: bima, moduleId: fo[i], checked: true, notes: notePool[(i + 2) % notePool.length], status: "approved", note: "Sesuai standar front office.", approvedBy: dmFoJkt, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -4 * HOUR) });
      await logReview({ propertyId: propJkt, traineeId: bima, dmId: dmFoJkt, moduleId: fo[i], status: "approved", note: "Sesuai standar front office.", createdAt: reviewedAt });
    }
    // FO: 1 revision
    const revAt = reviewed(fo[2], reviewIndex++);
    await upsertSubmission({ userId: bima, moduleId: fo[2], checked: true, notes: "Sudah menangani dua keluhan tamu terkait kebersihan kamar.", status: "revision", note: "Tambahkan langkah eskalasi ke Housekeeping dan pencatatan di log keluhan.", approvedBy: dmFoJkt, approvedAt: revAt, autosavedAt: addMs(revAt, -5 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: bima, dmId: dmFoJkt, moduleId: fo[2], status: "revision", note: "Tambahkan langkah eskalasi ke Housekeeping dan pencatatan di log keluhan.", createdAt: revAt });
    // FO: 1 draft/unchecked
    await upsertSubmission({ userId: bima, moduleId: fo[3], checked: false, notes: "", status: "draft", note: "", approvedBy: null, approvedAt: null, autosavedAt: at(2, 0) });
  }

  // ============================================================
  // SCENARIO 3 — Citra Lestari (JKT, F&B Service): paket parsial terkonfirmasi + AI
  // ============================================================
  {
    const ob = modJkt.onboarding;
    const fbs = modJkt.byDept["F&B Service"];
    let idx = 0;
    const t = (i: number) => addMs(at(4, 0), i * 5 * MINUTE);
    // onboarding 0-4 approved
    for (let i = 0; i < 5; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: citra, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Tercapai.", approvedBy: dmFbsJkt, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propJkt, traineeId: citra, dmId: dmFbsJkt, moduleId: ob[i], status: "approved", note: "Tercapai.", createdAt: reviewedAt });
    }
    // onboarding 5 incomplete (unchecked)
    const inc1At = t(idx++);
    await upsertSubmission({ userId: citra, moduleId: ob[5], checked: false, notes: "Belum sempat mengikuti tur properti lengkap karena jadwal shift.", status: "incomplete", note: "Belum menyelesaikan modul Tur Properti & Pengenalan Fasilitas.", approvedBy: dmFbsJkt, approvedAt: inc1At, autosavedAt: addMs(inc1At, -2 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: citra, dmId: dmFbsJkt, moduleId: ob[5], status: "incomplete", note: "Belum menyelesaikan modul Tur Properti & Pengenalan Fasilitas.", createdAt: inc1At });
    // fbs 0-1 approved
    for (let i = 0; i < 2; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: citra, moduleId: fbs[i], checked: true, notes: notePool[(i + 1) % notePool.length], status: "approved", note: "Praktik layanan sudah konsisten.", approvedBy: dmFbsJkt, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -2 * HOUR) });
      await logReview({ propertyId: propJkt, traineeId: citra, dmId: dmFbsJkt, moduleId: fbs[i], status: "approved", note: "Praktik layanan sudah konsisten.", createdAt: reviewedAt });
    }
    // fbs 2 revision
    const revAt = t(idx++);
    await upsertSubmission({ userId: citra, moduleId: fbs[2], checked: true, notes: "Sudah mendampingi supervisor menangani satu keluhan rasa hidangan.", status: "revision", note: "Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.", approvedBy: dmFbsJkt, approvedAt: revAt, autosavedAt: addMs(revAt, -2 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: citra, dmId: dmFbsJkt, moduleId: fbs[2], status: "revision", note: "Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.", createdAt: revAt });
    // fbs 3 incomplete (unchecked)
    const inc2At = t(idx++);
    await upsertSubmission({ userId: citra, moduleId: fbs[3], checked: false, notes: "Belum mendapatkan akses praktik kasir di akhir masa probation.", status: "incomplete", note: "Belum menyelesaikan modul Alur Billing & Kasir.", approvedBy: dmFbsJkt, approvedAt: inc2At, autosavedAt: addMs(inc2At, -2 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: citra, dmId: dmFbsJkt, moduleId: fbs[3], status: "incomplete", note: "Belum menyelesaikan modul Alur Billing & Kasir.", createdAt: inc2At });

    const confirmAt = at(3, 0);
    const confirmNote = "Masa probation berakhir; 2 item belum tuntas dan 1 item perlu revisi. Paket dikirim parsial untuk keputusan HRD & GM.";
    const confirmLog = await confirmPackage({ propertyId: propJkt, traineeId: citra, department: "F&B Service", dmId: dmFbsJkt, filled: 7, approved: 7, total: 10, partial: true, note: confirmNote, confirmedAt: confirmAt });
    const aiAt = at(2, 12);
    const strengths = [
      "Kelengkapan pengisian checklist mencapai 70% (7/10 item terisi).",
      "Sebanyak 7 dari 10 item telah disetujui Duty Manager (70%).",
      "Trainee mengisi catatan reflektif pada 10 item checklist.",
    ];
    const gaps = [
      "Paket dikirim secara parsial: 7/10 item disetujui dan 3 item belum terisi.",
      "2 item ditandai Belum Lengkap: Tur Properti dan Alur Billing & Kasir.",
      "1 item masih berstatus Perlu Revisi: Penanganan Keluhan di Restoran.",
      "Kesiapan keseluruhan berada di bawah ambang 60 sehingga perlu rencana perbaikan terarah.",
    ];
    await insertAiSummary({
      propertyId: propJkt,
      traineeId: citra,
      score: 56,
      strengths,
      gaps,
      action: "Perpanjang Probation",
      summaryText:
        "Trainee mengisi 7 dari 10 item (70%), dengan 7 item disetujui Duty Manager (70%). Paket dikonfirmasi secara parsial dengan 1 item revisi dan 2 item belum lengkap. Readiness score berbasis aturan adalah 56/100 dengan rekomendasi Perpanjang Probation. Rekomendasi ini bersifat pendamping; keputusan akhir tetap berada pada HRD dan GM.",
      evidence: [
        evidenceFromLog(confirmLog, "journey.confirmed", "Konfirmasi paket 7/10 item (parsial)", confirmAt),
        evidenceFromLog(confirmLog - 1, "submission.reviewed", "Tinjauan \"Alur Billing & Kasir\" (incomplete) — Belum menyelesaikan modul Alur Billing & Kasir.", inc2At),
        evidenceFromLog(confirmLog - 2, "submission.reviewed", "Tinjauan \"Penanganan Keluhan di Restoran\" (revision) — Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.", revAt),
        evidenceFromLog(confirmLog - 3, "submission.reviewed", "Tinjauan \"Pengetahuan Menu & Upselling\" (approved)", addMs(at(4, 0), 6 * 5 * MINUTE)),
      ],
      model: "rule-based-v1",
      generatedBy: hrdJkt,
      updatedAt: aiAt,
    });
    await logAudit({ propertyId: propJkt, actorId: hrdJkt, action: "ai.generated", targetType: "ai_summary", targetId: citra, metadata: { readiness_score: 56, recommended_action: "Perpanjang Probation", model: "rule-based-v1", evidence_count: 4 }, createdAt: aiAt });
  }

  // ============================================================
  // SCENARIO 4 — Dwi Anggraini (JKT, HK): revisi berulang, belum dikonfirmasi
  // ============================================================
  {
    const ob = modJkt.onboarding;
    const hk = modJkt.byDept.HK;
    let idx = 0;
    const t = (i: number) => addMs(at(8, 0), i * 10 * MINUTE);
    // onboarding 0-2 approved
    for (let i = 0; i < 3; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: dwi, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Tercapai.", approvedBy: dmHkJkt, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propJkt, traineeId: dwi, dmId: dmHkJkt, moduleId: ob[i], status: "approved", note: "Tercapai.", createdAt: reviewedAt });
    }
    // onboarding 3 revision
    const obRevAt = t(idx++);
    await upsertSubmission({ userId: dwi, moduleId: ob[3], checked: true, notes: "Sudah membaca standar kebersihan area kerja.", status: "revision", note: "Lengkapi contoh penerapan standar kebersihan di area lobby dan toilet publik.", approvedBy: dmHkJkt, approvedAt: obRevAt, autosavedAt: addMs(obRevAt, -2 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: dwi, dmId: dmHkJkt, moduleId: ob[3], status: "revision", note: "Lengkapi contoh penerapan standar kebersihan di area lobby dan toilet publik.", createdAt: obRevAt });
    // onboarding 4-5 draft
    await upsertSubmission({ userId: dwi, moduleId: ob[4], checked: false, notes: "", status: "draft", autosavedAt: at(6, 0) });
    await upsertSubmission({ userId: dwi, moduleId: ob[5], checked: false, notes: "", status: "draft", autosavedAt: at(6, 0) });
    // HK 0: revision twice
    const hkRev1 = t(idx++);
    await upsertSubmission({ userId: dwi, moduleId: hk[0], checked: true, notes: "Sudah praktik membersihkan 4 kamar bersama senior.", status: "revision", note: "Area shower masih terlewat pada inspeksi; ulangi checklist kamar mandi.", approvedBy: dmHkJkt, approvedAt: hkRev1, autosavedAt: addMs(hkRev1, -3 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: dwi, dmId: dmHkJkt, moduleId: hk[0], status: "revision", note: "Area shower masih terlewat pada inspeksi; ulangi checklist kamar mandi.", createdAt: hkRev1 });
    const hkRev2 = at(5, 0);
    await logReview({ propertyId: propJkt, traineeId: dwi, dmId: dmHkJkt, moduleId: hk[0], status: "revision", note: "Masih ada dua temuan pada inspeksi kedua; belum konsisten menerapkan urutan pembersihan.", createdAt: hkRev2, previousStatus: "revision" });
    await run(
      "UPDATE submissions SET approval_note = ?, approved_at = ? WHERE user_id = ? AND module_id = ?",
      "Masih ada dua temuan pada inspeksi kedua; belum konsisten menerapkan urutan pembersihan.",
      hkRev2,
      dwi,
      hk[0],
    );
    // HK 1 revision
    const hkRev3 = t(idx++);
    await upsertSubmission({ userId: dwi, moduleId: hk[1], checked: true, notes: "Sudah membantu pencatatan linen kotor.", status: "revision", note: "Catatan stok amenities belum lengkap dan belum sesuai format par level.", approvedBy: dmHkJkt, approvedAt: hkRev3, autosavedAt: addMs(hkRev3, -2 * HOUR) });
    await logReview({ propertyId: propJkt, traineeId: dwi, dmId: dmHkJkt, moduleId: hk[1], status: "revision", note: "Catatan stok amenities belum lengkap dan belum sesuai format par level.", createdAt: hkRev3 });
    // HK 2 submitted
    await upsertSubmission({ userId: dwi, moduleId: hk[2], checked: true, notes: "Sudah melaporkan satu kerusakan AC melalui form maintenance.", status: "submitted", autosavedAt: hoursAgo(16) });
    // HK 3 draft
    await upsertSubmission({ userId: dwi, moduleId: hk[3], checked: false, notes: "", status: "draft", autosavedAt: at(5, 0) });
  }

  // ============================================================
  // SCENARIO 5 — Komang Aditya (DPS, FO): parsial terkonfirmasi + HRD verified, menunggu GM
  // ============================================================
  {
    const ob = modDps.onboarding;
    const fo = modDps.byDept.FO;
    let idx = 0;
    const t = (i: number) => addMs(at(6, 0), i * 5 * MINUTE);
    for (let i = 0; i < 5; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: komang, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Tercapai dengan baik.", approvedBy: dmFoDps, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propDps, traineeId: komang, dmId: dmFoDps, moduleId: ob[i], status: "approved", note: "Tercapai dengan baik.", createdAt: reviewedAt });
    }
    const incAt = t(idx++);
    await upsertSubmission({ userId: komang, moduleId: ob[5], checked: false, notes: "Tur properti terlewati karena sakit; belum dijadwalkan ulang.", status: "incomplete", note: "Belum menyelesaikan Tur Properti & Pengenalan Fasilitas.", approvedBy: dmFoDps, approvedAt: incAt, autosavedAt: addMs(incAt, -2 * HOUR) });
    await logReview({ propertyId: propDps, traineeId: komang, dmId: dmFoDps, moduleId: ob[5], status: "incomplete", note: "Belum menyelesaikan Tur Properti & Pengenalan Fasilitas.", createdAt: incAt });
    for (let i = 0; i < 3; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: komang, moduleId: fo[i], checked: true, notes: notePool[(i + 2) % notePool.length], status: "approved", note: "Sesuai standar.", approvedBy: dmFoDps, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propDps, traineeId: komang, dmId: dmFoDps, moduleId: fo[i], status: "approved", note: "Sesuai standar.", createdAt: reviewedAt });
    }
    const revAt = t(idx++);
    await upsertSubmission({ userId: komang, moduleId: fo[3], checked: true, notes: "Sudah mencoba membuat reservasi dan mengubah status kamar.", status: "revision", note: "Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.", approvedBy: dmFoDps, approvedAt: revAt, autosavedAt: addMs(revAt, -2 * HOUR) });
    await logReview({ propertyId: propDps, traineeId: komang, dmId: dmFoDps, moduleId: fo[3], status: "revision", note: "Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.", createdAt: revAt });

    const confirmAt = at(4, 0);
    const confirmNote = "Paket dikirim parsial: 8 item disetujui, 1 revisi, 1 belum lengkap.";
    const confirmLog = await confirmPackage({ propertyId: propDps, traineeId: komang, department: "FO", dmId: dmFoDps, filled: 9, approved: 8, total: 10, partial: true, note: confirmNote, confirmedAt: confirmAt });
    const aiAt = at(3, 0);
    const strengths = [
      "Kelengkapan pengisian checklist mencapai 90% (9/10 item terisi).",
      "Sebanyak 8 dari 10 item telah disetujui Duty Manager (80%).",
      "Trainee mengisi catatan reflektif pada 9 item checklist.",
    ];
    const gaps = [
      "Paket dikirim secara parsial: 8/10 item disetujui dan 1 item belum terisi.",
      "1 item ditandai Belum Lengkap: Tur Properti & Pengenalan Fasilitas.",
      "1 item masih berstatus Perlu Revisi: Opera PMS: Alur Dasar.",
    ];
    await insertAiSummary({
      propertyId: propDps,
      traineeId: komang,
      score: 71,
      strengths,
      gaps,
      action: "Perpanjang Probation",
      summaryText:
        "Trainee mengisi 9 dari 10 item (90%), dengan 8 item disetujui Duty Manager (80%). Paket dikonfirmasi secara parsial dengan 1 item revisi dan 1 item belum lengkap. Readiness score berbasis aturan adalah 71/100 dengan rekomendasi Perpanjang Probation. Rekomendasi ini bersifat pendamping; keputusan akhir tetap berada pada HRD dan GM.",
      evidence: [
        evidenceFromLog(confirmLog, "journey.confirmed", "Konfirmasi paket 8/10 item (parsial)", confirmAt),
        evidenceFromLog(confirmLog - 1, "submission.reviewed", "Tinjauan \"Opera PMS: Alur Dasar\" (revision) — Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.", revAt),
        evidenceFromLog(confirmLog - 2, "submission.reviewed", "Tinjauan \"Manajemen Reservasi & Kamar\" (approved)", addMs(at(6, 0), 7 * 5 * MINUTE)),
      ],
      model: "rule-based-v1",
      generatedBy: hrdDps,
      updatedAt: aiAt,
    });
    await logAudit({ propertyId: propDps, actorId: hrdDps, action: "ai.generated", targetType: "ai_summary", targetId: komang, metadata: { readiness_score: 71, recommended_action: "Perpanjang Probation", model: "rule-based-v1", evidence_count: 3 }, createdAt: aiAt });
    const hrdAt = at(1, 0);
    await logAudit({ propertyId: propDps, actorId: hrdDps, action: "evaluation.hrd_verified", targetType: "final_decision", targetId: komang, metadata: { trainee_id: komang }, createdAt: hrdAt });
    await run(
      `INSERT INTO final_decisions
         (property_id, trainee_id, hrd_approved_by, hrd_approved_at, gm_approved_by, gm_approved_at, decision, notes, updated_at)
       VALUES (?, ?, ?, ?, NULL, NULL, NULL, '', ?)`,
      propDps,
      komang,
      hrdDps,
      hrdAt,
      hrdAt,
    );
  }

  // ============================================================
  // SCENARIO 6 — Putu Indah (DPS, F&B Service): masih berjalan
  // ============================================================
  {
    const ob = modDps.onboarding;
    const fbs = modDps.byDept["F&B Service"];
    let idx = 0;
    const t = (i: number) => addMs(at(2, 0), i * 5 * MINUTE);
    for (let i = 0; i < 4; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: putuIndah, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Baik.", approvedBy: dmFbsDps, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -2 * HOUR) });
      await logReview({ propertyId: propDps, traineeId: putuIndah, dmId: dmFbsDps, moduleId: ob[i], status: "approved", note: "Baik.", createdAt: reviewedAt });
    }
    await upsertSubmission({ userId: putuIndah, moduleId: ob[4], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
    await upsertSubmission({ userId: putuIndah, moduleId: ob[5], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
    const fbs0At = t(idx++);
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[0], checked: true, notes: "Sudah menerapkan standar penyambutan tamu saat shift pagi.", status: "approved", note: "Sesuai standar.", approvedBy: dmFbsDps, approvedAt: fbs0At, autosavedAt: addMs(fbs0At, -2 * HOUR) });
    await logReview({ propertyId: propDps, traineeId: putuIndah, dmId: dmFbsDps, moduleId: fbs[0], status: "approved", note: "Sesuai standar.", createdAt: fbs0At });
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[1], checked: true, notes: "Sedang mempelajari daftar menu baru dan rekomendasi pairing.", status: "submitted", autosavedAt: hoursAgo(12) });
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[2], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[3], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
  }

  // 6. Contoh audit autentikasi operasional
  await logAudit({ propertyId: propJkt, actorId: hrdJkt, action: "auth.login_success", targetType: "user", targetId: hrdJkt, metadata: { username: "hrd.jkt" }, createdAt: at(5, 2) });
  await logAudit({ propertyId: propJkt, actorId: hrdJkt, action: "user.created", targetType: "user", targetId: bima, metadata: { username: "trainee.b.jkt", role: "trainee", department: "FO" }, createdAt: at(27, 0) });
  await logAudit({ propertyId: propJkt, actorId: hrdJkt, action: "certificate.template_updated", targetType: "certificate_template", targetId: tplJkt, metadata: { accent_color: "#00704A", certificate_prefix: "HIE-JKT/LJ" }, createdAt: at(50, 0) });
  await logAudit({ propertyId: propDps, actorId: null, action: "auth.login_failed", targetType: "user", targetId: putuIndah, metadata: { username: "trainee.p.dps", reason: "PIN salah" }, createdAt: at(3, 5) });
  await logAudit({ propertyId: propDps, actorId: putuIndah, action: "auth.login_success", targetType: "user", targetId: putuIndah, metadata: { username: "trainee.p.dps" }, createdAt: at(3, 3) });
  await logAudit({ propertyId: propDps, actorId: putuIndah, action: "auth.pin_changed", targetType: "user", targetId: putuIndah, metadata: { username: "trainee.p.dps" }, createdAt: at(3, 2.9) });

  // keep TS aware these IDs are intentionally seeded
  void hrdJkt2;
  void dmFoDps;
  void DEPARTMENT_SLUGS;
}

let emptySeedPromise: Promise<void> | null = null;
const SEED_LOCK_KEY = 728_461_905;

// Dipanggil oleh lapisan database saat tabel properties masih kosong
// (mis. pertama kali deploy ke Neon / Vercel).
export async function seedIfEmpty(): Promise<void> {
  if (emptySeedPromise) return emptySeedPromise;
  emptySeedPromise = (async () => {
    let seeded = false;
    // Kunci transaksi + cek ulang di dalam transaksi mencegah dua instance serverless
    // melakukan seed ganda saat database baru pertama kali dibuat.
    await transaction(async () => {
      await get("SELECT pg_advisory_xact_lock(?) AS locked", SEED_LOCK_KEY);
      const existing = await get<{ c: number }>("SELECT COUNT(*) AS c FROM properties");
      if (Number(existing?.c ?? 0) > 0) return;
      await seed();
      seeded = true;
    });
    if (seeded) {
      console.log("[seed] Database kosong terdeteksi: data demo awal berhasil dibuat.");
    }
  })().finally(() => {
    emptySeedPromise = null;
  });
  return emptySeedPromise;
}

async function main(): Promise<void> {
  // Seed CLI mengelola datanya sendiri; jangan memicu auto-seed saat inisialisasi koneksi.
  process.env.AUTO_SEED = "false";
  const force = process.argv.includes("--force");
  const existing = await get<{ c: number }>("SELECT COUNT(*) AS c FROM properties");
  if (Number(existing?.c ?? 0) > 0 && !force) {
    console.log("[seed] Database sudah berisi data. Melewati seed (gunakan --force untuk reset).");
    return;
  }
  if (force) {
    console.log("[seed] --force terdeteksi: mereset seluruh tabel.");
    await resetDatabase();
  }
  await transaction(async () => seed());
  const counts = {
    properties: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM properties"))?.c,
    users: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM users"))?.c,
    modules: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM modules"))?.c,
    submissions: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM submissions"))?.c,
    confirmations: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM journey_confirmations"))?.c,
    aiSummaries: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM ai_summaries"))?.c,
    certificates: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM certificates"))?.c,
    auditLogs: (await get<{ c: number }>("SELECT COUNT(*) AS c FROM audit_logs"))?.c,
  };
  console.log("[seed] Selesai:", counts);
  console.log(`[seed] Login operasional: lihat halaman /login (PIN demo: ${DEMO_PIN}).`);
}

function loadLocalEnv(): void {
  try {
    const loader = (process as unknown as { loadEnvFile?: (path?: string) => void }).loadEnvFile;
    if (typeof loader === "function") loader.call(process, ".env");
  } catch {
    // .env opsional (mis. di CI/Vercel env sudah disuntikkan).
  }
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  /(^|[\\/])seed\.(ts|mts|cts|js|mjs|cjs)$/i.test(process.argv[1]);

if (isDirectRun) {
  loadLocalEnv();
  main().catch((error) => {
    console.error("[seed] Gagal:", error);
    process.exitCode = 1;
  });
}
