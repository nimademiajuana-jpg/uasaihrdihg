/**
 * Evaluasi AI Auto-Summary (rule-based engine) untuk ringkasan penguasaan
 * dan penilaian konteks permintaan kelulusan Supervisor Departemen.
 *
 * Jalankan: npm run evaluate:ai
 */
import {
  computeRuleBasedSummary,
  isMasteredItem,
  type AiEngineInput,
  type AiEngineItem,
  type AiRequestContext,
} from "../src/lib/ai-engine";

interface Scenario {
  id: string;
  name: string;
  input: AiEngineInput;
  expectedPercent: number;
  expectedMastered: number;
  expectedUnmastered: number;
  expectedNarrativeIncludes?: string[];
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

function request(overrides: Partial<AiRequestContext> = {}): AiRequestContext {
  return {
    hasRequest: false,
    requestedAt: null,
    requestedByName: null,
    requestedByRole: null,
    isPartial: null,
    note: "",
    approvedCount: null,
    filledCount: null,
    totalItems: null,
    trainingStartDate: null,
    trainingEndDate: null,
    trainingPeriodEnded: false,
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
      request: request({
        hasRequest: true,
        requestedAt: "2026-12-20T09:00:00.000Z",
        requestedByName: "Supervisor FO",
        requestedByRole: "supervisor",
        isPartial: false,
        approvedCount: 3,
        filledCount: 3,
        totalItems: 3,
        trainingStartDate: "2026-09-01",
        trainingEndDate: "2026-12-31",
        trainingPeriodEnded: true,
      }),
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
      request: request(),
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
      request: request(),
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
      request: request(),
    },
    expectedPercent: 0,
    expectedMastered: 0,
    expectedUnmastered: 2,
  },
  {
    id: "S05",
    name: "Permintaan parsial karena masa training berakhir dinilai sebagai bahan pertimbangan",
    input: {
      totalItems: 4,
      items: [
        item({ title: "Item A", notes: "Memahami alur kerja." }),
        item({ title: "Item B", area: "GSE" }),
        item({ title: "Item C", area: "GSE" }),
        item({ title: "Item D", area: "Reservasi", isChecked: false, approvalStatus: "incomplete" }),
      ],
      request: request({
        hasRequest: true,
        requestedAt: "2026-12-31T10:00:00.000Z",
        requestedByName: "Supervisor FO",
        requestedByRole: "supervisor",
        isPartial: true,
        note: "Masa training berakhir 31 Desember 2026; satu modul belum sempat diselesaikan.",
        approvedCount: 3,
        filledCount: 3,
        totalItems: 4,
        trainingStartDate: "2026-09-01",
        trainingEndDate: "2026-12-31",
        trainingPeriodEnded: true,
      }),
    },
    expectedPercent: 75,
    expectedMastered: 3,
    expectedUnmastered: 1,
    expectedNarrativeIncludes: [
      "permintaan kelulusan parsial",
      "Masa training tercatat berakhir",
      "tidak menentukan kelulusan atau penyelesaian program",
    ],
  },
];

function main(): void {
  let failed = 0;
  console.log("EVALUASI AI AUTO-SUMMARY — RINGKASAN PENGUASAAN");
  for (const scenario of SCENARIOS) {
    const core = computeRuleBasedSummary(scenario.input, []);
    const mastered = scenario.input.items.filter((entry) => isMasteredItem(entry)).length;
    const unmastered = scenario.input.items.length - mastered;
    const narrativeOk = (scenario.expectedNarrativeIncludes ?? []).every((phrase) =>
      core.summary_text.includes(phrase),
    );
    const ok =
      core.readiness_score === scenario.expectedPercent &&
      (mastered === 0 ? core.strengths.length === 0 : core.strengths.length > 0) &&
      core.gaps.length === scenario.expectedUnmastered &&
      mastered === scenario.expectedMastered &&
      unmastered === scenario.expectedUnmastered &&
      narrativeOk;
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
