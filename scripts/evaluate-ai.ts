/**
 * Evaluasi AI Auto-Summary (rule-based engine) terhadap 20 skenario dummy
 * dengan penilaian manual (ground truth) ala HR hospitality.
 *
 * Jalankan: npm run evaluate:ai
 *
 * Prinsip penilaian MANUAL (dokumen acuan HR):
 *  - "Lanjut Kontrak"      : paket sudah dikonfirmasi lengkap (tanpa parsial),
 *                            rasio approve ≥90%, tanpa item belum lengkap,
 *                            riwayat revisi ≤1, dan tidak ada item menunggu.
 *  - "Tidak Dilanjutkan"   : indikator buruk kuat — revisi kronis (approve <35%
 *                            dengan ≥3 kali revisi), gap kritis (≥30% item belum
 *                            lengkap dengan approve <50%), atau kesiapan sangat
 *                            rendah dengan data sudah cukup dinilai.
 *  - "Perpanjang Probation": semua kondisi di antaranya, termasuk kasus data
 *                            belum cukup (checklist masih sangat kosong) di mana
 *                            HR memberi kesempatan perbaikan terarah.
 *
 * Kecocokan dihitung dari kesamaan label engine (computeRuleBasedSummary) dengan
 * label manual. Selisih yang tercatat adalah kandidat override oleh HRD/GM.
 */
import {
  computeRuleBasedSummary,
  type AiEngineInput,
} from "../src/lib/ai-engine";
import type { RecommendedAction } from "../src/lib/types";

interface Scenario {
  id: string;
  name: string;
  context: string;
  input: AiEngineInput;
  manual: RecommendedAction;
  /** Rentang skor yang wajar menurut penilaian manual (null = skor tidak menentukan). */
  scoreRange: [number, number] | null;
  /** Catatan khusus untuk skenario dengan potensi selisih. */
  note?: string;
}

function makeInput(
  partial: Partial<AiEngineInput> & { totalItems: number },
): AiEngineInput {
  const total = partial.totalItems;
  const filled = partial.filledCount ?? total;
  return {
    filledCount: filled,
    approvedCount: 0,
    revisionCount: 0,
    incompleteCount: 0,
    pendingCount: 0,
    draftCount: total - filled,
    noteCount: 0,
    confirmed: false,
    isPartial: false,
    confirmedAt: null,
    revisionLogCount: 0,
    confirmationCount: 0,
    daysSinceConfirmation: null,
    ...partial,
  };
}

