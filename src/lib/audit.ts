import { all, run } from "./db";
import type { AuditLogRow } from "./types";

type AuditMetadata = Record<string, unknown>;

export async function logAudit(input: {
  propertyId: number | null;
  actorId: number | null;
  action: string;
  targetType?: string | null;
  targetId?: number | null;
  metadata?: AuditMetadata;
  createdAt?: string;
}): Promise<number> {
  const result = await run(
    `INSERT INTO audit_logs (property_id, actor_id, action, target_type, target_id, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    input.propertyId,
    input.actorId,
    input.action,
    input.targetType ?? null,
    input.targetId ?? null,
    JSON.stringify(input.metadata ?? {}),
    input.createdAt ?? new Date().toISOString(),
  );
  return result.lastInsertRowid;
}

export async function getAuditLogs(options: {
  propertyId?: number | null;
  traineeId?: number;
  prefixes?: string[];
  limit?: number;
  includeGlobal?: boolean;
}): Promise<AuditLogRow[]> {
  const clauses: string[] = [];
  const params: Array<string | number | null> = [];

  if (typeof options.propertyId === "number") {
    if (options.includeGlobal) {
      clauses.push("(a.property_id = ? OR a.property_id IS NULL)");
    } else {
      clauses.push("a.property_id = ?");
    }
    params.push(options.propertyId);
  }

  if (options.prefixes && options.prefixes.length > 0) {
    const likes = options.prefixes.map(() => "a.action LIKE ?");
    clauses.push(`(${likes.join(" OR ")})`);
    for (const prefix of options.prefixes) params.push(`${prefix}%`);
  }

  if (typeof options.traineeId === "number") {
    clauses.push(
      `(a.target_type = 'trainee' AND a.target_id = ? OR (a.target_type = 'submission' AND (a.metadata_json::jsonb ->> 'trainee_id')::int = ?))`,
    );
    params.push(options.traineeId, options.traineeId);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  params.push(options.limit ?? 200);

  return all<AuditLogRow>(
    `SELECT a.*, u.full_name AS actor_name, u.role AS actor_role
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ${where}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ?`,
    ...params,
  );
}

export async function getReviewEvidenceLogs(traineeId: number, limit = 12): Promise<AuditLogRow[]> {
  return all<AuditLogRow>(
    `SELECT a.*, u.full_name AS actor_name, u.role AS actor_role
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     WHERE a.target_type = 'trainee' AND a.target_id = ?
       AND a.action IN ('submission.reviewed','journey.confirmed','evaluation.hrd_verified','evaluation.finalized','evaluation.reopened')
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ?`,
    traineeId,
    limit,
  );
}

export function evidenceLabel(log: AuditLogRow): string {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = JSON.parse(log.metadata_json) as Record<string, unknown>;
  } catch {
    metadata = {};
  }
  if (log.action === "submission.reviewed") {
    const title = typeof metadata.module_title === "string" ? metadata.module_title : "item checklist";
    const status = typeof metadata.status === "string" ? metadata.status : "review";
    const note = typeof metadata.note === "string" && metadata.note ? ` — ${metadata.note}` : "";
    return `Tinjauan "${title}" (${status})${note}`;
  }
  if (log.action === "journey.confirmed") {
    const approved = Number(metadata.approved_count ?? 0);
    const total = Number(metadata.total_items ?? 0);
    const partial = Number(metadata.is_partial ?? 0) === 1;
    const note = typeof metadata.note === "string" && metadata.note ? ` — ${metadata.note}` : "";
    return `Permintaan kelulusan ${approved}/${total} item${partial ? " (parsial)" : " (lengkap)"}${note}`;
  }
  if (log.action === "evaluation.hrd_verified") return "Permintaan kelulusan disetujui HRD";
  if (log.action === "evaluation.finalized") {
    return `Keputusan final GM: ${String(metadata.decision ?? "—")}`;
  }
  if (log.action === "evaluation.reopened") return "Persetujuan HRD dibuka ulang";
  return log.action;
}
