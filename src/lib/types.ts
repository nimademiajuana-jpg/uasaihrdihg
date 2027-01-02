export type Role = "hrd" | "gm" | "hrd_staff" | "supervisor" | "trainee" | "probation";

export type OpsRole = Role;

export const OPS_ROLES: readonly Role[] = ["hrd", "gm", "hrd_staff", "supervisor", "trainee", "probation"];

export const PARTICIPANT_ROLES: readonly Role[] = ["trainee", "probation"];

export const HRD_ROLES: readonly Role[] = ["hrd", "hrd_staff"];

export const LEADERSHIP_ROLES: readonly Role[] = ["hrd", "hrd_staff", "gm"];

export const SUPERVISOR_ROLES: readonly Role[] = ["supervisor"];

export const CREATABLE_ROLES: readonly Role[] = ["trainee", "probation", "supervisor", "hrd_staff"];

export function isParticipantRole(role: string): boolean {
  return role === "trainee" || role === "probation";
}

export function isHrdRole(role: string): boolean {
  return role === "hrd" || role === "hrd_staff";
}

export function isSupervisorRole(role: string): boolean {
  return role === "supervisor";
}

export const DEPARTMENTS = [
  "FO",
  "IT",
  "HK",
  "Marketing",
  "F&B Product",
  "F&B Service",
  "HRD",
  "Finance",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export type ModuleScope = "onboarding" | "department";

export type ApprovalStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "revision"
  | "incomplete";

export type Decision =
  | "lanjut_kontrak"
  | "perpanjang_probation"
  | "tidak_dilanjutkan";

export type RecommendedAction =
  | "Lanjut Kontrak"
  | "Perpanjang Probation"
  | "Tidak Dilanjutkan";

export interface Property {
  id: number;
  brand: string;
  hotel_name: string;
  code: string;
  is_active: number;
  created_at: string;
}

export interface UserRow {
  id: number;
  property_id: number | null;
  role: Role;
  email: string | null;
  username: string | null;
  full_name: string;
  department: string | null;
  cohort: string | null;
  gender: string | null;
  address: string | null;
  birth_date: string | null;
  training_start_date: string | null;
  training_end_date: string | null;
  photo_url: string | null;
  secret_hash: string;
  is_anchor_hrd: number;
  must_change_pin: number;
  is_active: number;
  failed_attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface OpsUserWithActivity extends UserRow {
  last_active_at: string | null;
}

export type LearningStage =
  | "selesai"
  | "menunggu_gm"
  | "menunggu_hrd"
  | "belum_konfirmasi"
  | "belum_mulai"
  | "nonaktif";

export interface ManagedUser {
  id: number;
  fullName: string;
  username: string | null;
  email: string | null;
  role: string;
  department: string | null;
  cohort: string | null;
  photoUrl: string | null;
  isAnchorHrd: boolean;
  isActive: boolean;
  mustChangePin: boolean;
  lastActiveAt: string | null;
  trainingStartDate: string | null;
  trainingEndDate: string | null;
  createdAt: string;
  isTrainee: boolean;
  totalItems: number;
  filledItems: number;
  approvedItems: number;
  completed: boolean;
  learningStage: LearningStage | null;
  learningStageLabel: string;
  confirmationAt: string | null;
  hrdVerifiedAt: string | null;
  gmApprovedAt: string | null;
  decision: Decision | null;
  certificateId: number | null;
  aiScore: number | null;
  aiSummary: string | null;
  aiStrengths: string[];
  aiGaps: string[];
  aiUpdatedAt: string | null;
  canReset: boolean;
  canToggleActive: boolean;
  canDelete: boolean;
  protectedNote: string | null;
}

export interface SafeUser {
  id: number;
  propertyId: number;
  role: OpsRole;
  email: string | null;
  username: string;
  fullName: string;
  department: string | null;
  cohort: string | null;
  photoUrl: string | null;
  isAnchorHrd: boolean;
  mustChangePin: boolean;
}

export interface OpsSessionUser extends SafeUser {
  property: Property;
}

export interface ModuleRow {
  id: number;
  property_id: number;
  scope: ModuleScope;
  department: string | null;
  division: string | null;
  title: string;
  description: string;
  order_no: number;
  is_active: number;
  created_at: string;
}

export interface JourneyConfirmation {
  id: number;
  property_id: number;
  trainee_id: number;
  department: string;
  confirmed_by: number;
  filled_count: number;
  approved_count: number;
  total_items: number;
  is_partial: number;
  note: string;
  confirmed_at: string;
  confirmer_name?: string | null;
  confirmer_role?: string | null;
}

export interface FinalDecision {
  id: number;
  property_id: number;
  trainee_id: number;
  hrd_approved_by: number | null;
  hrd_approved_at: string | null;
  hrd_note: string;
  gm_approved_by: number | null;
  gm_approved_at: string | null;
  decision: Decision | null;
  notes: string;
  updated_at: string;
  hrd_name?: string | null;
  gm_name?: string | null;
}

export interface CertificateRecord {
  id: number;
  property_id: number;
  trainee_id: number;
  template_id: number;
  certificate_number: string;
  issued_at: string;
  is_published: number;
  trainee_name?: string | null;
  trainee_department?: string | null;
  trainee_cohort?: string | null;
  hotel_name?: string | null;
  brand?: string | null;
  accent_color?: string | null;
  logo_url?: string | null;
  signatory_hr_name?: string | null;
  signatory_gm_name?: string | null;
  certificate_prefix?: string | null;
  property_code?: string | null;
}

export interface CertificateTemplate {
  id: number;
  property_id: number;
  hotel_name: string;
  logo_url: string;
  accent_color: string;
  signatory_hr_name: string;
  signatory_gm_name: string;
  certificate_prefix: string;
  updated_by: number | null;
  updated_at: string;
}

export interface EvidenceRef {
  log_id: number;
  action: string;
  label: string;
  created_at: string;
}

export interface AiSummaryCore {
  /** Persentase penguasaan: item yang dicentang dan disetujui supervisor. */
  readiness_score: number;
  /** Daftar item/area yang sudah dikuasai. */
  strengths: string[];
  /** Daftar item yang belum dikuasai beserta status dan catatannya. */
  gaps: string[];
  summary_text: string;
  evidence_refs: EvidenceRef[];
}

export interface AiSummaryRow extends AiSummaryCore {
  id: number;
  property_id: number;
  trainee_id: number;
  strengths_json: string;
  gaps_json: string;
  evidence_refs_json: string;
  original_json: string | null;
  override_notes: string;
  override_by: number | null;
  is_overridden: number;
  model: string;
  generated_by: number | null;
  updated_by: number | null;
  updated_at: string;
  override_by_name?: string | null;
}

export interface TraineeModuleItem {
  moduleId: number;
  scope: ModuleScope;
  department: string | null;
  division: string | null;
  title: string;
  description: string;
  orderNo: number;
  isChecked: boolean;
  notes: string;
  approvalStatus: ApprovalStatus;
  approvalNote: string;
  approvedBy: number | null;
  approvedByName: string | null;
  approvedAt: string | null;
  autosavedAt: string | null;
}

export interface TraineeOverview {
  trainee: {
    id: number;
    propertyId: number;
    username: string;
    fullName: string;
    department: string;
    cohort: string | null;
    photoUrl: string | null;
    isActive: boolean;
    trainingStartDate: string | null;
    trainingEndDate: string | null;
  };
  property: Property;
  items: TraineeModuleItem[];
  counts: {
    total: number;
    filled: number;
    approved: number;
    revision: number;
    incomplete: number;
    pending: number;
    draft: number;
    onboarding: { total: number; filled: number; approved: number };
    department: { total: number; filled: number; approved: number };
  };
  latestConfirmation: JourneyConfirmation | null;
  aiSummary: AiSummaryRow | null;
  finalDecision: FinalDecision | null;
  certificate: CertificateRecord | null;
  finalized: boolean;
  unconfirmedCount: number;
  confirmedBy: string | null;
  aiStale: boolean;
}

export interface TraineeProfile {
  fullName: string;
  username: string;
  email: string | null;
  department: string;
  cohort: string | null;
  gender: string | null;
  address: string | null;
  birthDate: string | null;
  trainingStartDate: string | null;
  trainingEndDate: string | null;
  photoUrl: string | null;
  hotelName: string;
  hasCertificate: boolean;
}

export interface TraineeSummary {
  id: number;
  fullName: string;
  username: string;
  department: string;
  cohort: string | null;
  photoUrl: string | null;
  total: number;
  filled: number;
  approved: number;
  revision: number;
  incomplete: number;
  pending: number;
  confirmationAt: string | null;
  confirmationIsPartial: boolean | null;
  hrdVerifiedAt: string | null;
  gmApprovedAt: string | null;
  decision: Decision | null;
  certificateId: number | null;
  aiScore: number | null;
  aiSummary: string | null;
  aiStrengths: string[];
  aiGaps: string[];
  aiUpdatedAt: string | null;
  hrdNote: string;
  hrdApprovedByName: string | null;
  gmApprovedByName: string | null;
  unconfirmedCount: number;
}

export interface AuditLogRow {
  id: number;
  property_id: number | null;
  actor_id: number | null;
  actor_name?: string | null;
  actor_role?: string | null;
  action: string;
  target_type: string | null;
  target_id: number | null;
  metadata_json: string;
  created_at: string;
}