const SCENARIOS: Scenario[] = [
  {
    id: "S01",
    name: "Paket sempurna terkonfirmasi",
    context: "20/20 item terisi & disetujui, konfirmasi lengkap, tanpa revisi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 20,
      noteCount: 8,
      confirmed: true,
      confirmedAt: "2026-11-20T02:00:00.000Z",
      confirmationCount: 1,
      daysSinceConfirmation: 3,
    }),
    manual: "Lanjut Kontrak",
    scoreRange: [85, 100],
  },
  {
    id: "S02",
    name: "Lengkap dengan satu riwayat revisi",
    context: "20/20 disetujui, sempat ada 1 item direvisi sekali lalu lolos.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 20,
      noteCount: 5,
      confirmed: true,
      revisionLogCount: 1,
      confirmationCount: 1,
      daysSinceConfirmation: 4,
    }),
    manual: "Lanjut Kontrak",
    scoreRange: [85, 100],
  },
  {
    id: "S03",
    name: "Konfirmasi parsial — 2 item masih direvisi",
    context: "18/20 disetujui, 2 revisi, konfirmasi parsial di akhir probation.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 18,
      revisionCount: 2,
      revisionLogCount: 2,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 2,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S04",
    name: "Belum dikonfirmasi — 3 item menunggu review",
    context: "17/20 disetujui, 3 submitted, HRD belum konfirmasi paket.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 17,
      pendingCount: 3,
      confirmed: false,
      revisionLogCount: 1,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S05",
    name: "Setengah jalan (10/20 terisi) — masa probation berjalan",
    context: "10 item terisi, 8 disetujui, 2 menunggu, 10 masih kosong, belum konfirmasi.",
    input: makeInput({
      totalItems: 20,
      filledCount: 10,
      approvedCount: 8,
      pendingCount: 2,
      draftCount: 10,
      confirmed: false,
    }),
    manual: "Perpanjang Probation",
    scoreRange: null,
    note: "Kandidat override: HR menilai trainee masih berkembang (setengah paket terisi), sedangkan engine konservatif karena skor di bawah 42.",
  },
  {
    id: "S06",
    name: "Checklist masih kosong (baru mulai)",
    context: "0/20 item terisi, belum ada tinjauan sama sekali.",
    input: makeInput({ totalItems: 20, filledCount: 0, approvedCount: 0, confirmed: false }),
    manual: "Perpanjang Probation",
    scoreRange: null,
    note: "Kandidat override: data belum cukup untuk menilai kegagalan; HR memberi waktu perbaikan di awal probation.",
  },
  {
    id: "S07",
    name: "Revisi kronis",
    context: "Hanya 4/20 disetujui, 6 revisi, 10 menunggu, 6 kali riwayat revisi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 4,
      revisionCount: 6,
      pendingCount: 10,
      revisionLogCount: 6,
      confirmed: false,
    }),
    manual: "Tidak Dilanjutkan",
    scoreRange: null,
  },
  {
    id: "S08",
    name: "Gap kritis item belum lengkap",
    context: "5 disetujui, 8 ditandai belum lengkap, 3 revisi, 4 menunggu — konfirmasi parsial.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 5,
      incompleteCount: 8,
      revisionCount: 3,
      pendingCount: 4,
      revisionLogCount: 3,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
    }),
    manual: "Tidak Dilanjutkan",
    scoreRange: null,
  },
  {
    id: "S09",
    name: "Satu item belum lengkap tersisa",
    context: "19/20 disetujui, 1 ditandai belum lengkap, konfirmasi parsial.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 19,
      incompleteCount: 1,
      revisionLogCount: 1,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 1,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S10",
    name: "Banyak menunggu review di akhir probation",
    context: "12 disetujui, 4 revisi, 4 menunggu, konfirmasi parsial dengan 4 riwayat revisi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 12,
      revisionCount: 4,
      pendingCount: 4,
      revisionLogCount: 4,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 2,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S11",
    name: "Lengkap tapi riwayat revisi 3 kali",
    context: "20/20 disetujui dan konfirmasi lengkap, namun 3 peristiwa revisi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 20,
      noteCount: 6,
      revisionLogCount: 3,
      confirmed: true,
      confirmationCount: 1,
      daysSinceConfirmation: 5,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [80, 100],
  },
  {
    id: "S12",
    name: "Konfirmasi lengkap tapi tertunda 14 hari",
    context: "20/20 disetujui, konfirmasi bersih, tetapi peninjauan terlambat.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 20,
      noteCount: 7,
      confirmed: true,
      confirmationCount: 1,
      daysSinceConfirmation: 14,
    }),
    manual: "Lanjut Kontrak",
    scoreRange: [85, 100],
    note: "Keterlambatan tinjauan memicu gap teks, tetapi tidak mengubah rekomendasi.",
  },
  {
    id: "S13",
    name: "Progres rendah dengan beberapa item belum lengkap",
    context: "4/20 disetujui, 3 belum lengkap, 13 masih kosong, belum konfirmasi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 4,
      incompleteCount: 3,
      draftCount: 13,
      revisionLogCount: 2,
      confirmed: false,
    }),
    manual: "Tidak Dilanjutkan",
    scoreRange: null,
  },
  {
    id: "S14",
    name: "Revisi 3 item namun sisanya sudah aman",
    context: "17 disetujui, 3 revisi aktif, konfirmasi parsial dengan 2 riwayat revisi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 17,
      revisionCount: 3,
      revisionLogCount: 2,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 3,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S15",
    name: "Konfirmasi parsial ringan — 1 item kosong",
    context: "18 disetujui, 1 revisi, 1 belum diisi, konfirmasi parsial.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 18,
      revisionCount: 1,
      filledCount: 19,
      draftCount: 1,
      revisionLogCount: 1,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 1,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S16",
    name: "Progres baik tapi belum dikonfirmasi",
    context: "18/20 disetujui, 2 menunggu, 1 riwayat revisi, HRD belum konfirmasi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 18,
      pendingCount: 2,
      revisionLogCount: 1,
      confirmed: false,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S17",
    name: "60% approve dengan 6 item menunggu",
    context: "12 disetujui, 2 revisi, 6 menunggu, konfirmasi parsial, 3 riwayat revisi.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 12,
      revisionCount: 2,
      pendingCount: 6,
      revisionLogCount: 3,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 6,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
  {
    id: "S18",
    name: "Campuran buruk: 5 belum lengkap + 5 revisi",
    context: "8 disetujui, 5 belum lengkap, 5 revisi, 2 menunggu, konfirmasi parsial.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 8,
      incompleteCount: 5,
      revisionCount: 5,
      pendingCount: 2,
      revisionLogCount: 5,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
    }),
    manual: "Tidak Dilanjutkan",
    scoreRange: null,
  },
  {
    id: "S19",
    name: "Sudah semua approve tapi 2 kali revisi",
    context: "20/20 disetujui, konfirmasi lengkap, 2 peristiwa revisi tercatat.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 20,
      revisionLogCount: 2,
      confirmed: true,
      confirmationCount: 1,
      daysSinceConfirmation: 3,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [80, 100],
    note: "Kebijakan HR: paket dengan ≥2 riwayat revisi perlu probation tambahan meski akhirnya lolos semua.",
  },
  {
    id: "S20",
    name: "Paket parsial lama dengan catatan reflektif minim",
    context: "12 disetujui, 2 revisi, 6 kosong, konfirmasi parsial, terakhir 10 hari lalu.",
    input: makeInput({
      totalItems: 20,
      approvedCount: 12,
      revisionCount: 2,
      revisionLogCount: 1,
      noteCount: 2,
      confirmed: true,
      isPartial: true,
      confirmationCount: 1,
      daysSinceConfirmation: 10,
    }),
    manual: "Perpanjang Probation",
    scoreRange: [42, 84],
  },
];

