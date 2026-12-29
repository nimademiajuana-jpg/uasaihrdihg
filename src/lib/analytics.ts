import { DEPARTMENT_LABELS } from "./constants";
import { formatDate } from "./format";
import type { LearningStage, ManagedUser } from "./types";

export type GroupBy =
  | "completion"
  | "stage"
  | "accountStatus"
  | "activeHour"
  | "trainingDate"
  | "duration"
  | "name"
  | "department";

export type SortBy =
  | "lastActiveDesc"
  | "lastActiveAsc"
  | "nameAsc"
  | "nameDesc"
  | "trainingStartDesc"
  | "trainingStartAsc"
  | "durationDesc"
  | "durationAsc"
  | "aiScoreDesc";

export type CompletionFilter = "all" | "done" | "pending";
export type AccountFilter = "all" | "active" | "inactive";

export const GROUP_OPTIONS: Array<{ value: GroupBy; label: string }> = [
  { value: "completion", label: "Status Penyelesaian" },
  { value: "stage", label: "Tahap Learning Journey" },
  { value: "accountStatus", label: "Status Akun" },
  { value: "activeHour", label: "Jam Aktif Terakhir" },
  { value: "trainingDate", label: "Tanggal Mulai Trainee" },
  { value: "duration", label: "Durasi Trainee" },
  { value: "name", label: "Nama (A–Z)" },
  { value: "department", label: "Departemen" },
];

export const SORT_OPTIONS: Array<{ value: SortBy; label: string }> = [
  { value: "lastActiveDesc", label: "Terakhir Aktif — Terbaru" },
  { value: "lastActiveAsc", label: "Terakhir Aktif — Terlama" },
  { value: "nameAsc", label: "Nama — A ke Z" },
  { value: "nameDesc", label: "Nama — Z ke A" },
  { value: "trainingStartDesc", label: "Tanggal Mulai — Terbaru" },
  { value: "trainingStartAsc", label: "Tanggal Mulai — Terlama" },
  { value: "durationDesc", label: "Durasi — Terlama" },
  { value: "durationAsc", label: "Durasi — Terpendek" },
  { value: "aiScoreDesc", label: "Penguasaan AI — Tertinggi" },
];

export const COMPLETION_OPTIONS: Array<{ value: CompletionFilter; label: string }> = [
  { value: "all", label: "Semua Status Penyelesaian" },
  { value: "done", label: "Sudah Menyelesaikan" },
  { value: "pending", label: "Belum Menyelesaikan" },
];

export const ACCOUNT_OPTIONS: Array<{ value: AccountFilter; label: string }> = [
  { value: "all", label: "Semua Status Akun" },
  { value: "active", label: "Akun Aktif" },
  { value: "inactive", label: "Akun Nonaktif" },
];

