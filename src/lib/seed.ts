import bcrypt from "bcryptjs";
import { logAudit } from "./audit";
import { DEMO_PIN, DEPARTMENT_SLUGS } from "./constants";
import { get, resetDatabase, run, transaction } from "./db";
import { isParticipantRole, type EvidenceRef } from "./types";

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

type DepartmentModuleSeed = { title: string; description: string; division: string };

const DEPARTMENT_MODULES: Record<string, DepartmentModuleSeed[]> = {
  FO: [
    // GSE — Guest Service Executive
    { division: "GSE", title: "Standar Check-in & Check-out", description: "Langkah layanan arrival, verifikasi identitas, dan departure tamu." },
    { division: "GSE", title: "Standar Check-out & Late Check-out", description: "Prosedur keberangkatan tamu, pemeriksaan tagihan, dan penanganan late check-out." },
    { division: "GSE", title: "Prosedur Check-in Grup & Korporat", description: "Alur check-in rombongan, kode reservasi korporat, dan koordinasi kesiapan kamar." },
    { division: "GSE", title: "Opera PMS: Alur Dasar", description: "Pemahaman alur kerja dasar sistem properti tanpa integrasi langsung ke database produksi." },
    // TO — Telephone Operator
    { division: "TO", title: "Operator Telepon & Etika Komunikasi", description: "Standar menjawab panggilan, intonasi, dan pencatatan pesan tamu." },
    { division: "TO", title: "Penanganan Permintaan Tamu via Telepon", description: "Menyampaikan permintaan tamu ke departemen terkait dan memastikan tindak lanjut." },
    { division: "TO", title: "Sistem PABX & Pengalihan Panggilan", description: "Penggunaan telepon internal, transfer panggilan, dan penanganan saluran darurat." },
    // Bellmaid/Bellman
    { division: "Bellmaid/Bellman", title: "Layanan Bagasi & Penyimpanan Barang Tamu", description: "Pengelolaan bagasi, label barang, dan prosedur penitipan barang tamu." },
    { division: "Bellmaid/Bellman", title: "Pengantaran Tamu & Fasilitas Kamar", description: "Mengantar tamu ke kamar serta menjelaskan fasilitas utama properti." },
    { division: "Bellmaid/Bellman", title: "Standar Grooming & Etika Bellman", description: "Penampilan, sikap, dan komunikasi profesional saat melayani tamu." },
    // GSO — Guest Service Officer
    { division: "GSO", title: "Penanganan Keluhan Tamu", description: "Teknik mendengar aktif, empati, eskalasi, dan pencatatan keluhan tamu." },
    { division: "GSO", title: "Koordinasi VIP & Tamu Khusus", description: "Persiapan penyambutan tamu VIP, preferensi tamu, dan koordinasi lintas divisi." },
    { division: "GSO", title: "Komunikasi Antar-departemen & Log Harian", description: "Serah terima shift, pencatatan kejadian, dan koordinasi operasional harian." },
    // LA — Lobby Attendant
    { division: "LA", title: "Standar Layanan Lobby & Concierge", description: "Peran lobby attendant, penyambutan tamu, dan layanan informasi di area lobby." },
    { division: "LA", title: "Informasi Fasilitas Hotel & Area Sekitar", description: "Pengetahuan fasilitas properti, layanan tamu, dan rekomendasi area sekitar." },
    // Reservasi
    { division: "Reservasi", title: "Manajemen Reservasi & Kamar", description: "Membaca status kamar, mengelola perubahan reservasi, dan koordinasi dengan Housekeeping." },
    { division: "Reservasi", title: "Prosedur Pembatalan & Perubahan Reservasi", description: "Kebijakan pembatalan, perubahan tanggal, dan komunikasi dengan tamu serta agen." },
  ],
  IT: [
    { division: "IT Support", title: "Troubleshooting Perangkat Front Office", description: "Diagnosis gangguan printer, POS, dan workstation area front office." },
    { division: "IT Support", title: "Helpdesk & Pengelolaan Tiket Insiden", description: "Pencatatan tiket, prioritas penanganan, dan komunikasi status perbaikan ke pengguna." },
    { division: "Network & Infrastructure", title: "Jaringan & Perangkat Properti", description: "Topologi jaringan dasar, Wi-Fi tamu, dan penanganan gangguan perangkat." },
    { division: "Application & System", title: "Manajemen Akun & Hak Akses", description: "Prinsip least privilege, pembuatan akun, dan pencabutan akses secara terkendali." },
    { division: "Cyber Security", title: "Keamanan Siber & UU PDP", description: "Perlindungan data tamu, phishing, kata sandi kuat, dan pelaporan insiden keamanan." },
  ],
  HK: [
    { division: "Room Attendant", title: "Standar Kebersihan Kamar", description: "Urutan pembersihan kamar, standar inspeksi, dan kriteria kamar siap jual." },
    { division: "Linen", title: "Tata Cara Linen & Amenities", description: "Pengelolaan linen bersih/kotor, stok amenities, dan pencatatan kehilangan." },
    { division: "Public Area", title: "Pelaporan Kerusakan & Maintenance", description: "Identifikasi kerusakan dan alur pelaporan cepat ke tim Engineering." },
    { division: "Public Area", title: "Keselamatan Bahan Kimia", description: "Penanganan, pencampuran, penyimpanan, dan APD untuk bahan pembersih." },
    { division: "Laundry", title: "Prosedur Laundry & Dry Cleaning", description: "Sortir pakaian tamu, pemilihan program mesin, dan kontrol kualitas hasil cuci." },
  ],
  Marketing: [
    { division: "Content & Design", title: "Brand Guidelines & Tone of Voice", description: "Penerapan identitas merek IHG dan gaya komunikasi di kanal properti." },
    { division: "Content & Design", title: "Fotografi & Konten Promosi", description: "Standar visual, persetujuan konten, dan dokumentasi event properti." },
    { division: "Digital Marketing", title: "Pengelolaan Media Sosial Properti", description: "Kalender konten, moderasi komentar, dan standar respons tamu daring." },
    { division: "Digital Marketing", title: "Evaluasi Kampanye & Laporan", description: "Membaca metrik dasar kampanye dan menyusun laporan kinerja sederhana." },
    { division: "Public Relations", title: "Media Relations & Komunitas", description: "Membangun hubungan dengan media lokal, komunitas, dan mitra properti." },
  ],
  "F&B Product": [
    { division: "Hot Kitchen", title: "Standar Resep & Presentasi Hidangan", description: "Konsistensi resep, plating, dan kontrol kualitas sebelum hidangan disajikan." },
    { division: "Commissary", title: "Kontrol Porsi & Food Cost", description: "Standar porsi, pencatatan waste, dan kesadaran biaya bahan baku." },
    { division: "Steward", title: "Higiene & HACCP Dasar", description: "Suhu penyimpanan, cross-contamination, dan kebersihan area dapur." },
    { division: "Commissary", title: "Pengelolaan Stok Dapur", description: "Stock opname, FIFO/FEFO, dan koordinasi kebutuhan bahan dengan purchasing." },
    { division: "Pastry & Bakery", title: "Dasar Pastry & Bakery", description: "Pengukuran bahan, teknik dasar adonan, dan standar penyajian pastry." },
  ],
  "F&B Service": [
    { division: "Restaurant", title: "Standar Penyambutan & Table Setting", description: "Grooming, greeting, seating, dan penataan meja sesuai standar layanan." },
    { division: "Restaurant", title: "Pengetahuan Menu & Upselling", description: "Menjelaskan menu, rekomendasi pairing, dan teknik upsell yang natural." },
    { division: "Restaurant", title: "Penanganan Keluhan di Restoran", description: "Respon cepat terhadap keluhan tamu dan eskalasi ke supervisor." },
    { division: "Cashier", title: "Alur Billing & Kasir", description: "Penutupan bill, metode pembayaran, dan rekonsiliasi kasir akhir shift." },
  ],
  HRD: [
    { division: "Recruitment", title: "Rekrutmen & Onboarding Staf", description: "Alur seleksi, penawaran kerja, dan orientasi karyawan baru." },
    { division: "Payroll & Administration", title: "Administrasi Kehadiran & Payroll", description: "Pencatatan absensi, lembur, dan kesiapan data penggajian." },
    { division: "Employee Relations", title: "Hubungan Industrial & Disiplin", description: "Penanganan pelanggaran, dokumentasi, dan komunikasi kebijakan perusahaan." },
    { division: "Training & Development", title: "Pengembangan Pelatihan & Evaluasi", description: "Identifikasi kebutuhan pelatihan dan evaluasi dampak program learning." },
    { division: "General Affairs", title: "Administrasi Umum & Fasilitas Kantor", description: "Pengelolaan inventaris kantor, kebutuhan operasional, dan koordinasi vendor." },
  ],
  Finance: [
    { division: "Cashier", title: "Prosedur Kas & Bank", description: "Pengelolaan petty cash, rekonsiliasi bank, dan pemisahan tugas." },
    { division: "Accounting", title: "Rekonsiliasi & Pelaporan Harian", description: "Pencocokan transaksi harian dan penyusunan laporan keuangan dasar." },
    { division: "Purchasing", title: "Pengadaan & Verifikasi Invoice", description: "Pemeriksaan dokumen pengadaan, persetujuan, dan pembayaran vendor." },
    { division: "Internal Audit", title: "Kontrol Internal & Audit", description: "Prinsip kontrol internal, jejak audit, dan kesiapan dokumen pemeriksaan." },
    { division: "Cost Control", title: "Analisis Biaya & Anggaran", description: "Pemantauan biaya operasional, varians anggaran, dan laporan efisiensi." },
  ],
};

