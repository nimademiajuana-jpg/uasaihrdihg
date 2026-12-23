import type {
  AiSummaryCore,
  EvidenceRef,
  RecommendedAction,
} from "./types";
import { RECOMMENDED_ACTIONS } from "./constants";

export interface AiEngineInput {
  totalItems: number;
  filledCount: number;
  approvedCount: number;
  revisionCount: number;
  incompleteCount: number;
  pendingCount: number;
  draftCount: number;
  noteCount: number;
  confirmed: boolean;
  isPartial: boolean;
  confirmedAt: string | null;
  revisionLogCount: number;
  confirmationCount: number;
  daysSinceConfirmation: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function ratio(part: number, total: number): number {
  if (total <= 0) return 0;
  return part / total;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function computeReadinessScore(input: AiEngineInput): number {
  const total = Math.max(1, input.totalItems);
  const approvedRatio = ratio(input.approvedCount, total);
  const filledRatio = ratio(input.filledCount, total);

  let score = 58 * approvedRatio + 24 * filledRatio + (input.confirmed ? 14 : 4);
  score -= Math.min(15, Math.max(0, input.revisionLogCount) * 3);
  score -= input.incompleteCount * 4;
  score -= input.pendingCount * 1;
  score -= input.draftCount * 2;
  if (input.confirmed && input.isPartial) score -= 4;
  if (!input.confirmed) score = Math.min(score, 74);

  return clamp(Math.round(score), 0, 100);
}

export function recommendAction(input: AiEngineInput, score: number): RecommendedAction {
  const total = Math.max(1, input.totalItems);
  const approvedRatio = ratio(input.approvedCount, total);

  const strongApproval =
    input.confirmed &&
    !input.isPartial &&
    approvedRatio >= 0.9 &&
    input.incompleteCount === 0 &&
    input.revisionLogCount <= 1 &&
    input.pendingCount === 0 &&
    score >= 80;

  if (strongApproval) return "Lanjut Kontrak";

  const criticalGap =
    input.incompleteCount >= Math.max(3, Math.ceil(total * 0.3)) &&
    approvedRatio < 0.5;
  const chronicRevision = approvedRatio < 0.35 && input.revisionLogCount >= 3;
  const veryLowScore = score < 42;

  if (criticalGap || chronicRevision || veryLowScore) return "Tidak Dilanjutkan";

  return "Perpanjang Probation";
}

export function computeRuleBasedSummary(
  input: AiEngineInput,
  evidenceRefs: EvidenceRef[] = [],
): AiSummaryCore {
  const total = Math.max(0, input.totalItems);
  const score = computeReadinessScore(input);
  const action = recommendAction(input, score);
  const approvedPct = pct(input.approvedCount, total);
  const filledPct = pct(input.filledCount, total);
  const unfilled = Math.max(0, total - input.filledCount);

  const strengths: string[] = [];
  if (total > 0 && filledPct >= 75) {
    strengths.push(
      `Kelengkapan pengisian checklist mencapai ${filledPct}% (${input.filledCount}/${total} item terisi).`,
    );
  }
  if (total > 0 && approvedPct >= 60) {
    strengths.push(
      `Sebanyak ${input.approvedCount} dari ${total} item telah disetujui Duty Manager (${approvedPct}%).`,
    );
  }
  if (input.confirmed) {
    strengths.push(
      "Paket telah dikonfirmasi Duty Manager dan tercatat sebagai dasar peninjauan HRD serta GM.",
    );
  }
  if (input.revisionLogCount === 0 && (input.confirmed || input.approvedCount > 0)) {
    strengths.push("Tidak ada catatan revisi dalam riwayat tinjauan Duty Manager.");
  }
  if (input.noteCount > 0 && input.noteCount >= Math.ceil(Math.max(1, total) * 0.5)) {
    strengths.push(
      `Trainee mengisi catatan reflektif pada ${input.noteCount} item, memperkuat bukti pembelajaran.`,
    );
  }
  if (strengths.length === 0) {
    strengths.push(
      input.filledCount > 0
        ? `Trainee telah mulai mengisi ${input.filledCount} item checklist.`
        : "Belum ada pola kekuatan yang konsisten dari data yang tersedia.",
    );
  }

  const gaps: string[] = [];
  if (!input.confirmed) {
    gaps.push("Paket belum dikonfirmasi Duty Manager sehingga belum siap menjadi keputusan final.");
  }
  if (input.confirmed && input.isPartial) {
    gaps.push(
      `Paket dikirim secara parsial: ${input.approvedCount}/${total} item disetujui dan ${unfilled} item belum terisi.`,
    );
  }
  if (input.incompleteCount > 0) {
    gaps.push(
      `${input.incompleteCount} item ditandai Belum Lengkap oleh Duty Manager dan memerlukan tindak lanjut.`,
    );
  }
  if (input.revisionCount > 0) {
    gaps.push(
      `${input.revisionCount} item masih berstatus Perlu Revisi dan belum memperoleh persetujuan.`,
    );
  }
  if (input.pendingCount > 0) {
    gaps.push(`${input.pendingCount} item masih menunggu tinjauan Duty Manager.`);
  }
  if (input.draftCount > 0 && unfilled > 0) {
    gaps.push(`${unfilled} item belum diisi oleh trainee (${input.draftCount} berstatus draft).`);
  }
  if (input.revisionLogCount > 1) {
    gaps.push(
      `Terdapat ${input.revisionLogCount} peristiwa revisi dalam riwayat tinjauan, menunjukkan iterasi perbaikan yang berulang.`,
    );
  }
  if (input.daysSinceConfirmation !== null && input.daysSinceConfirmation > 7 && input.confirmed) {
    gaps.push(
      `Paket telah dikonfirmasi ${input.daysSinceConfirmation} hari lalu; percepat peninjauan agar keputusan tidak tertunda.`,
    );
  }
  if (score < 60 && gaps.length < 2) {
    gaps.push("Kesiapan keseluruhan masih di bawah ambang 60 sehingga perlu rencana perbaikan terarah.");
  }
  if (gaps.length === 0) {
    gaps.push(
      "Tidak ditemukan gap administratif signifikan; kualitas catatan belajar dan observasi lapangan tetap perlu diverifikasi.",
    );
  }

  const summaryParts = [
    `Trainee mengisi ${input.filledCount} dari ${total} item (${filledPct}%), dengan ${input.approvedCount} item disetujui Duty Manager (${approvedPct}%).`,
  ];
  if (input.confirmed) {
    summaryParts.push(
      input.isPartial
        ? `Paket dikonfirmasi secara parsial dengan ${input.revisionCount} item revisi dan ${input.incompleteCount} item belum lengkap.`
        : "Paket telah dikonfirmasi lengkap oleh Duty Manager.",
    );
  } else {
    summaryParts.push("Paket belum dikonfirmasi Duty Manager.");
  }
  summaryParts.push(
    `Readiness score berbasis aturan adalah ${score}/100 dengan rekomendasi ${action}. Rekomendasi ini bersifat pendamping; keputusan akhir tetap berada pada HRD dan GM.`,
  );

  return {
    readiness_score: score,
    strengths: strengths.slice(0, 5),
    gaps: gaps.slice(0, 6),
    recommended_action: action,
    summary_text: summaryParts.join(" "),
    evidence_refs: evidenceRefs,
  };
}

function toStringArray(value: unknown, fallback: string[], max = 6): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, max);
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseJsonLoose(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

/**
 * Validasi ketat output LLM: hanya field yang dikenal, skor dibatasi 0-100,
 * rekomendasi harus salah satu enum, dan evidence_refs wajib merujuk log asli.
 */
export function parseAiResponse(
  raw: string,
  allowedEvidence: EvidenceRef[],
  fallback: AiSummaryCore,
): AiSummaryCore {
  let parsed: unknown;
  try {
    parsed = parseJsonLoose(raw);
  } catch {
    return fallback;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
  const obj = parsed as Record<string, unknown>;

  let score = fallback.readiness_score;
  if (typeof obj.readiness_score === "number" && Number.isFinite(obj.readiness_score)) {
    score = clamp(Math.round(obj.readiness_score), 0, 100);
  } else if (typeof obj.readiness_score === "string" && obj.readiness_score.trim() !== "") {
    const numeric = Number(obj.readiness_score);
    if (Number.isFinite(numeric)) score = clamp(Math.round(numeric), 0, 100);
  }

  const action = RECOMMENDED_ACTIONS.includes(obj.recommended_action as RecommendedAction)
    ? (obj.recommended_action as RecommendedAction)
    : fallback.recommended_action;

  const summaryText =
    typeof obj.summary_text === "string" && obj.summary_text.trim().length >= 20
      ? obj.summary_text.trim().slice(0, 1600)
      : fallback.summary_text;

  const allowedIds = new Map(allowedEvidence.map((ref) => [ref.log_id, ref]));
  const rawRefs = Array.isArray(obj.evidence_refs) ? obj.evidence_refs : [];
  const refs: EvidenceRef[] = [];
  const seen = new Set<number>();
  for (const entry of rawRefs) {
    const id = typeof entry === "number" ? entry : Number(entry);
    if (!Number.isInteger(id) || seen.has(id)) continue;
    const match = allowedIds.get(id);
    if (match) {
      refs.push(match);
      seen.add(id);
    }
    if (refs.length >= 8) break;
  }

  return {
    readiness_score: score,
    strengths: toStringArray(obj.strengths, fallback.strengths, 5),
    gaps: toStringArray(obj.gaps, fallback.gaps, 6),
    recommended_action: action,
    summary_text: summaryText,
    evidence_refs: refs.length > 0 ? refs : fallback.evidence_refs,
  };
}
