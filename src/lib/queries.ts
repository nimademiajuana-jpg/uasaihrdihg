import { all, get } from "./db";
import type {
  AiSummaryRow,
  ApprovalStatus,
  AuditLogRow,
  CertificateRecord,
  CertificateTemplate,
  Decision,
  Department,
  FinalDecision,
  JourneyConfirmation,
  ModuleRow,
  Property,
  RecommendedAction,
  TraineeModuleItem,
  TraineeOverview,
  TraineeProfile,
  TraineeSummary,
  UserRow,
} from "./types";

interface OverviewTraineeRow {
  id: number;
  property_id: number;
  username: string;
  full_name: string;
  department: string;
  cohort: string | null;
  is_active: number;
  p_brand: string;
  p_hotel_name: string;
  p_code: string;
  p_is_active: number;
  p_created_at: string;
}

interface ItemRow {
  module_id: number;
  scope: "onboarding" | "department";
  department: string | null;
  title: string;
  description: string;
  order_no: number;
  is_checked: number | null;
  notes: string | null;
  approval_status: ApprovalStatus | null;
  approval_note: string | null;
  approved_by: number | null;
  approved_by_name: string | null;
  approved_at: string | null;
  autosaved_at: string | null;
}

export async function getUnconfirmedCount(
  traineeId: number,
  propertyId: number,
  department: string,
  confirmedAt: string | null,
): Promise<number> {
  if (!confirmedAt) {
    const row = await get<{ c: number }>(
      `SELECT COUNT(*) AS c
       FROM submissions s
       JOIN modules m ON m.id = s.module_id
       WHERE s.user_id = ?
         AND m.property_id = ? AND m.is_active = 1
         AND (m.scope = 'onboarding' OR (m.scope = 'department' AND m.department = ?))
         AND s.approval_status IN ('approved','revision','incomplete')
         AND s.approved_at IS NOT NULL`,
      traineeId,
      propertyId,
      department,
    );
    return Number(row?.c ?? 0);
  }

  const row = await get<{ c: number }>(
    `SELECT COUNT(*) AS c
     FROM submissions s
     JOIN modules m ON m.id = s.module_id
     WHERE s.user_id = ?
       AND m.property_id = ? AND m.is_active = 1
       AND (m.scope = 'onboarding' OR (m.scope = 'department' AND m.department = ?))
       AND (
         (s.approved_at IS NOT NULL AND s.approved_at > ?)
         OR (s.approval_status = 'submitted' AND s.autosaved_at IS NOT NULL AND s.autosaved_at > ?)
       )`,
    traineeId,
    propertyId,
    department,
    confirmedAt,
    confirmedAt,
  );
  return Number(row?.c ?? 0);
}

