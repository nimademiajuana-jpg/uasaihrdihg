import {
  isParticipantRole,
  type AiSummaryRow,
  type LearningStage,
  type ManagedUser,
  type OpsUserWithActivity,
  type TraineeSummary,
} from "./types";

const STAGE_LABELS: Record<LearningStage, string> = {
  selesai: "Selesai — Keputusan Final",
  menunggu_gm: "Menunggu Keputusan GM",
  menunggu_hrd: "Menunggu Persetujuan HRD",
  belum_konfirmasi: "Belum Ada Permintaan Kelulusan",
  belum_mulai: "Belum Ada Progres",
  nonaktif: "Akun Nonaktif",
};

export const LEARNING_STAGE_LABELS = STAGE_LABELS;

function parseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
  } catch {
    return [];
  }
}

function learningStageFor(isTrainee: boolean, summary: TraineeSummary | null): LearningStage | null {
  if (!isTrainee) return null;
  if (!summary) return "nonaktif";
  if (summary.gmApprovedAt) return "selesai";
  if (summary.hrdVerifiedAt) return "menunggu_gm";
  if (summary.confirmationAt) return "menunggu_hrd";
  if (summary.filled > 0) return "belum_konfirmasi";
  return "belum_mulai";
}

export function toManagedUsers(
  rows: OpsUserWithActivity[],
  currentUserId: number,
  trainees: TraineeSummary[] = [],
  aiSummaries: AiSummaryRow[] = [],
): ManagedUser[] {
  const traineeById = new Map(trainees.map((trainee) => [trainee.id, trainee]));
  const aiByTraineeId = new Map(aiSummaries.map((summary) => [summary.trainee_id, summary]));

  return rows.map((row) => {
    const isAnchor = row.is_anchor_hrd === 1;
    const isSelf = row.id === currentUserId;
    const isGm = row.role === "gm";
    const protectedNote = isSelf
      ? "Akun Anda sendiri — gunakan halaman Pengaturan PIN untuk mengganti PIN."
      : isGm
        ? "Akun General Manager paten dan tidak berada di bawah kewenangan HRD."
        : isAnchor
          ? "HRD Manager paten tidak dapat dihapus. PIN dapat direset atau akun dinonaktifkan oleh HRD lain di properti yang sama."
          : null;
    const isTrainee = isParticipantRole(row.role);
    const trainee = traineeById.get(row.id) ?? null;
    const ai = aiByTraineeId.get(row.id) ?? null;
    const stage = learningStageFor(isTrainee, trainee);

    return {
      id: row.id,
      fullName: row.full_name,
      username: row.username,
      email: row.email,
      role: row.role,
      department: row.department,
      cohort: row.cohort,
      photoUrl: row.photo_url,
      isAnchorHrd: isAnchor,
      isActive: row.is_active === 1,
      mustChangePin: row.must_change_pin === 1,
      lastActiveAt: row.last_active_at,
      trainingStartDate: row.training_start_date,
      trainingEndDate: row.training_end_date,
      createdAt: row.created_at,
      isTrainee,
      totalItems: trainee?.total ?? 0,
      filledItems: trainee?.filled ?? 0,
      approvedItems: trainee?.approved ?? 0,
      completed: trainee?.gmApprovedAt != null,
      learningStage: stage,
      learningStageLabel: stage ? STAGE_LABELS[stage] : "",
      confirmationAt: trainee?.confirmationAt ?? null,
      hrdVerifiedAt: trainee?.hrdVerifiedAt ?? null,
      gmApprovedAt: trainee?.gmApprovedAt ?? null,
      decision: trainee?.decision ?? null,
      certificateId: trainee?.certificateId ?? null,
      aiScore: ai?.readiness_score ?? trainee?.aiScore ?? null,
      aiSummary: ai?.summary_text ?? null,
      aiStrengths: parseStringArray(ai?.strengths_json),
      aiGaps: parseStringArray(ai?.gaps_json),
      aiUpdatedAt: ai?.updated_at ?? null,
      canReset: !isSelf && !isGm,
      canToggleActive: !isSelf && !isGm,
      canDelete: !isAnchor && !isSelf && !isGm,
      protectedNote,
    };
  });
}
