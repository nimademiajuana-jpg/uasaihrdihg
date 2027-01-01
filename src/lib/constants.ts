export const APP_NAME = "IHG Learning Journey Tracker";

export const SESSION_COOKIE = "ihg_ops_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export const DEMO_PIN = "123456";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export const DEPARTMENT_SLUGS: Record<string, string> = {
  fo: "FO",
  it: "IT",
  hk: "HK",
  marketing: "Marketing",
  "fb-product": "F&B Product",
  "fb-service": "F&B Service",
  hrd: "HRD",
  finance: "Finance",
};

export const SLUG_BY_DEPARTMENT: Record<string, string> = Object.fromEntries(
  Object.entries(DEPARTMENT_SLUGS).map(([slug, dept]) => [dept, slug]),
);

export const DEPARTMENT_LABELS: Record<string, string> = {
  FO: "Front Office",
  IT: "Information Technology",
  HK: "Housekeeping",
  Marketing: "Marketing",
  "F&B Product": "F&B Product",
  "F&B Service": "F&B Service",
  HRD: "Human Resources",
  Finance: "Finance",
};

export const MAX_DIVISION_LENGTH = 60;
export const UNASSIGNED_DIVISION_LABEL = "Umum";

// Saran nama divisi/bagian per departemen. HRD tetap bisa mengetik nama lain
// karena struktur organisasi tiap properti bisa berbeda.
export const DIVISION_SUGGESTIONS: Record<string, readonly string[]> = {
  FO: ["GSE", "TO", "Bellmaid/Bellman", "GSO", "LA", "Reservasi", "Night Audit"],
  IT: ["IT Support", "Network & Infrastructure", "Application & System", "Cyber Security"],
  HK: ["Room Attendant", "Public Area", "Laundry", "Linen", "Housekeeping Supervisor"],
  Marketing: ["Digital Marketing", "Content & Design", "Public Relations", "Event & Promotion", "Revenue & Distribution"],
  "F&B Product": ["Hot Kitchen", "Cold Kitchen", "Pastry & Bakery", "Steward", "Commissary"],
  "F&B Service": ["Restaurant", "Banquet", "Room Service", "Bar & Lounge", "Cashier", "Host"],
  HRD: ["Recruitment", "Training & Development", "Payroll & Administration", "Employee Relations", "General Affairs"],
  Finance: ["Accounting", "Accounts Receivable", "Accounts Payable", "Cost Control", "Purchasing", "Cashier", "Internal Audit"],
};

export function departmentDivisionSuggestions(department: string | null | undefined): readonly string[] {
  if (!department) return [];
  return DIVISION_SUGGESTIONS[department] ?? [];
}

export const ROLE_LABELS: Record<string, string> = {
  hrd: "HRD Manager",
  gm: "General Manager",
  hrd_staff: "HRD Staff",
  supervisor: "Supervisor Departemen",
  trainee: "Trainee",
  probation: "Probation",
};

export const ROLE_OPTIONS = [
  { value: "trainee", label: "Trainee" },
  { value: "probation", label: "Probation" },
  { value: "supervisor", label: "Supervisor Departemen" },
  { value: "hrd_staff", label: "HRD Staff" },
];

export const APPROVAL_LABELS: Record<string, string> = {
  draft: "Belum Diisi",
  submitted: "Menunggu Tinjauan Supervisor",
  approved: "Approved",
  revision: "Perlu Revisi",
  incomplete: "Belum Lengkap",
};

export const APPROVAL_TONES: Record<string, "neutral" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  submitted: "neutral",
  approved: "success",
  revision: "warning",
  incomplete: "danger",
};

export const DECISION_LABELS: Record<string, string> = {
  lanjut_kontrak: "Lanjut Kontrak",
  perpanjang_probation: "Perpanjang Probation",
  tidak_dilanjutkan: "Tidak Dilanjutkan",
};

export const DECISION_TONES: Record<string, "success" | "warning" | "danger"> = {
  lanjut_kontrak: "success",
  perpanjang_probation: "warning",
  tidak_dilanjutkan: "danger",
};

export const RECOMMENDED_ACTIONS = [
  "Lanjut Kontrak",
  "Perpanjang Probation",
  "Tidak Dilanjutkan",
] as const;

export const ACTION_LABELS: Record<string, string> = {
  "auth.login_success": "Login berhasil",
  "auth.login_failed": "Login gagal",
  "auth.login_locked": "Akun terkunci sementara",
  "auth.logout": "Logout",
  "auth.pin_changed": "PIN diubah pengguna",
  "auth.pin_reset_by_hrd": "PIN direset HRD",
  "user.created": "Akun dibuat HRD",
  "user.activated": "Akun diaktifkan HRD",
  "user.deactivated": "Akun dinonaktifkan HRD",
  "user.deleted": "Akun dihapus HRD",
  "module.created": "Modul dibuat",
  "module.updated": "Modul diperbarui",
  "module.deleted": "Modul dihapus",
  "module.activated": "Modul diaktifkan",
  "module.deactivated": "Modul dinonaktifkan",
  "certificate.template_updated": "Template sertifikat diperbarui",
  "submission.reviewed": "Item ditinjau Supervisor",
  "submission.updated_by_trainee": "Item checklist diperbarui Trainee",
  "journey.confirmed": "Permintaan kelulusan diajukan Supervisor",
  "ai.generated": "AI Auto-Summary dibuat",
  "ai.overridden": "AI Auto-Summary di-override",
  "evaluation.hrd_verified": "Permintaan kelulusan disetujui HRD",
  "evaluation.finalized": "Keputusan final GM",
  "evaluation.reopened": "Persetujuan HRD dibuka ulang",
  "certificate.issued": "E-Sertifikat diterbitkan",
  "certificate.uploaded": "E-Sertifikat diunggah ke halaman trainee",
  "certificate.svg_downloaded": "Sertifikat diunduh (SVG)",
};

export const PROPERTY_ACCENTS = ["#00704A", "#1B365D", "#0F766E", "#7C2D12", "#6D28D9"];