function findModuleId(department: string, ids: number[], title: string): number {
  const index = DEPARTMENT_MODULES[department]?.findIndex((mod) => mod.title === title) ?? -1;
  if (index < 0 || ids[index] === undefined) {
    throw new Error(`[seed] Modul tidak ditemukan: ${department} / ${title}`);
  }
  return ids[index];
}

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
  const isParticipant = isParticipantRole(user.role);
  const trainingStart =
    user.trainingStartDate ?? (isParticipant ? now.slice(0, 10) : null);
  const trainingEnd =
    user.trainingEndDate ??
    (isParticipant ? addMs(now, 180 * DAY).slice(0, 10) : null);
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
          `INSERT INTO modules (property_id, scope, department, division, title, description, order_no, is_active, created_at)
           VALUES (?, 'department', ?, ?, ?, ?, ?, 1, ?)`,
          propertyId,
          dept,
          mod.division ?? null,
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
  masteryPercent: number;
  strengths: string[];
  gaps: string[];
  summaryText: string;
  evidence: EvidenceRef[];
  model: string;
  generatedBy: number;
  updatedAt: string;
}

async function insertAiSummary(input: SeedAiInput): Promise<void> {
  const core = {
    readiness_score: input.masteryPercent,
    strengths: input.strengths,
    gaps: input.gaps,
    summary_text: input.summaryText,
    evidence_refs: input.evidence,
  };
  await run(
    `INSERT INTO ai_summaries
       (property_id, trainee_id, readiness_score, strengths_json, gaps_json, recommended_action,
        evidence_refs_json, summary_text, original_json, override_notes, override_by, is_overridden,
        model, generated_by, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, '', NULL, 0, ?, ?, ?, ?)`,
    input.propertyId,
    input.traineeId,
    input.masteryPercent,
    JSON.stringify(input.strengths),
    JSON.stringify(input.gaps),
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

  // 1. Properti tunggal
  const propNusaDua = await insertProperty(
    "Holiday Inn Resort",
    "Holiday Inn Resort Bali Nusa Dua",
    "DPSND",
    at(90, 0),
  );

  // 2. Akun operasional: Trainee, HRD Manager, General Manager
  const hrdNusaDua = await insertUser({ propertyId: propNusaDua, role: "hrd", email: "hrd.dps@ihg.example", username: "hrd.dps", fullName: "Made Ayu Wulandari", department: "HRD", isAnchorHrd: true, hash: pinHash, createdAt: at(70, 0) });
  const gmNusaDua = await insertUser({ propertyId: propNusaDua, role: "gm", email: "gm.dps@ihg.example", username: "gm.dps", fullName: "I Ketut Mahendra", hash: pinHash, createdAt: at(68, 0) });
  const alya = await insertUser({ propertyId: propNusaDua, role: "trainee", email: "alya.putri@ihg.example", username: "trainee.a.dps", fullName: "Alya Putri", department: "FO", cohort: "2026-Q4", gender: "Female", address: "Jl. Pratama No. 12, Tanjung Benoa, Badung, Bali", birthDate: "2004-03-14", hash: pinHash, createdAt: at(30, 0) });
  const bima = await insertUser({ propertyId: propNusaDua, role: "trainee", email: "bima.pratama@ihg.example", username: "trainee.b.dps", fullName: "Bima Pratama", department: "FO", cohort: "2026-Q4", gender: "Male", address: "Jl. Bypass Ngurah Rai No. 8, Jimbaran, Badung, Bali", birthDate: "2003-08-22", hash: pinHash, createdAt: at(27, 0) });
  const citra = await insertUser({ propertyId: propNusaDua, role: "trainee", email: "citra.lestari@ihg.example", username: "trainee.c.dps", fullName: "Citra Lestari", department: "F&B Service", cohort: "2026-Q4", gender: "Female", address: "Jl. Teuku Umar No. 21, Denpasar, Bali", birthDate: "2004-01-09", hash: pinHash, createdAt: at(28, 0) });
  const dwi = await insertUser({ propertyId: propNusaDua, role: "trainee", email: "dwi.anggraini@ihg.example", username: "trainee.d.dps", fullName: "Dwi Anggraini", department: "HK", cohort: "2026-Q4", gender: "Female", address: "Jl. Danau Poso No. 5, Sanur, Denpasar, Bali", birthDate: "2003-11-30", hash: pinHash, createdAt: at(26, 0) });
  const komang = await insertUser({ propertyId: propNusaDua, role: "trainee", email: "komang.aditya@ihg.example", username: "trainee.k.dps", fullName: "Komang Aditya", department: "FO", cohort: "2026-Q4", gender: "Male", address: "Jl. Danau Tamblingan No. 88, Denpasar, Bali", birthDate: "2004-07-02", hash: pinHash, createdAt: at(28, 0) });
  const putuIndah = await insertUser({ propertyId: propNusaDua, role: "trainee", email: "putu.indah@ihg.example", username: "trainee.p.dps", fullName: "Putu Indah", department: "F&B Service", cohort: "2026-Q4", gender: "Female", address: "Jl. Raya Nusa Dua Selatan No. 17, Nusa Dua, Badung, Bali", birthDate: "2005-02-18", hash: pinHash, createdAt: at(25, 0) });

  // 3. Template sertifikat
  const tplNusaDua = await upsertTemplate(propNusaDua, {
    hotelName: "Holiday Inn Resort Bali Nusa Dua",
    accent: "#1B365D",
    hr: "Made Ayu Wulandari",
    gm: "I Ketut Mahendra",
    prefix: "HIR-NDU/LJ",
  }, hrdNusaDua, at(50, 0));

  // 4. Modules
  const modNusaDua = await insertModules(propNusaDua, at(75, 0));

  const notePool = [
    "Memahami alur dan contoh penerapan di area kerja.",
    "Sudah observasi lapangan bersama senior; perlu konsistensi.",
    "Materi dipelajari dan diskusi dengan supervisor selesai.",
    "Praktik langsung dilakukan dua shift; kendala utama sudah dicatat.",
    "Paham standar dan dokumen pendukung yang perlu disiapkan.",
    "Akan mendalami kembali bagian eskalasi dan pelaporan.",
  ];

  // ============================================================
  // SCENARIO 1 — Alya Putri (Nusa Dua, FO): lengkap -> final -> sertifikat
  // ============================================================
  {
    const modules = [...modNusaDua.onboarding, ...modNusaDua.byDept.FO];
    const totalItems = modules.length;
    const confirmAt = at(11, 2);
    let lastReviewLogId = 0;
    let prevReviewLogId = 0;
    let lastReviewedAt = confirmAt;
    let prevReviewedAt = confirmAt;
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
        approvedBy: hrdNusaDua,
        approvedAt: reviewedAt,
        autosavedAt: addMs(reviewedAt, -2 * HOUR),
      });
      const reviewLogId = await logReview({
        propertyId: propNusaDua,
        traineeId: alya,
        dmId: hrdNusaDua,
        moduleId,
        status: "approved",
        note: "Sesuai standar; catatan belajar memadai.",
        createdAt: reviewedAt,
      });
      prevReviewLogId = lastReviewLogId;
      prevReviewedAt = lastReviewedAt;
      lastReviewLogId = reviewLogId;
      lastReviewedAt = reviewedAt;
    }
    const confirmLog = await logAudit({
      propertyId: propNusaDua,
      actorId: hrdNusaDua,
      action: "journey.confirmed",
      targetType: "trainee",
      targetId: alya,
      metadata: {
        trainee_id: alya,
        filled_count: totalItems,
        approved_count: totalItems,
        total_items: totalItems,
        is_partial: 0,
        note: "Seluruh item onboarding dan Front Office telah disetujui. Paket lengkap.",
      },
      createdAt: confirmAt,
    });
    await run(
      `INSERT INTO journey_confirmations
         (property_id, trainee_id, department, confirmed_by, filled_count, approved_count, total_items,
          is_partial, note, confirmed_at)
       VALUES (?, ?, 'FO', ?, ?, ?, ?, 0, ?, ?)`,
      propNusaDua,
      alya,
      hrdNusaDua,
      totalItems,
      totalItems,
      totalItems,
      "Seluruh item onboarding dan Front Office telah disetujui. Paket lengkap.",
      confirmAt,
    );
    const aiAt = at(10, 20);
    const strengths = [
      "Onboarding Umum: Orientasi Budaya & Values IHG; Kebijakan HR, Kode Etik & Tata Tertib; Keselamatan, Kesehatan Kerja & Keamanan; Standar Layanan Tamu & Kebersihan; Penggunaan Sistem Internal & Perlindungan Data Tamu; Tur Properti & Pengenalan Fasilitas",
      "GSE: Standar Check-in & Check-out; Standar Check-out & Late Check-out; Prosedur Check-in Grup & Korporat; Opera PMS: Alur Dasar",
      "TO: Operator Telepon & Etika Komunikasi; Penanganan Permintaan Tamu via Telepon; Sistem PABX & Pengalihan Panggilan",
      "Bellmaid/Bellman: Layanan Bagasi & Penyimpanan Barang Tamu; Pengantaran Tamu & Fasilitas Kamar; Standar Grooming & Etika Bellman",
      "GSO: Penanganan Keluhan Tamu; Koordinasi VIP & Tamu Khusus; Komunikasi Antar-departemen & Log Harian",
      "LA: Standar Layanan Lobby & Concierge; Informasi Fasilitas Hotel & Area Sekitar",
      "Reservasi: Manajemen Reservasi & Kamar; Prosedur Pembatalan & Perubahan Reservasi",
    ];
    const gaps: string[] = [];
    const summaryText =
      `Berdasarkan ${totalItems} item checklist, ${totalItems} item (100%) telah dicentang dan disetujui HRD. Penguasaan mencakup Onboarding Umum, GSE, TO, Bellmaid/Bellman, GSO, LA, dan Reservasi. Catatan training pada item yang dikuasai antara lain “Memahami alur dan contoh penerapan di area kerja.”; “Materi dipelajari dan diskusi dengan supervisor selesai.”. Tidak ada item yang belum dikuasai.`;
    const foSeed = DEPARTMENT_MODULES.FO;
    const lastFoModule = foSeed[foSeed.length - 1];
    const prevFoModule = foSeed[foSeed.length - 2];
    await insertAiSummary({
      propertyId: propNusaDua,
      traineeId: alya,
      masteryPercent: 100,
      strengths,
      gaps,
      summaryText,
      evidence: [
        evidenceFromLog(confirmLog, "journey.confirmed", `Konfirmasi paket ${totalItems}/${totalItems} item (lengkap)`, confirmAt),
        evidenceFromLog(lastReviewLogId, "submission.reviewed", `Tinjauan "${lastFoModule.title}" (approved)`, lastReviewedAt),
        evidenceFromLog(prevReviewLogId, "submission.reviewed", `Tinjauan "${prevFoModule.title}" (approved)`, prevReviewedAt),
      ],
      model: "rule-based-v2",
      generatedBy: hrdNusaDua,
      updatedAt: aiAt,
    });
    await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "ai.generated", targetType: "ai_summary", targetId: alya, metadata: { mastery_percent: 100, mastered_count: totalItems, unmastered_count: 0, model: "rule-based-v2", evidence_count: 3 }, createdAt: aiAt });
    const hrdAt = at(9, 0);
    await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "evaluation.hrd_verified", targetType: "final_decision", targetId: alya, metadata: { trainee_id: alya }, createdAt: hrdAt });
    const gmAt = at(7, 0);
    await logAudit({ propertyId: propNusaDua, actorId: gmNusaDua, action: "evaluation.finalized", targetType: "final_decision", targetId: alya, metadata: { trainee_id: alya, decision: "lanjut_kontrak", notes: "Kinerja konsisten dan seluruh checklist terverifikasi." }, createdAt: gmAt });
    await run(
      `INSERT INTO final_decisions
         (property_id, trainee_id, hrd_approved_by, hrd_approved_at, gm_approved_by, gm_approved_at, decision, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'lanjut_kontrak', ?, ?)`,
      propNusaDua,
      alya,
      hrdNusaDua,
      hrdAt,
      gmNusaDua,
      gmAt,
      "Kinerja konsisten dan seluruh checklist terverifikasi.",
      gmAt,
    );
    const certAt = addMs(gmAt, 2 * MINUTE);
    const certNumber = `HIR-NDU/LJ/${year}/0001`;
    await run(
      `INSERT INTO certificates (property_id, trainee_id, template_id, certificate_number, issued_at)
       VALUES (?, ?, ?, ?, ?)`,
      propNusaDua,
      alya,
      tplNusaDua,
      certNumber,
      certAt,
    );
    await logAudit({ propertyId: propNusaDua, actorId: gmNusaDua, action: "certificate.issued", targetType: "certificate", targetId: alya, metadata: { trainee_id: alya, certificate_number: certNumber, template_id: tplNusaDua }, createdAt: certAt });
  }

  // ============================================================
  // SCENARIO 2 — Bima Pratama (Nusa Dua, FO): terisi sebagian, belum dikonfirmasi
  // ============================================================
  {
    const ob = modNusaDua.onboarding;
    const fo = modNusaDua.byDept.FO;
    let reviewIndex = 0;
    const reviewed = (moduleId: number, index: number) => addMs(at(4, 0), index * 5 * MINUTE);
    // 5 onboarding approved
    for (let i = 0; i < 5; i += 1) {
      const reviewedAt = reviewed(ob[i], reviewIndex++);
      await upsertSubmission({ userId: bima, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Baik, lanjutkan.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: bima, dmId: hrdNusaDua, moduleId: ob[i], status: "approved", note: "Baik, lanjutkan.", createdAt: reviewedAt });
    }
    // onboarding 6: submitted
    await upsertSubmission({ userId: bima, moduleId: ob[5], checked: true, notes: "Tur properti selesai; menunggu konfirmasi pemahaman fasilitas.", status: "submitted", note: "", approvedBy: null, approvedAt: null, autosavedAt: hoursAgo(20) });
    // FO: 2 approved lintas divisi (GSE dan TO)
    const foModule = (title: string) => findModuleId("FO", fo, title);
    const approvedFoModules = [
      { moduleId: foModule("Standar Check-in & Check-out"), notes: notePool[2] },
      { moduleId: foModule("Operator Telepon & Etika Komunikasi"), notes: notePool[3] },
    ];
    for (let i = 0; i < approvedFoModules.length; i += 1) {
      const entry = approvedFoModules[i];
      const reviewedAt = reviewed(entry.moduleId, reviewIndex++);
      await upsertSubmission({ userId: bima, moduleId: entry.moduleId, checked: true, notes: entry.notes, status: "approved", note: "Sesuai standar front office.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -4 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: bima, dmId: hrdNusaDua, moduleId: entry.moduleId, status: "approved", note: "Sesuai standar front office.", createdAt: reviewedAt });
    }
    // FO: 1 revision (GSO)
    const complaintId = foModule("Penanganan Keluhan Tamu");
    const revAt = reviewed(complaintId, reviewIndex++);
    await upsertSubmission({ userId: bima, moduleId: complaintId, checked: true, notes: "Sudah menangani dua keluhan tamu terkait kebersihan kamar.", status: "revision", note: "Tambahkan langkah eskalasi ke Housekeeping dan pencatatan di log keluhan.", approvedBy: hrdNusaDua, approvedAt: revAt, autosavedAt: addMs(revAt, -5 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: bima, dmId: hrdNusaDua, moduleId: complaintId, status: "revision", note: "Tambahkan langkah eskalasi ke Housekeeping dan pencatatan di log keluhan.", createdAt: revAt });
    // FO: 1 draft/unchecked (Bellmaid/Bellman)
    const draftId = foModule("Layanan Bagasi & Penyimpanan Barang Tamu");
    await upsertSubmission({ userId: bima, moduleId: draftId, checked: false, notes: "", status: "draft", note: "", approvedBy: null, approvedAt: null, autosavedAt: at(2, 0) });
  }

  // ============================================================
  // SCENARIO 3 — Citra Lestari (Nusa Dua, F&B Service): paket parsial terkonfirmasi + AI
  // ============================================================
  {
    const ob = modNusaDua.onboarding;
    const fbs = modNusaDua.byDept["F&B Service"];
    let idx = 0;
    const t = (i: number) => addMs(at(4, 0), i * 5 * MINUTE);
    // onboarding 0-4 approved
    for (let i = 0; i < 5; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: citra, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Tercapai.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: citra, dmId: hrdNusaDua, moduleId: ob[i], status: "approved", note: "Tercapai.", createdAt: reviewedAt });
    }
    // onboarding 5 incomplete (unchecked)
    const inc1At = t(idx++);
    await upsertSubmission({ userId: citra, moduleId: ob[5], checked: false, notes: "Belum sempat mengikuti tur properti lengkap karena jadwal shift.", status: "incomplete", note: "Belum menyelesaikan modul Tur Properti & Pengenalan Fasilitas.", approvedBy: hrdNusaDua, approvedAt: inc1At, autosavedAt: addMs(inc1At, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: citra, dmId: hrdNusaDua, moduleId: ob[5], status: "incomplete", note: "Belum menyelesaikan modul Tur Properti & Pengenalan Fasilitas.", createdAt: inc1At });
    // fbs 0-1 approved
    for (let i = 0; i < 2; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: citra, moduleId: fbs[i], checked: true, notes: notePool[(i + 1) % notePool.length], status: "approved", note: "Praktik layanan sudah konsisten.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -2 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: citra, dmId: hrdNusaDua, moduleId: fbs[i], status: "approved", note: "Praktik layanan sudah konsisten.", createdAt: reviewedAt });
    }
    // fbs 2 revision
    const revAt = t(idx++);
    await upsertSubmission({ userId: citra, moduleId: fbs[2], checked: true, notes: "Sudah mendampingi supervisor menangani satu keluhan rasa hidangan.", status: "revision", note: "Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.", approvedBy: hrdNusaDua, approvedAt: revAt, autosavedAt: addMs(revAt, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: citra, dmId: hrdNusaDua, moduleId: fbs[2], status: "revision", note: "Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.", createdAt: revAt });
    // fbs 3 incomplete (unchecked)
    const inc2At = t(idx++);
    await upsertSubmission({ userId: citra, moduleId: fbs[3], checked: false, notes: "Belum mendapatkan akses praktik kasir di akhir masa probation.", status: "incomplete", note: "Belum menyelesaikan modul Alur Billing & Kasir.", approvedBy: hrdNusaDua, approvedAt: inc2At, autosavedAt: addMs(inc2At, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: citra, dmId: hrdNusaDua, moduleId: fbs[3], status: "incomplete", note: "Belum menyelesaikan modul Alur Billing & Kasir.", createdAt: inc2At });

    const confirmAt = at(3, 0);
    const confirmNote = "Masa probation berakhir; 2 item belum tuntas dan 1 item perlu revisi. Paket dikirim parsial untuk keputusan HRD & GM.";
    const confirmLog = await confirmPackage({ propertyId: propNusaDua, traineeId: citra, department: "F&B Service", dmId: hrdNusaDua, filled: 7, approved: 7, total: 10, partial: true, note: confirmNote, confirmedAt: confirmAt });
    const aiAt = at(2, 12);
    const strengths = [
      "Onboarding Umum: Orientasi Budaya & Values IHG; Kebijakan HR, Kode Etik & Tata Tertib; Keselamatan, Kesehatan Kerja & Keamanan; Standar Layanan Tamu & Kebersihan; Penggunaan Sistem Internal & Perlindungan Data Tamu",
      "Restaurant: Standar Penyambutan & Table Setting; Pengetahuan Menu & Upselling",
    ];
    const gaps = [
      "Tur Properti & Pengenalan Fasilitas (Onboarding Umum) — Belum lengkap — Catatan training: Belum sempat mengikuti tur properti lengkap karena jadwal shift. · Catatan HRD: Belum menyelesaikan modul Tur Properti & Pengenalan Fasilitas.",
      "Penanganan Keluhan di Restoran (Restaurant) — Perlu revisi — Catatan training: Sudah mendampingi supervisor menangani satu keluhan rasa hidangan. · Catatan HRD: Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.",
      "Alur Billing & Kasir (Cashier) — Belum lengkap — Catatan training: Belum mendapatkan akses praktik kasir di akhir masa probation. · Catatan HRD: Belum menyelesaikan modul Alur Billing & Kasir.",
    ];
    await insertAiSummary({
      propertyId: propNusaDua,
      traineeId: citra,
      masteryPercent: 70,
      strengths,
      gaps,
      summaryText:
        "Berdasarkan 10 item checklist, 7 item (70%) telah dicentang dan disetujui HRD. Penguasaan mencakup Onboarding Umum dan Restaurant. Catatan training pada item yang dikuasai antara lain “Memahami alur dan contoh penerapan di area kerja.”; “Materi dipelajari dan diskusi dengan supervisor selesai.”. 3 item belum dikuasai (2 belum lengkap, 1 perlu revisi).",
      evidence: [
        evidenceFromLog(confirmLog, "journey.confirmed", "Konfirmasi paket 7/10 item (parsial)", confirmAt),
        evidenceFromLog(confirmLog - 1, "submission.reviewed", "Tinjauan \"Alur Billing & Kasir\" (incomplete) — Belum menyelesaikan modul Alur Billing & Kasir.", inc2At),
        evidenceFromLog(confirmLog - 2, "submission.reviewed", "Tinjauan \"Penanganan Keluhan di Restoran\" (revision) — Perlu memperdalam pengetahuan menu dan prosedur kompensasi sebelum disetujui.", revAt),
        evidenceFromLog(confirmLog - 3, "submission.reviewed", "Tinjauan \"Pengetahuan Menu & Upselling\" (approved)", addMs(at(4, 0), 6 * 5 * MINUTE)),
      ],
      model: "rule-based-v2",
      generatedBy: hrdNusaDua,
      updatedAt: aiAt,
    });
    await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "ai.generated", targetType: "ai_summary", targetId: citra, metadata: { mastery_percent: 70, mastered_count: 7, unmastered_count: 3, model: "rule-based-v2", evidence_count: 4 }, createdAt: aiAt });
  }

  // ============================================================
  // SCENARIO 4 — Dwi Anggraini (Nusa Dua, HK): revisi berulang, belum dikonfirmasi
  // ============================================================
  {
    const ob = modNusaDua.onboarding;
    const hk = modNusaDua.byDept.HK;
    let idx = 0;
    const t = (i: number) => addMs(at(8, 0), i * 10 * MINUTE);
    // onboarding 0-2 approved
    for (let i = 0; i < 3; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: dwi, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Tercapai.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: dwi, dmId: hrdNusaDua, moduleId: ob[i], status: "approved", note: "Tercapai.", createdAt: reviewedAt });
    }
    // onboarding 3 revision
    const obRevAt = t(idx++);
    await upsertSubmission({ userId: dwi, moduleId: ob[3], checked: true, notes: "Sudah membaca standar kebersihan area kerja.", status: "revision", note: "Lengkapi contoh penerapan standar kebersihan di area lobby dan toilet publik.", approvedBy: hrdNusaDua, approvedAt: obRevAt, autosavedAt: addMs(obRevAt, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: dwi, dmId: hrdNusaDua, moduleId: ob[3], status: "revision", note: "Lengkapi contoh penerapan standar kebersihan di area lobby dan toilet publik.", createdAt: obRevAt });
    // onboarding 4-5 draft
    await upsertSubmission({ userId: dwi, moduleId: ob[4], checked: false, notes: "", status: "draft", autosavedAt: at(6, 0) });
    await upsertSubmission({ userId: dwi, moduleId: ob[5], checked: false, notes: "", status: "draft", autosavedAt: at(6, 0) });
    // HK 0: revision twice
    const hkRev1 = t(idx++);
    await upsertSubmission({ userId: dwi, moduleId: hk[0], checked: true, notes: "Sudah praktik membersihkan 4 kamar bersama senior.", status: "revision", note: "Area shower masih terlewat pada inspeksi; ulangi checklist kamar mandi.", approvedBy: hrdNusaDua, approvedAt: hkRev1, autosavedAt: addMs(hkRev1, -3 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: dwi, dmId: hrdNusaDua, moduleId: hk[0], status: "revision", note: "Area shower masih terlewat pada inspeksi; ulangi checklist kamar mandi.", createdAt: hkRev1 });
    const hkRev2 = at(5, 0);
    await logReview({ propertyId: propNusaDua, traineeId: dwi, dmId: hrdNusaDua, moduleId: hk[0], status: "revision", note: "Masih ada dua temuan pada inspeksi kedua; belum konsisten menerapkan urutan pembersihan.", createdAt: hkRev2, previousStatus: "revision" });
    await run(
      "UPDATE submissions SET approval_note = ?, approved_at = ? WHERE user_id = ? AND module_id = ?",
      "Masih ada dua temuan pada inspeksi kedua; belum konsisten menerapkan urutan pembersihan.",
      hkRev2,
      dwi,
      hk[0],
    );
    // HK 1 revision
    const hkRev3 = t(idx++);
    await upsertSubmission({ userId: dwi, moduleId: hk[1], checked: true, notes: "Sudah membantu pencatatan linen kotor.", status: "revision", note: "Catatan stok amenities belum lengkap dan belum sesuai format par level.", approvedBy: hrdNusaDua, approvedAt: hkRev3, autosavedAt: addMs(hkRev3, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: dwi, dmId: hrdNusaDua, moduleId: hk[1], status: "revision", note: "Catatan stok amenities belum lengkap dan belum sesuai format par level.", createdAt: hkRev3 });
    // HK 2 submitted
    await upsertSubmission({ userId: dwi, moduleId: hk[2], checked: true, notes: "Sudah melaporkan satu kerusakan AC melalui form maintenance.", status: "submitted", autosavedAt: hoursAgo(16) });
    // HK 3 draft
    await upsertSubmission({ userId: dwi, moduleId: hk[3], checked: false, notes: "", status: "draft", autosavedAt: at(5, 0) });
  }

  // ============================================================
  // SCENARIO 5 — Komang Aditya (Nusa Dua, FO): parsial terkonfirmasi + HRD verified, menunggu GM
  // ============================================================
  {
    const ob = modNusaDua.onboarding;
    const fo = modNusaDua.byDept.FO;
    const totalItems = ob.length + fo.length;
    const filledCount = 21;
    const approvedCount = 20;
    let idx = 0;
    const t = (i: number) => addMs(at(6, 0), i * 5 * MINUTE);
    for (let i = 0; i < 5; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: komang, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Tercapai dengan baik.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: komang, dmId: hrdNusaDua, moduleId: ob[i], status: "approved", note: "Tercapai dengan baik.", createdAt: reviewedAt });
    }
    const incAt = t(idx++);
    await upsertSubmission({ userId: komang, moduleId: ob[5], checked: false, notes: "Tur properti terlewati karena sakit; belum dijadwalkan ulang.", status: "incomplete", note: "Belum menyelesaikan Tur Properti & Pengenalan Fasilitas.", approvedBy: hrdNusaDua, approvedAt: incAt, autosavedAt: addMs(incAt, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: komang, dmId: hrdNusaDua, moduleId: ob[5], status: "incomplete", note: "Belum menyelesaikan Tur Properti & Pengenalan Fasilitas.", createdAt: incAt });
    let prescreenLogId = 0;
    let prescreenAt = incAt;
    for (let i = 0; i < 3; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: komang, moduleId: fo[i], checked: true, notes: notePool[(i + 2) % notePool.length], status: "approved", note: "Sesuai standar.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      const reviewLogId = await logReview({ propertyId: propNusaDua, traineeId: komang, dmId: hrdNusaDua, moduleId: fo[i], status: "approved", note: "Sesuai standar.", createdAt: reviewedAt });
      if (i === 2) {
        prescreenLogId = reviewLogId;
        prescreenAt = reviewedAt;
      }
    }
    const revAt = t(idx++);
    await upsertSubmission({ userId: komang, moduleId: fo[3], checked: true, notes: "Sudah mencoba membuat reservasi dan mengubah status kamar.", status: "revision", note: "Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.", approvedBy: hrdNusaDua, approvedAt: revAt, autosavedAt: addMs(revAt, -2 * HOUR) });
    const revLogId = await logReview({ propertyId: propNusaDua, traineeId: komang, dmId: hrdNusaDua, moduleId: fo[3], status: "revision", note: "Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.", createdAt: revAt });
    for (let i = 4; i < fo.length - 1; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: komang, moduleId: fo[i], checked: true, notes: notePool[(i + 2) % notePool.length], status: "approved", note: "Sesuai standar.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -3 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: komang, dmId: hrdNusaDua, moduleId: fo[i], status: "approved", note: "Sesuai standar.", createdAt: reviewedAt });
    }
    // 1 modul terakhir (divisi Reservasi) belum diisi.
    await upsertSubmission({ userId: komang, moduleId: fo[fo.length - 1], checked: false, notes: "", status: "draft", autosavedAt: at(3, 0) });

    const confirmAt = at(4, 0);
    const confirmNote = `Paket dikirim parsial: ${approvedCount} item disetujui, 1 revisi, 1 belum lengkap, dan 1 modul belum diisi.`;
    const confirmLog = await confirmPackage({ propertyId: propNusaDua, traineeId: komang, department: "FO", dmId: hrdNusaDua, filled: filledCount, approved: approvedCount, total: totalItems, partial: true, note: confirmNote, confirmedAt: confirmAt });
    const aiAt = at(3, 0);
    const strengths = [
      "Onboarding Umum: Orientasi Budaya & Values IHG; Kebijakan HR, Kode Etik & Tata Tertib; Keselamatan, Kesehatan Kerja & Keamanan; Standar Layanan Tamu & Kebersihan; Penggunaan Sistem Internal & Perlindungan Data Tamu",
      "GSE: Standar Check-in & Check-out; Standar Check-out & Late Check-out; Prosedur Check-in Grup & Korporat",
      "TO: Operator Telepon & Etika Komunikasi; Penanganan Permintaan Tamu via Telepon; Sistem PABX & Pengalihan Panggilan",
      "Bellmaid/Bellman: Layanan Bagasi & Penyimpanan Barang Tamu; Pengantaran Tamu & Fasilitas Kamar; Standar Grooming & Etika Bellman",
      "GSO: Penanganan Keluhan Tamu; Koordinasi VIP & Tamu Khusus; Komunikasi Antar-departemen & Log Harian",
      "LA: Standar Layanan Lobby & Concierge; Informasi Fasilitas Hotel & Area Sekitar",
      "Reservasi: Manajemen Reservasi & Kamar",
    ];
    const gaps = [
      "Tur Properti & Pengenalan Fasilitas (Onboarding Umum) — Belum lengkap — Catatan training: Tur properti terlewati karena sakit; belum dijadwalkan ulang. · Catatan HRD: Belum menyelesaikan Tur Properti & Pengenalan Fasilitas.",
      "Opera PMS: Alur Dasar (GSE) — Perlu revisi — Catatan training: Sudah mencoba membuat reservasi dan mengubah status kamar. · Catatan HRD: Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.",
      "Prosedur Pembatalan & Perubahan Reservasi (Reservasi) — Belum diisi",
    ];
    await insertAiSummary({
      propertyId: propNusaDua,
      traineeId: komang,
      masteryPercent: 87,
      strengths,
      gaps,
      summaryText:
        `Berdasarkan ${totalItems} item checklist, ${approvedCount} item (87%) telah dicentang dan disetujui HRD. Penguasaan mencakup Onboarding Umum, GSE, TO, Bellmaid/Bellman, GSO, LA, dan Reservasi. Catatan training pada item yang dikuasai antara lain “Materi dipelajari dan diskusi dengan supervisor selesai.”; “Paham standar dan dokumen pendukung yang perlu disiapkan.”. 3 item belum dikuasai (1 belum lengkap, 1 perlu revisi, 1 belum diisi).`,
      evidence: [
        evidenceFromLog(confirmLog, "journey.confirmed", `Konfirmasi paket ${approvedCount}/${totalItems} item (parsial)`, confirmAt),
        evidenceFromLog(revLogId, "submission.reviewed", "Tinjauan \"Opera PMS: Alur Dasar\" (revision) — Perlu latihan tambahan pada alur check-in grup dan kode reservasi korporat.", revAt),
        evidenceFromLog(prescreenLogId, "submission.reviewed", "Tinjauan \"Prosedur Check-in Grup & Korporat\" (approved)", prescreenAt),
      ],
      model: "rule-based-v2",
      generatedBy: hrdNusaDua,
      updatedAt: aiAt,
    });
    await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "ai.generated", targetType: "ai_summary", targetId: komang, metadata: { mastery_percent: 87, mastered_count: approvedCount, unmastered_count: totalItems - approvedCount, model: "rule-based-v2", evidence_count: 3 }, createdAt: aiAt });
    const hrdAt = at(1, 0);
    await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "evaluation.hrd_verified", targetType: "final_decision", targetId: komang, metadata: { trainee_id: komang }, createdAt: hrdAt });
    await run(
      `INSERT INTO final_decisions
         (property_id, trainee_id, hrd_approved_by, hrd_approved_at, gm_approved_by, gm_approved_at, decision, notes, updated_at)
       VALUES (?, ?, ?, ?, NULL, NULL, NULL, '', ?)`,
      propNusaDua,
      komang,
      hrdNusaDua,
      hrdAt,
      hrdAt,
    );
  }

  // ============================================================
  // SCENARIO 6 — Putu Indah (Nusa Dua, F&B Service): masih berjalan
  // ============================================================
  {
    const ob = modNusaDua.onboarding;
    const fbs = modNusaDua.byDept["F&B Service"];
    let idx = 0;
    const t = (i: number) => addMs(at(2, 0), i * 5 * MINUTE);
    for (let i = 0; i < 4; i += 1) {
      const reviewedAt = t(idx++);
      await upsertSubmission({ userId: putuIndah, moduleId: ob[i], checked: true, notes: notePool[i], status: "approved", note: "Baik.", approvedBy: hrdNusaDua, approvedAt: reviewedAt, autosavedAt: addMs(reviewedAt, -2 * HOUR) });
      await logReview({ propertyId: propNusaDua, traineeId: putuIndah, dmId: hrdNusaDua, moduleId: ob[i], status: "approved", note: "Baik.", createdAt: reviewedAt });
    }
    await upsertSubmission({ userId: putuIndah, moduleId: ob[4], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
    await upsertSubmission({ userId: putuIndah, moduleId: ob[5], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
    const fbs0At = t(idx++);
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[0], checked: true, notes: "Sudah menerapkan standar penyambutan tamu saat shift pagi.", status: "approved", note: "Sesuai standar.", approvedBy: hrdNusaDua, approvedAt: fbs0At, autosavedAt: addMs(fbs0At, -2 * HOUR) });
    await logReview({ propertyId: propNusaDua, traineeId: putuIndah, dmId: hrdNusaDua, moduleId: fbs[0], status: "approved", note: "Sesuai standar.", createdAt: fbs0At });
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[1], checked: true, notes: "Sedang mempelajari daftar menu baru dan rekomendasi pairing.", status: "submitted", autosavedAt: hoursAgo(12) });
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[2], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
    await upsertSubmission({ userId: putuIndah, moduleId: fbs[3], checked: false, notes: "", status: "draft", autosavedAt: at(1, 0) });
  }

  // 6. Contoh audit autentikasi operasional
  await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "auth.login_success", targetType: "user", targetId: hrdNusaDua, metadata: { username: "hrd.dps" }, createdAt: at(5, 2) });
  await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "user.created", targetType: "user", targetId: bima, metadata: { username: "trainee.b.dps", role: "trainee", department: "FO" }, createdAt: at(27, 0) });
  await logAudit({ propertyId: propNusaDua, actorId: hrdNusaDua, action: "certificate.template_updated", targetType: "certificate_template", targetId: tplNusaDua, metadata: { accent_color: "#1B365D", certificate_prefix: "HIR-NDU/LJ" }, createdAt: at(50, 0) });
  await logAudit({ propertyId: propNusaDua, actorId: null, action: "auth.login_failed", targetType: "user", targetId: putuIndah, metadata: { username: "trainee.p.dps", reason: "PIN salah" }, createdAt: at(3, 5) });
  await logAudit({ propertyId: propNusaDua, actorId: putuIndah, action: "auth.login_success", targetType: "user", targetId: putuIndah, metadata: { username: "trainee.p.dps" }, createdAt: at(3, 3) });
  await logAudit({ propertyId: propNusaDua, actorId: putuIndah, action: "auth.pin_changed", targetType: "user", targetId: putuIndah, metadata: { username: "trainee.p.dps" }, createdAt: at(3, 2.9) });

  // keep TS aware this ID is intentionally seeded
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
