import type { AiSummaryCore, ApprovalStatus, EvidenceRef } from "./types";

export const RULE_BASED_MODEL = "rule-based-v2";

export interface AiEngineItem {
  title: string;
  area: string;
  isChecked: boolean;
  approvalStatus: ApprovalStatus;
  notes: string;
  approvalNote: string;
}

export interface AiEngineInput {
  totalItems: number;
  items: AiEngineItem[];
}

export function isMasteredItem(item: Pick<AiEngineItem, "isChecked" | "approvalStatus">): boolean {
  return item.isChecked && item.approvalStatus === "approved";
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function truncate(value: string, max: number): string {
  const cleaned = cleanText(value);
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function areaLabel(item: AiEngineItem): string {
  return cleanText(item.area) || "Umum";
}

function statusLabel(item: AiEngineItem): string {
  if (item.approvalStatus === "revision") return "Perlu revisi";
  if (item.approvalStatus === "incomplete") return "Belum lengkap";
  if (item.approvalStatus === "submitted") return "Menunggu tinjauan";
  if (item.approvalStatus === "draft") return item.isChecked ? "Belum ditinjau" : "Belum diisi";
  if (item.approvalStatus === "approved" && !item.isChecked) return "Belum dicentang";
  return "Belum disetujui";
}

function buildMasteredLines(items: AiEngineItem[]): { lines: string[]; areaNames: string[] } {
  const grouped = new Map<string, string[]>();
  for (const item of items) {
    if (!isMasteredItem(item)) continue;
    const area = areaLabel(item);
    const titles = grouped.get(area) ?? [];
    titles.push(cleanText(item.title));
    grouped.set(area, titles);
  }
  const lines: string[] = [];
  const areaNames: string[] = [];
  for (const [area, titles] of grouped.entries()) {
    areaNames.push(area);
    lines.push(`${area}: ${titles.join("; ")}`);
  }
  return { lines, areaNames };
}

function buildUnmasteredLines(items: AiEngineItem[]): string[] {
  return items
    .filter((item) => !isMasteredItem(item))
    .map((item) => {
      const status = statusLabel(item);
      const notes = cleanText(item.notes);
      const approvalNote = cleanText(item.approvalNote);
      const details: string[] = [];
      if (notes) details.push(`Catatan training: ${truncate(notes, 140)}`);
      if (approvalNote) details.push(`Catatan HRD: ${truncate(approvalNote, 120)}`);
      const suffix = details.length > 0 ? ` — ${details.join(" · ")}` : "";
      return `${cleanText(item.title)} (${areaLabel(item)}) — ${status}${suffix}`;
    });
}

function buildNarrative(
  input: AiEngineInput,
  masteredCount: number,
  unmasteredCount: number,
  masteryPercent: number,
  areaNames: string[],
): string {
  const total = Math.max(0, input.totalItems);
  const parts: string[] = [
    `Berdasarkan ${total} item checklist, ${masteredCount} item (${masteryPercent}%) telah dicentang dan disetujui HRD.`,
  ];

  if (masteredCount > 0) {
    parts.push(
      areaNames.length > 0
        ? `Penguasaan mencakup ${areaNames.join(", ")}.`
        : "Item yang dikuasai telah dicentang dan disetujui HRD.",
    );
    const noteSamples = input.items
      .filter((item) => isMasteredItem(item) && cleanText(item.notes).length > 0)
      .slice(0, 2)
      .map((item) => `“${truncate(item.notes, 100)}”`);
    if (noteSamples.length > 0) {
      parts.push(`Catatan training pada item yang dikuasai antara lain ${noteSamples.join("; ")}.`);
    } else {
      parts.push("Belum ada catatan training pada item yang sudah dikuasai.");
    }
  } else {
    parts.push("Belum ada item yang dicentang dan disetujui HRD.");
  }

  if (unmasteredCount > 0) {
    const counts = new Map<string, number>();
    for (const item of input.items) {
      if (isMasteredItem(item)) continue;
      const label = statusLabel(item).toLowerCase();
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const breakdown = Array.from(counts.entries())
      .map(([label, count]) => `${count} ${label}`)
      .join(", ");
    parts.push(`${unmasteredCount} item belum dikuasai${breakdown ? ` (${breakdown})` : ""}.`);
  } else {
    parts.push("Tidak ada item yang belum dikuasai.");
  }

  return parts.join(" ");
}

export function computeRuleBasedSummary(
  input: AiEngineInput,
  evidenceRefs: EvidenceRef[] = [],
): AiSummaryCore {
  const total = Math.max(0, input.totalItems);
  const masteredItems = input.items.filter((item) => isMasteredItem(item));
  const unmasteredItems = input.items.filter((item) => !isMasteredItem(item));
  const masteryPercent = pct(masteredItems.length, total);
  const { lines: masteredLines, areaNames } = buildMasteredLines(masteredItems);
  const unmasteredLines = buildUnmasteredLines(unmasteredItems);
  const summaryText = buildNarrative(
    input,
    masteredItems.length,
    unmasteredItems.length,
    masteryPercent,
    areaNames,
  );

  return {
    readiness_score: masteryPercent,
    strengths: masteredLines,
    gaps: unmasteredLines,
    summary_text: summaryText,
    evidence_refs: evidenceRefs,
  };
}

function toStringArray(value: unknown, fallback: string[], max = 12): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => cleanText(entry))
    .filter(Boolean)
    .slice(0, max);
  if (cleaned.length > 0) return cleaned;
  return fallback.length > 0 ? fallback : [];
}

function parseJsonLoose(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

/**
 * Validasi output LLM: hanya ringkasan penguasaan yang diterima.
 * Skor dan rekomendasi kontrak dari model tidak pernah dipakai.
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
    readiness_score: fallback.readiness_score,
    strengths: toStringArray(obj.mastered, fallback.strengths),
    gaps: toStringArray(obj.unmastered, fallback.gaps),
    summary_text: summaryText,
    evidence_refs: refs.length > 0 ? refs : fallback.evidence_refs,
  };
}