export async function getTraineeOverview(traineeId: number): Promise<TraineeOverview | null> {
  // Satu query JOIN untuk trainee + properti (mengurangi round-trip ke database).
  const trainee = await get<OverviewTraineeRow>(
    `SELECT t.id, t.property_id, t.username, t.full_name, t.department, t.cohort, t.is_active,
            p.brand AS p_brand, p.hotel_name AS p_hotel_name, p.code AS p_code,
            p.is_active AS p_is_active, p.created_at AS p_created_at
     FROM users t
     JOIN properties p ON p.id = t.property_id
     WHERE t.id = ? AND t.role = 'trainee'`,
    traineeId,
  );
  if (!trainee || !trainee.property_id || !trainee.department || !trainee.username) {
    return null;
  }
  const property: Property = {
    id: trainee.property_id,
    brand: trainee.p_brand,
    hotel_name: trainee.p_hotel_name,
    code: trainee.p_code,
    is_active: trainee.p_is_active,
    created_at: trainee.p_created_at,
  };

  // Query yang saling independen dijalankan paralel (bukan berurutan) agar halaman cepat tampil.
  const [itemRows, latestConfirmationRow, aiSummaryRow, finalDecisionRow, certificateRow] = await Promise.all([
    all<ItemRow>(
      `SELECT m.id AS module_id, m.scope, m.department, m.title, m.description, m.order_no,
              s.is_checked, s.notes, s.approval_status, s.approval_note,
              s.approved_by, approver.full_name AS approved_by_name,
              s.approved_at, s.autosaved_at
       FROM modules m
       LEFT JOIN submissions s ON s.module_id = m.id AND s.user_id = ?
       LEFT JOIN users approver ON approver.id = s.approved_by
       WHERE m.property_id = ? AND m.is_active = 1
         AND (m.scope = 'onboarding' OR (m.scope = 'department' AND m.department = ?))
       ORDER BY CASE m.scope WHEN 'onboarding' THEN 0 ELSE 1 END, m.order_no, m.id`,
      traineeId,
      trainee.property_id,
      trainee.department,
    ),
    get<JourneyConfirmation & { confirmer_name: string | null }>(
      `SELECT jc.*, u.full_name AS confirmer_name
       FROM journey_confirmations jc
       LEFT JOIN users u ON u.id = jc.confirmed_by
       WHERE jc.trainee_id = ?
       ORDER BY jc.confirmed_at DESC, jc.id DESC
       LIMIT 1`,
      traineeId,
    ),
    get<AiSummaryRow>(
      `SELECT ai.*, u.full_name AS override_by_name
       FROM ai_summaries ai
       LEFT JOIN users u ON u.id = ai.override_by
       WHERE ai.trainee_id = ?`,
      traineeId,
    ),
    get<FinalDecision>(
      `SELECT fd.*, hrd.full_name AS hrd_name, gm.full_name AS gm_name
       FROM final_decisions fd
       LEFT JOIN users hrd ON hrd.id = fd.hrd_approved_by
       LEFT JOIN users gm ON gm.id = fd.gm_approved_by
       WHERE fd.trainee_id = ?`,
      traineeId,
    ),
    get<CertificateRecord>(
      `SELECT c.id, c.property_id, c.trainee_id, c.template_id, c.certificate_number, c.issued_at,
              t.full_name AS trainee_name, t.department AS trainee_department, t.cohort AS trainee_cohort,
              ct.hotel_name, ct.accent_color, ct.logo_url, ct.signatory_hr_name, ct.signatory_gm_name,
              ct.certificate_prefix, p.brand, p.code AS property_code
       FROM certificates c
       JOIN users t ON t.id = c.trainee_id
       JOIN certificate_templates ct ON ct.id = c.template_id
       JOIN properties p ON p.id = c.property_id
       WHERE c.trainee_id = ?
       ORDER BY c.issued_at DESC, c.id DESC
       LIMIT 1`,
      traineeId,
    ),
  ]);

  const items: TraineeModuleItem[] = itemRows.map((row) => ({
    moduleId: row.module_id,
    scope: row.scope,
    department: row.department,
    title: row.title,
    description: row.description,
    orderNo: row.order_no,
    isChecked: row.is_checked === 1,
    notes: row.notes ?? "",
    approvalStatus: row.approval_status ?? "draft",
    approvalNote: row.approval_note ?? "",
    approvedBy: row.approved_by,
    approvedByName: row.approved_by_name,
    approvedAt: row.approved_at,
    autosavedAt: row.autosaved_at,
  }));

  const countBy = (filter: (item: TraineeModuleItem) => boolean) => items.filter(filter).length;

  const counts = {
    total: items.length,
    filled: countBy((item) => item.isChecked),
    approved: countBy((item) => item.approvalStatus === "approved"),
    revision: countBy((item) => item.approvalStatus === "revision"),
    incomplete: countBy((item) => item.approvalStatus === "incomplete"),
    pending: countBy((item) => item.approvalStatus === "submitted"),
    draft: countBy((item) => item.approvalStatus === "draft"),
    onboarding: {
      total: countBy((item) => item.scope === "onboarding"),
      filled: countBy((item) => item.scope === "onboarding" && item.isChecked),
      approved: countBy(
        (item) => item.scope === "onboarding" && item.approvalStatus === "approved",
      ),
    },
    department: {
      total: countBy((item) => item.scope === "department"),
      filled: countBy((item) => item.scope === "department" && item.isChecked),
      approved: countBy(
        (item) => item.scope === "department" && item.approvalStatus === "approved",
      ),
    },
  };

  const latestConfirmation = latestConfirmationRow ?? null;
  const aiSummary = aiSummaryRow ?? null;
  const finalDecision = finalDecisionRow ?? null;
  const certificate = certificateRow ?? null;

  // Hitung jumlah perubahan belum dikonfirmasi langsung dari daftar item (tanpa query tambahan).
  const confirmedAt = latestConfirmation?.confirmed_at ?? null;
  const unconfirmedCount = confirmedAt
    ? items.filter(
        (item) =>
          (item.approvedAt !== null && item.approvedAt > confirmedAt) ||
          (item.approvalStatus === "submitted" && item.autosavedAt !== null && item.autosavedAt > confirmedAt),
      ).length
    : items.filter(
        (item) =>
          (item.approvalStatus === "approved" ||
            item.approvalStatus === "revision" ||
            item.approvalStatus === "incomplete") &&
          item.approvedAt !== null,
      ).length;

  let aiStale = false;
  if (aiSummary) {
    if (!latestConfirmation) {
      aiStale = true;
    } else if (aiSummary.updated_at < latestConfirmation.confirmed_at) {
      aiStale = true;
    } else if (
      items.some(
        (item) =>
          (item.approvedAt && item.approvedAt > aiSummary.updated_at) ||
          (item.autosavedAt && item.autosavedAt > aiSummary.updated_at),
      )
    ) {
      aiStale = true;
    }
  }

  return {
    trainee: {
      id: trainee.id,
      propertyId: trainee.property_id,
      username: trainee.username,
      fullName: trainee.full_name,
      department: trainee.department,
      cohort: trainee.cohort,
      isActive: trainee.is_active === 1,
    },
    property,
    items,
    counts,
    latestConfirmation,
    aiSummary,
    finalDecision,
    certificate,
    finalized: Boolean(finalDecision?.gm_approved_at),
    unconfirmedCount,
    confirmedBy: latestConfirmation?.confirmer_name ?? null,
    aiStale,
  };
}

