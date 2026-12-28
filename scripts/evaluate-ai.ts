/**
 * Evaluasi AI Auto-Summary (rule-based engine) untuk ringkasan penguasaan.
 * Engine hanya meringkas item yang dicentang dan disetujui HRD serta catatan training.
 *
 * Jalankan: npm run evaluate:ai
 */
import {
  computeRuleBasedSummary,
  isMasteredItem,
  type AiEngineInput,
  type AiEngineItem,
} from "../src/lib/ai-engine";

interface Scenario {
  id: string;
  name: string;
  input: AiEngineInput;
  expectedPercent: number;
  expectedMastered: number;
  expectedUnmastered: number;
}

function item(overrides: Partial<AiEngineItem> & { title: string }): AiEngineItem {
  return {
    area: "Onboarding Umum",
    isChecked: true,
    approvalStatus: "approved",
    notes: "",
    approvalNote: "",
    ...overrides,
  };
}

const SCENARIOS: Scenario[] = [
  {
    id: "S01",
    name: "Semua item dicentang dan disetujui",
    input: {
      totalItems: 3,
      items: [
        item({ title: "Item A", notes: "Memahami alur kerja." }),
        item({ title: "Item B", area: "GSE", notes: "Praktik langsung di area kerja." }),
        item({ title: "Item C", area: "GSE" }),
      ],
    },
    expectedPercent: 100,
    expectedMastered: 3,
    expectedUnmastered: 0,
  },
  {
    id: "S02",
    name: "Campuran approved, revisi, dan belum diisi",
    input: {
      totalItems: 4,
      items: [
        item({ title: "Item A", notes: "Memahami alur kerja." }),
        item({ title: "Item B", area: "GSE" }),
        item({ title: "Item C", area: "GSE", approvalStatus: "revision", notes: "Perlu latihan." }),
        item({ title: "Item D", area: "Reservasi", isChecked: false, approvalStatus: "draft" }),
      ],
    },
    expectedPercent: 50,
    expectedMastered: 2,
    expectedUnmastered: 2,
  },
  {
    id: "S03",
    name: "Approved tetapi tidak dicentang tetap belum dikuasai",
    input: {
      totalItems: 2,
      items: [
        item({ title: "Item A" }),
        item({ title: "Item B", isChecked: false, approvalStatus: "approved" }),
      ],
    },
    expectedPercent: 50,
    expectedMastered: 1,
    expectedUnmastered: 1,
  },
  {
    id: "S04",
    name: "Belum ada item yang dikuasai",
    input: {
      totalItems: 2,
      items: [
        item({ title: "Item A", approvalStatus: "submitted" }),
        item({ title: "Item B", isChecked: false, approvalStatus: "incomplete" }),
      ],
    },
    expectedPercent: 0,
    expectedMastered: 0,
    expectedUnmastered: 2,
  },
];

function main(): void {
  let failed = 0;
  console.log("EVALUASI AI AUTO-SUMMARY — RINGKASAN PENGUASAAN");
  for (const scenario of SCENARIOS) {
    const core = computeRuleBasedSummary(scenario.input, []);
    const mastered = scenario.input.items.filter((entry) => isMasteredItem(entry)).length;
    const unmastered = scenario.input.items.length - mastered;
    const ok =
      core.readiness_score === scenario.expectedPercent &&
      (mastered === 0 ? core.strengths.length === 0 : core.strengths.length > 0) &&
      core.gaps.length === scenario.expectedUnmastered &&
      mastered === scenario.expectedMastered &&
      unmastered === scenario.expectedUnmastered;
    if (!ok) failed += 1;
    console.log(
      `${scenario.id} ${ok ? "OK" : "GAGAL"} · ${scenario.name} · ${core.readiness_score}% · ` +
        `${core.strengths.length} area dikuasai · ${core.gaps.length} item belum dikuasai`,
    );
  }
  if (failed > 0) {
    console.error(`${failed} skenario gagal.`);
    process.exitCode = 1;
  } else {
    console.log(`Semua ${SCENARIOS.length} skenario lolos.`);
  }
}

main();
