export const APP_NAME = "IHG Learning Journey Tracker";

export const SESSION_COOKIE = "ihg_ops_session";
export const IT_SESSION_COOKIE = "ihg_it_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export const DEMO_PIN = "123456";
export const DEMO_IT_EMAIL = "it.portal@ihg.com";
export const DEMO_IT_PASSWORD = "IhgIt#2026";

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

export const ROLE_LABELS: Record<string, string> = {
  it: "IT Portal",
  hrd: "HRD Manager",
  gm: "General Manager",
  duty_manager: "Duty Manager",
  trainee: "Trainee / Probation",
};

export const ROLE_OPTIONS = [
  { value: "trainee", label: "Trainee / Probation" },
  { value: "duty_manager", label: "Duty Manager / Supervisor" },
  { value: "gm", label: "General Manager" },
  { value: "hrd", label: "HRD Manager" },
];

export const APPROVAL_LABELS: Record<string, string> = {
  draft: "Belum Diisi",
  submitted: "Menunggu Tinjauan",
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
  "auth.pin_reset_by_it": "PIN direset IT",
  "auth.it_login_success": "Login portal IT",
  "auth.it_login_failed": "Login portal IT gagal",
  "auth.it_login_locked": "Akun IT terkunci sementara",
  "it.property_selected": "Properti dipilih IT",
  "user.created": "Akun dibuat HRD",
  "hrd.created": "HRD Manager dibuat IT",
  "user.activated": "Akun diaktifkan HRD",
  "user.deactivated": "Akun dinonaktifkan HRD",
  "user.deleted": "Akun dihapus HRD",
  "user.activated_by_it": "Akun diaktifkan IT",
  "user.deactivated_by_it": "Akun dinonaktifkan IT",
  "user.deleted_by_it": "Akun dihapus IT",
  "module.created": "Modul dibuat",
  "module.updated": "Modul diperbarui",
  "module.deleted": "Modul dihapus",
  "module.activated": "Modul diaktifkan",
  "module.deactivated": "Modul dinonaktifkan",
  "certificate.template_updated": "Template sertifikat diperbarui",
  "submission.reviewed": "Item ditinjau Duty Manager",
  "submission.updated_by_trainee": "Item checklist diperbarui Trainee",
  "journey.confirmed": "Paket dikonfirmasi ke HRD & GM",
  "ai.generated": "AI Auto-Summary dibuat",
  "ai.overridden": "AI Auto-Summary di-override",
  "evaluation.hrd_verified": "Paket diverifikasi HRD",
  "evaluation.finalized": "Keputusan final GM",
  "evaluation.reopened": "Verifikasi dibuka ulang",
  "certificate.issued": "E-Sertifikat diterbitkan",
  "certificate.svg_downloaded": "Sertifikat diunduh (SVG)",
};

export const AUTH_AUDIT_PREFIXES = [
  "auth.",
  "it.",
  "user.",
  "hrd.",
  "module.",
  "certificate.template",
];

export const PROPERTY_ACCENTS = ["#00704A", "#1B365D", "#0F766E", "#7C2D12", "#6D28D9"];