export function groupByLabel(value: GroupBy): string {
  return GROUP_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function sortByLabel(value: SortBy): string {
  return SORT_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function completionFilterLabel(value: CompletionFilter): string {
  return COMPLETION_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function accountFilterLabel(value: AccountFilter): string {
  return ACCOUNT_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function secondaryGroupBy(groupBy: GroupBy): GroupBy {
  return groupBy === "department" ? "completion" : "department";
}

export function parseDateMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

export function durationDays(row: ManagedUser): number | null {
  const start = parseDateMs(row.trainingStartDate);
  const end = parseDateMs(row.trainingEndDate);
  if (start === null || end === null || end < start) return null;
  return Math.round((end - start) / 86_400_000);
}

export function durationLabel(days: number | null): string {
  if (days === null) return "—";
  const months = Math.max(1, Math.round(days / 30.44));
  return `${days} hari (±${months} bln)`;
}

export function activeHourJakarta(value: string | null | undefined): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const hour = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    hour12: false,
  }).format(date);
  const parsed = Number.parseInt(hour, 10);
  return Number.isNaN(parsed) ? null : parsed % 24;
}

const STAGE_ORDER: Record<LearningStage, number> = {
  selesai: 0,
  menunggu_gm: 1,
  menunggu_hrd: 2,
  belum_konfirmasi: 3,
  belum_mulai: 4,
  nonaktif: 5,
};

const HOUR_BUCKETS: Array<{ key: string; label: string; order: number; min: number; max: number }> = [
  { key: "00-05", label: "00.00–05.59 WIB", order: 0, min: 0, max: 5 },
  { key: "06-11", label: "06.00–11.59 WIB", order: 1, min: 6, max: 11 },
  { key: "12-17", label: "12.00–17.59 WIB", order: 2, min: 12, max: 17 },
  { key: "18-23", label: "18.00–23.59 WIB", order: 3, min: 18, max: 23 },
];

const DURATION_BUCKETS: Array<{ key: string; label: string; order: number }> = [
  { key: "le3", label: "≤ 3 bulan", order: 0 },
  { key: "4-6", label: "4–6 bulan", order: 1 },
  { key: "7-12", label: "7–12 bulan", order: 2 },
  { key: "gt12", label: "> 12 bulan", order: 3 },
  { key: "none", label: "Tanpa data durasi", order: 4 },
];

export interface ReportRow {
  group: string;
  subgroup: string;
  name: string;
  username: string;
  email: string;
  role: string;
  department: string;
  cohort: string;
  accountStatus: string;
  learningStatus: string;
  lastActive: string;
  trainingStart: string;
  trainingEnd: string;
  duration: string;
  progress: string;
  aiScore: string;
  aiSummary: string;
}

export interface GroupDescriptor {
  key: string;
  label: string;
  order: number;
}

export interface GroupBucket extends GroupDescriptor {
  rows: ManagedUser[];
}

export function groupDescriptor(row: ManagedUser, groupBy: GroupBy): GroupDescriptor {
  switch (groupBy) {
    case "completion":
      return row.completed
        ? { key: "done", label: "Sudah Menyelesaikan", order: 0 }
        : { key: "pending", label: "Belum Menyelesaikan", order: 1 };
    case "stage": {
      const stage = row.learningStage ?? "belum_mulai";
      return {
        key: stage,
        label: row.learningStageLabel || "Belum Ada Progres",
        order: STAGE_ORDER[stage] ?? 9,
      };
    }
    case "accountStatus":
      return row.isActive
        ? { key: "active", label: "Aktif", order: 0 }
        : { key: "inactive", label: "Nonaktif", order: 1 };
    case "activeHour": {
      const hour = activeHourJakarta(row.lastActiveAt);
      if (hour === null) return { key: "none", label: "Belum ada aktivitas", order: 9 };
      const bucket = HOUR_BUCKETS.find((entry) => hour >= entry.min && hour <= entry.max);
      return bucket
        ? { key: bucket.key, label: bucket.label, order: bucket.order }
        : { key: "none", label: "Belum ada aktivitas", order: 9 };
    }
    case "trainingDate": {
      const start = parseDateMs(row.trainingStartDate);
      if (start === null) return { key: "none", label: "Tanpa tanggal mulai", order: 999999 };
      const date = new Date(start);
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
      const label = new Intl.DateTimeFormat("id-ID", {
        month: "short",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(date);
      // Terbaru lebih dulu.
      return { key, label, order: -start };
    }
    case "duration": {
      const days = durationDays(row);
      if (days === null) {
        const fallback = DURATION_BUCKETS[DURATION_BUCKETS.length - 1];
        return { key: fallback.key, label: fallback.label, order: fallback.order };
      }
      const months = days / 30.44;
      const bucket =
        months <= 3
          ? DURATION_BUCKETS[0]
          : months <= 6
            ? DURATION_BUCKETS[1]
            : months <= 12
              ? DURATION_BUCKETS[2]
              : DURATION_BUCKETS[3];
      return { key: bucket.key, label: bucket.label, order: bucket.order };
    }
    case "name": {
      const first = row.fullName.trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(first)) return { key: first, label: first, order: first.charCodeAt(0) };
      return { key: "#", label: "#", order: 999 };
    }
    case "department":
    default: {
      const department = row.department;
      return {
        key: department ?? "none",
        label: department ? DEPARTMENT_LABELS[department] ?? department : "Tanpa departemen",
        order: department ? 0 : 999,
      };
    }
  }
}

export function groupRows(rows: ManagedUser[], groupBy: GroupBy): GroupBucket[] {
  const map = new Map<string, GroupBucket>();
  for (const row of rows) {
    const descriptor = groupDescriptor(row, groupBy);
    const existing = map.get(descriptor.key);
    if (existing) {
      existing.rows.push(row);
    } else {
      map.set(descriptor.key, { ...descriptor, rows: [row] });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => a.order - b.order || a.label.localeCompare(b.label, "id"),
  );
}

export function filterAnalyticsRows(
  rows: ManagedUser[],
  completion: CompletionFilter,
  account: AccountFilter,
): ManagedUser[] {
  return rows.filter((row) => {
    if (completion === "done" && !row.completed) return false;
    if (completion === "pending" && row.completed) return false;
    if (account === "active" && !row.isActive) return false;
    if (account === "inactive" && row.isActive) return false;
    return true;
  });
}

export function sortAnalyticsRows(rows: ManagedUser[], sortBy: SortBy): ManagedUser[] {
  const byName = (a: ManagedUser, b: ManagedUser) => a.fullName.localeCompare(b.fullName, "id");
  const time = (value: string | null | undefined) => parseDateMs(value) ?? 0;
  const list = [...rows];
  switch (sortBy) {
    case "lastActiveAsc":
      return list.sort((a, b) => time(a.lastActiveAt) - time(b.lastActiveAt) || byName(a, b));
    case "nameAsc":
      return list.sort(byName);
    case "nameDesc":
      return list.sort((a, b) => byName(b, a));
    case "trainingStartAsc":
      return list.sort(
        (a, b) =>
          (parseDateMs(a.trainingStartDate) ?? Number.MAX_SAFE_INTEGER) -
            (parseDateMs(b.trainingStartDate) ?? Number.MAX_SAFE_INTEGER) || byName(a, b),
      );
    case "trainingStartDesc":
      return list.sort(
        (a, b) => (parseDateMs(b.trainingStartDate) ?? 0) - (parseDateMs(a.trainingStartDate) ?? 0) || byName(a, b),
      );
    case "durationAsc":
      return list.sort((a, b) => (durationDays(a) ?? Number.MAX_SAFE_INTEGER) - (durationDays(b) ?? Number.MAX_SAFE_INTEGER) || byName(a, b));
    case "durationDesc":
      return list.sort((a, b) => (durationDays(b) ?? -1) - (durationDays(a) ?? -1) || byName(a, b));
    case "aiScoreDesc":
      return list.sort((a, b) => (b.aiScore ?? -1) - (a.aiScore ?? -1) || byName(a, b));
    case "lastActiveDesc":
    default:
      return list.sort((a, b) => time(b.lastActiveAt) - time(a.lastActiveAt) || byName(a, b));
  }
}

export function learningProgressLabel(row: ManagedUser): string {
  if (!row.isTrainee) return "—";
  return `${row.filledItems}/${row.totalItems} terisi · ${row.approvedItems}/${row.totalItems} disetujui`;
}

export function trainingPeriodLabel(row: ManagedUser): string {
  if (!row.trainingStartDate && !row.trainingEndDate) return "—";
  return `${formatDate(row.trainingStartDate)} – ${formatDate(row.trainingEndDate)}`;
}
