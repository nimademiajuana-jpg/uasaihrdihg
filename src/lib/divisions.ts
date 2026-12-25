import { UNASSIGNED_DIVISION_LABEL } from "./constants";
import type { TraineeModuleItem } from "./types";

export interface ModuleDivisionGroup<T extends TraineeModuleItem = TraineeModuleItem> {
  key: string;
  label: string;
  division: string | null;
  items: T[];
}

export function normalizeDivision(value: string | null | undefined): string | null {
  const normalized = (value ?? "").trim().replace(/\s+/g, " ");
  return normalized.length > 0 ? normalized : null;
}

export function divisionLabel(value: string | null | undefined): string {
  return normalizeDivision(value) ?? UNASSIGNED_DIVISION_LABEL;
}

// Urutan grup mengikuti kemunculan pertama pada urutan modul (order_no);
// modul yang belum punya divisi dikumpulkan paling bawah sebagai "Umum".
export function groupModuleItemsByDivision<T extends TraineeModuleItem>(items: T[]): ModuleDivisionGroup<T>[] {
  const groups = new Map<string, ModuleDivisionGroup<T>>();

  for (const item of items) {
    const division = normalizeDivision(item.division);
    const label = division ?? UNASSIGNED_DIVISION_LABEL;
    const key = division ? `division:${division.toLocaleLowerCase("id-ID")}` : "unassigned";
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.set(key, { key, label, division, items: [item] });
    }
  }

  return Array.from(groups.values()).sort((a, b) => {
    if (a.division === null && b.division !== null) return 1;
    if (a.division !== null && b.division === null) return -1;
    return 0;
  });
}