interface TraineeProfileRow {
  full_name: string;
  username: string | null;
  email: string | null;
  department: string | null;
  cohort: string | null;
  gender: string | null;
  address: string | null;
  birth_date: string | null;
  training_start_date: string | null;
  training_end_date: string | null;
  photo_url: string | null;
  hotel_name: string;
}

export async function getTraineeProfile(traineeId: number): Promise<TraineeProfile | null> {
  const row = await get<TraineeProfileRow>(
    `SELECT u.full_name, u.username, u.email, u.department, u.cohort,
            u.gender, u.address, u.birth_date, u.training_start_date, u.training_end_date, u.photo_url,
            p.hotel_name
     FROM users u
     JOIN properties p ON p.id = u.property_id
     WHERE u.id = ? AND u.role = 'trainee' AND u.is_active = 1`,
    traineeId,
  );
  if (!row || !row.username || !row.department) return null;
  return {
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    department: row.department,
    cohort: row.cohort,
    gender: row.gender,
    address: row.address,
    birthDate: row.birth_date,
    trainingStartDate: row.training_start_date,
    trainingEndDate: row.training_end_date,
    photoUrl: row.photo_url,
    hotelName: row.hotel_name,
  };
}

export function toTraineeSummary(overview: TraineeOverview): TraineeSummary {
  return {
    id: overview.trainee.id,
    fullName: overview.trainee.fullName,
    username: overview.trainee.username,
    department: overview.trainee.department,
    cohort: overview.trainee.cohort,
    total: overview.counts.total,
    filled: overview.counts.filled,
    approved: overview.counts.approved,
    revision: overview.counts.revision,
    incomplete: overview.counts.incomplete,
    pending: overview.counts.pending,
    confirmationAt: overview.latestConfirmation?.confirmed_at ?? null,
    confirmationIsPartial: overview.latestConfirmation
      ? overview.latestConfirmation.is_partial === 1
      : null,
    hrdVerifiedAt: overview.finalDecision?.hrd_approved_at ?? null,
    gmApprovedAt: overview.finalDecision?.gm_approved_at ?? null,
    decision: overview.finalDecision?.decision ?? null,
    certificateId: overview.certificate?.id ?? null,
    aiScore: overview.aiSummary?.readiness_score ?? null,
    aiAction: (overview.aiSummary?.recommended_action as RecommendedAction | undefined) ?? null,
    unconfirmedCount: overview.unconfirmedCount,
  };
}