const ACTIONS: RecommendedAction[] = [
  "Lanjut Kontrak",
  "Perpanjang Probation",
  "Tidak Dilanjutkan",
];

function pad(value: string, width: number): string {
  return value.length >= width ? value.slice(0, width) : value.padEnd(width);
}

function padStart(value: string, width: number): string {
  return value.length >= width ? value : value.padStart(width);
}

function main(): void {
  console.log("=".repeat(96));
  console.log("EVALUASI AI AUTO-SUMMARY — IHG Learning Journey Tracker");
  console.log("Metode: rule-based engine vs penilaian manual HR (20 skenario dummy)");
  console.log("=".repeat(96));
  console.log("");

  const rows = SCENARIOS.map((scenario) => {
    const core = computeRuleBasedSummary(scenario.input, []);
    const predicted = core.recommended_action;
    const score = core.readiness_score;
    const match = predicted === scenario.manual;
    const inRange = scenario.scoreRange
      ? score >= scenario.scoreRange[0] && score <= scenario.scoreRange[1]
      : true;
    return { scenario, predicted, score, match, inRange, summary: core };
  });

  // Tabel hasil per skenario
  console.log(
    `${pad("ID", 5)}${pad("Skenario", 40)}${padStart("Skor", 5)}  ${pad("Manual", 22)}${pad("Engine", 22)}Hasil`,
  );
  console.log("-".repeat(96));
  for (const row of rows) {
    const verdict = row.match ? "SESUAI" : "SELISIH";
    console.log(
      `${pad(row.scenario.id, 5)}${pad(row.scenario.name, 40)}${padStart(
        String(row.score),
        5,
      )}  ${pad(row.scenario.manual, 22)}${pad(row.predicted, 22)}${verdict}${
        row.match && !row.inRange ? " (skor di luar rentang)" : ""
      }`,
    );
  }
  console.log("");

  // Akurasi
  const total = rows.length;
  const correct = rows.filter((row) => row.match).length;
  const accuracy = Math.round((correct / total) * 1000) / 10;
  console.log(`Akurasi kesesuaian rekomendasi : ${correct}/${total} (${accuracy}%)`);

  // Rentang skor
  const withRange = rows.filter((row) => row.scenario.scoreRange !== null);
  const inRangeCount = withRange.filter((row) => row.inRange).length;
  console.log(
    `Skor dalam rentang manual       : ${inRangeCount}/${withRange.length} skenario ber rentang`,
  );

  // Confusion matrix (manual x engine)
  console.log("");
  console.log("Confusion matrix (baris = manual, kolom = engine):");
  console.log(`  ${pad("", 24)}${ACTIONS.map((a) => pad(a, 22)).join("")}`);
  for (const manual of ACTIONS) {
    const cells = ACTIONS.map((predicted) => {
      const count = rows.filter(
        (row) => row.scenario.manual === manual && row.predicted === predicted,
      ).length;
      return pad(String(count), 22);
    });
    console.log(`  ${pad(manual, 24)}${cells.join("")}`);
  }

  // Selisih = kandidat override
  const mismatches = rows.filter((row) => !row.match);
  console.log("");
  console.log(
    mismatches.length === 0
      ? "Tidak ada selisih — seluruh rekomendasi engine sesuai penilaian manual."
      : `Selisih (kandidat override HRD/GM): ${mismatches.length}`,
  );
  for (const row of mismatches) {
    console.log(`  - ${row.scenario.id} ${row.scenario.name}`);
    console.log(`      konteks : ${row.scenario.context}`);
    console.log(`      manual  : ${row.scenario.manual} | engine: ${row.predicted} (skor ${row.score})`);
    if (row.scenario.note) console.log(`      catatan : ${row.scenario.note}`);
  }

  // Skenario dengan catatan khusus yang tetap sesuai
  const notes = rows.filter((row) => row.match && row.scenario.note);
  if (notes.length > 0) {
    console.log("");
    console.log("Catatan skenario yang tetap sesuai:");
    for (const row of notes) {
      console.log(`  - ${row.scenario.id} ${row.scenario.name}: ${row.scenario.note}`);
    }
  }

  console.log("");
  console.log("Kesimpulan:");
  console.log(
    `  Rule-based engine mencapai akurasi ${accuracy}% terhadap penilaian manual HR.`,
  );
  console.log(
    "  Selisih terutama pada kasus data minim/masa awal probation, sehingga override",
  );
  console.log(
    "  oleh HRD/GM tetap menjadi kontrol utama — AI hanya bahan pertimbangan.",
  );
  console.log("=".repeat(96));
}

main();