export async function getTraineesByProperty(
  propertyId: number,
  department?: string | null,
): Promise<TraineeSummary[]> {
  const rows = department
    ? await all<{ id: number }>(
        "SELECT id FROM users WHERE property_id = ? AND role = 'trainee' AND is_active = 1 AND department = ? ORDER BY full_name",
        propertyId,
        department,
      )
    : await all<{ id: number }>(
        "SELECT id FROM users WHERE property_id = ? AND role = 'trainee' AND is_active = 1 ORDER BY full_name",
        propertyId,
      );

  // Ambil overview semua trainee secara paralel (sebelumnya berurutan / N+1).
  const overviews = await Promise.all(rows.map((row) => getTraineeOverview(row.id)));
  const summaries: TraineeSummary[] = [];
  for (const overview of overviews) {
    if (overview) summaries.push(toTraineeSummary(overview));
  }
  return summaries;
}

export interface PropertyStats {
  totalTrainees: number;
  confirmed: number;
  partialConfirmed: number;
  pendingHrd: number;
  pendingGm: number;
  finalized: number;
  certificates: number;
  avgReadiness: number | null;
  revisionItems: number;
  incompleteItems: number;
  byDepartment: Array<{
    department: string;
    total: number;
    confirmed: number;
    avgReadiness: number | null;
  }>;
  trainees: TraineeSummary[];
}

export async function getPropertyStats(propertyId: number): Promise<PropertyStats> {
  const trainees = await getTraineesByProperty(propertyId);
  const withScore = trainees.filter((t) => t.aiScore !== null);
  const deptNames = Array.from(new Set(trainees.map((t) => t.department))).sort();

  return {
    totalTrainees: trainees.length,
    confirmed: trainees.filter((t) => t.confirmationAt !== null).length,
    partialConfirmed: trainees.filter((t) => t.confirmationIsPartial === true).length,
    pendingHrd: trainees.filter((t) => t.confirmationAt !== null && !t.hrdVerifiedAt).length,
    pendingGm: trainees.filter((t) => t.hrdVerifiedAt !== null && !t.gmApprovedAt).length,
    finalized: trainees.filter((t) => t.gmApprovedAt !== null).length,
    certificates: trainees.filter((t) => t.certificateId !== null).length,
    avgReadiness:
      withScore.length > 0
        ? Math.round(withScore.reduce((sum, t) => sum + (t.aiScore ?? 0), 0) / withScore.length)
        : null,
    revisionItems: trainees.reduce((sum, t) => sum + t.revision, 0),
    incompleteItems: trainees.reduce((sum, t) => sum + t.incomplete, 0),
    byDepartment: deptNames.map((department) => {
      const rows = trainees.filter((t) => t.department === department);
      const scored = rows.filter((t) => t.aiScore !== null);
      return {
        department,
        total: rows.length,
        confirmed: rows.filter((t) => t.confirmationAt !== null).length,
        avgReadiness:
          scored.length > 0
            ? Math.round(scored.reduce((sum, t) => sum + (t.aiScore ?? 0), 0) / scored.length)
            : null,
      };
    }),
    trainees,
  };
}

export async function getProperties(): Promise<Property[]> {
  return all<Property>("SELECT * FROM properties ORDER BY is_active DESC, hotel_name");
}

export async function getOpsUsersByProperty(propertyId: number): Promise<UserRow[]> {
  return all<UserRow>(
    `SELECT * FROM users
     WHERE property_id = ? AND role IN ('hrd','gm','duty_manager','trainee')
     ORDER BY CASE role WHEN 'hrd' THEN 0 WHEN 'gm' THEN 1 WHEN 'duty_manager' THEN 2 ELSE 3 END, full_name`,
    propertyId,
  );
}

export async function getModulesByProperty(propertyId: number): Promise<ModuleRow[]> {
  return all<ModuleRow>(
    `SELECT * FROM modules WHERE property_id = ?
     ORDER BY CASE scope WHEN 'onboarding' THEN 0 ELSE 1 END,
              CASE WHEN scope = 'department' THEN department ELSE '' END,
              order_no, id`,
    propertyId,
  );
}

export async function getCertificateTemplate(propertyId: number): Promise<CertificateTemplate | null> {
  return (
    (await get<CertificateTemplate>(
      "SELECT * FROM certificate_templates WHERE property_id = ?",
      propertyId,
    )) ?? null
  );
}

export async function getIssuedCertificates(propertyId: number): Promise<CertificateRecord[]> {
  return all<CertificateRecord>(
    `SELECT c.id, c.property_id, c.trainee_id, c.template_id, c.certificate_number, c.issued_at,
            t.full_name AS trainee_name, t.department AS trainee_department, t.cohort AS trainee_cohort,
            ct.hotel_name, ct.accent_color, ct.logo_url, ct.signatory_hr_name, ct.signatory_gm_name,
            ct.certificate_prefix, p.brand, p.code AS property_code
     FROM certificates c
     JOIN users t ON t.id = c.trainee_id
     JOIN certificate_templates ct ON ct.id = c.template_id
     JOIN properties p ON p.id = c.property_id
     WHERE c.property_id = ?
     ORDER BY c.issued_at DESC, c.id DESC`,
    propertyId,
  );
}

export async function getCertificateById(certificateId: number): Promise<CertificateRecord | null> {
  return (
    (await get<CertificateRecord>(
      `SELECT c.id, c.property_id, c.trainee_id, c.template_id, c.certificate_number, c.issued_at,
              t.full_name AS trainee_name, t.department AS trainee_department, t.cohort AS trainee_cohort,
              ct.hotel_name, ct.accent_color, ct.logo_url, ct.signatory_hr_name, ct.signatory_gm_name,
              ct.certificate_prefix, p.brand, p.code AS property_code
       FROM certificates c
       JOIN users t ON t.id = c.trainee_id
       JOIN certificate_templates ct ON ct.id = c.template_id
       JOIN properties p ON p.id = c.property_id
       WHERE c.id = ?`,
      certificateId,
    )) ?? null
  );
}

export async function getTraineeAuditLogs(traineeId: number, limit = 40): Promise<AuditLogRow[]> {
  return all<AuditLogRow>(
    `SELECT a.*, u.full_name AS actor_name, u.role AS actor_role
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     WHERE (a.target_type = 'trainee' AND a.target_id = ?)
        OR (a.target_type = 'certificate' AND a.target_id = ?)
        OR (a.target_type = 'submission' AND (a.metadata_json::jsonb ->> 'trainee_id')::int = ?)
        OR (a.target_type = 'ai_summary' AND a.target_id = ?)
        OR (a.target_type = 'final_decision' AND a.target_id = ?)
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ?`,
    traineeId,
    traineeId,
    traineeId,
    traineeId,
    traineeId,
    limit,
  );
}

export async function getLatestConfirmationForTrainee(traineeId: number): Promise<JourneyConfirmation | null> {
  return (
    (await get<JourneyConfirmation>(
      `SELECT jc.*, u.full_name AS confirmer_name
       FROM journey_confirmations jc
       LEFT JOIN users u ON u.id = jc.confirmed_by
       WHERE jc.trainee_id = ?
       ORDER BY jc.confirmed_at DESC, jc.id DESC LIMIT 1`,
      traineeId,
    )) ?? null
  );
}

export function getDepartmentList(): Department[] {
  return ["FO", "IT", "HK", "Marketing", "F&B Product", "F&B Service", "HRD", "Finance"];
}

export async function getFinalDecision(traineeId: number): Promise<FinalDecision | null> {
  return (
    (await get<FinalDecision>(
      `SELECT fd.*, hrd.full_name AS hrd_name, gm.full_name AS gm_name
       FROM final_decisions fd
       LEFT JOIN users hrd ON hrd.id = fd.hrd_approved_by
       LEFT JOIN users gm ON gm.id = fd.gm_approved_by
       WHERE fd.trainee_id = ?`,
      traineeId,
    )) ?? null
  );
}

export function decisionTone(decision: Decision | null | undefined): "neutral" | "success" | "warning" | "danger" {
  if (decision === "lanjut_kontrak") return "success";
  if (decision === "perpanjang_probation") return "warning";
  if (decision === "tidak_dilanjutkan") return "danger";
  return "neutral";
}
