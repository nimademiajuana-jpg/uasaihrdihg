"use client";

import {
  AlertTriangle,
  ArrowRight,
  Award,
  ChevronDown,
  FileCheck2,
  GraduationCap,
  PenLine,
  Search,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { JourneyAnalytics } from "@/components/journey-analytics";
import { DecisionBadge, InitialsAvatar, StatusPill } from "@/components/ui";
import { DEPARTMENT_LABELS, DECISION_LABELS } from "@/lib/constants";
import { cn, formatDate, formatDateTime, percent } from "@/lib/format";
import type { ManagedUser, TraineeSummary } from "@/lib/types";

const CARD_CLASS =
  "rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]";

type StageKey = "pending_gm" | "pending_hrd" | "finalized" | "not_requested";
type GmFilter = "all" | StageKey;
type GmSort = "priority" | "name" | "department" | "ai_desc";

function stageFor(trainee: TraineeSummary): StageKey {
  if (trainee.gmApprovedAt) return "finalized";
  if (trainee.hrdVerifiedAt) return "pending_gm";
  if (trainee.confirmationAt) return "pending_hrd";
  return "not_requested";
}

function priorityRank(trainee: TraineeSummary): number {
  const stage = stageFor(trainee);
  if (stage === "pending_gm") return 0;
  if (stage === "pending_hrd") return 1;
  if (stage === "not_requested") return 2;
  return 3;
}

function GmStatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  tone: "neutral" | "amber" | "sky" | "forest";
}) {
  const toneClass = {
    neutral: "bg-[#f4f1eb] text-slateink",
    amber: "bg-amber-50 text-amber-700",
    sky: "bg-sky-50 text-sky-700",
    forest: "bg-forest-soft text-forest",
  }[tone];

  return (
    <div className={cn(CARD_CLASS, "p-4 sm:p-5")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slateink">{value}</p>
          <p className="mt-1 text-[10px] leading-snug text-[#7b7f85]">{hint}</p>
        </div>
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", toneClass)}>
          {icon}
        </span>
      </div>
    </div>
  );
}

function StrengthList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const shown = items.slice(0, 2);
  return (
    <div className="rounded-lg bg-forest-soft/50 p-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">Sudah dikuasai</p>
      <ul className="mt-1 space-y-1 text-[11px] leading-snug text-[#334155]">
        {shown.map((item, index) => (
          <li key={`${item}-${index}`} className="flex gap-1.5">
            <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-forest" aria-hidden="true" />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
      {items.length > shown.length ? (
        <p className="mt-1 text-[10px] font-medium text-forest">+{items.length - shown.length} lainnya</p>
      ) : null}
    </div>
  );
}

function GapList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const shown = items.slice(0, 2);
  return (
    <div className="rounded-lg bg-amber-50 p-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">Belum dikuasai</p>
      <ul className="mt-1 space-y-1 text-[11px] leading-snug text-[#5b4a2f]">
        {shown.map((item, index) => (
          <li key={`${item}-${index}`} className="flex gap-1.5">
            <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
      {items.length > shown.length ? (
        <p className="mt-1 text-[10px] font-medium text-amber-700">+{items.length - shown.length} lainnya</p>
      ) : null}
    </div>
  );
}

export function GmWorkspace({
  trainees,
  analyticsAccounts,
  initialFocusTraineeId = null,
  children,
}: {
  trainees: TraineeSummary[];
  analyticsAccounts: ManagedUser[];
  initialFocusTraineeId?: number | null;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GmFilter>("all");
  const [sortMode, setSortMode] = useState<GmSort>("priority");
  const [selectedId, setSelectedId] = useState<number | null>(initialFocusTraineeId);

  useEffect(() => {
    if (initialFocusTraineeId == null) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`gm-trainee-${initialFocusTraineeId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [initialFocusTraineeId]);

  const pendingGm = trainees.filter((trainee) => stageFor(trainee) === "pending_gm");
  const pendingHrd = trainees.filter((trainee) => stageFor(trainee) === "pending_hrd");
  const finalized = trainees.filter((trainee) => stageFor(trainee) === "finalized");
  const notRequested = trainees.filter((trainee) => stageFor(trainee) === "not_requested");

  const filterOptions: Array<{ value: GmFilter; label: string; count: number }> = [
    { value: "all", label: "Semua", count: trainees.length },
    { value: "pending_gm", label: "Perlu Tanda Tangan", count: pendingGm.length },
    { value: "pending_hrd", label: "Menunggu HRD", count: pendingHrd.length },
    { value: "finalized", label: "Selesai", count: finalized.length },
    { value: "not_requested", label: "Belum Diajukan", count: notRequested.length },
  ];

  const visibleTrainees = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = trainees.filter((trainee) => {
      if (filter !== "all" && stageFor(trainee) !== filter) return false;
      if (!query) return true;
      const deptLabel = DEPARTMENT_LABELS[trainee.department] ?? trainee.department;
      const haystack = [
        trainee.fullName,
        trainee.username,
        trainee.department,
        deptLabel,
        trainee.cohort ?? "",
        trainee.hrdNote,
        trainee.aiSummary ?? "",
        trainee.decision ? DECISION_LABELS[trainee.decision] ?? trainee.decision : "",
      ];
      return haystack.some((value) => value.toLowerCase().includes(query));
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === "name") return a.fullName.localeCompare(b.fullName, "id");
      if (sortMode === "department") {
        return (
          a.department.localeCompare(b.department, "id") ||
          a.fullName.localeCompare(b.fullName, "id")
        );
      }
      if (sortMode === "ai_desc") {
        return (
          (b.aiScore ?? -1) - (a.aiScore ?? -1) ||
          a.fullName.localeCompare(b.fullName, "id")
        );
      }
      return (
        priorityRank(a) - priorityRank(b) ||
        a.fullName.localeCompare(b.fullName, "id")
      );
    });
  }, [trainees, search, filter, sortMode]);

  function toggleRow(id: number) {
    setSelectedId((current) => (current === id ? null : id));
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, id: number) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleRow(id);
    }
  }

  return (
    <>
      <span id="ruang-tinjauan" className="block scroll-mt-24" aria-hidden="true" />
      <section id="keputusan-final" className="scroll-mt-24" aria-labelledby="keputusan-final-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">
              Keputusan Akhir &amp; Tanda Tangan
            </p>
            <h2
              id="keputusan-final-title"
              className="mt-0.5 text-[20px] font-semibold tracking-[-0.01em] text-slateink sm:text-[22px]"
            >
              Keputusan Final Trainee
            </h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-[#7b7f85]">
              Tinjau ringkasan akhir trainee dan catatan HRD, lalu berikan tanda tangan terakhir sebagai General
              Manager.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pendingGm.length > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                {pendingGm.length} menunggu tanda tangan
              </span>
            ) : (
              <span className="rounded-full bg-forest-soft px-2.5 py-1 text-[11px] font-semibold text-forest">
                Tidak ada antrean tanda tangan
              </span>
            )}
            <span className="rounded-full bg-forest-soft px-2.5 py-1 text-[11px] font-semibold text-forest">
              {finalized.length} selesai
            </span>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
              {trainees.length} trainee
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <GmStatCard
            label="Total Trainee Aktif"
            value={trainees.length}
            hint="Trainee dan probation aktif di properti ini"
            icon={<GraduationCap className="h-4 w-4" strokeWidth={1.9} />}
            tone="neutral"
          />
          <GmStatCard
            label="Menunggu Tanda Tangan"
            value={pendingGm.length}
            hint="Sudah disetujui HRD, siap diputuskan GM"
            icon={<PenLine className="h-4 w-4" strokeWidth={1.9} />}
            tone="amber"
          />
          <GmStatCard
            label="Menunggu Persetujuan HRD"
            value={pendingHrd.length}
            hint="Diajukan Supervisor, belum diteruskan HRD"
            icon={<UserCheck className="h-4 w-4" strokeWidth={1.9} />}
            tone="sky"
          />
          <GmStatCard
            label="Sudah Ditandatangani"
            value={finalized.length}
            hint="Keputusan final telah sah dan tercatat"
            icon={<Award className="h-4 w-4" strokeWidth={1.9} />}
            tone="forest"
          />
        </div>

        {pendingGm.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs leading-relaxed text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <p className="min-w-[200px] flex-1">
              <span className="font-bold">{pendingGm.length} trainee</span> sudah disetujui HRD dan menunggu tanda tangan
              akhir Anda.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter("pending_gm");
                setOpen(true);
              }}
              className="rounded-full border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
            >
              Lihat yang menunggu
            </button>
          </div>
        ) : null}
      </section>

      <section className={cn(CARD_CLASS, "mt-5 overflow-hidden")} aria-labelledby="daftar-keputusan-title">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="daftar-keputusan-body"
            className="order-1 min-w-0 flex-1 text-left"
          >
            <span id="daftar-keputusan-title" className="block text-sm font-semibold text-slateink">
              Daftar Trainee &amp; Tanda Tangan Akhir
            </span>
            <span className="mt-0.5 block text-[11px] text-[#7b7f85]">
              {pendingGm.length} perlu ditandatangani · {finalized.length} selesai · klik baris untuk melihat ringkasan
              akhir dan catatan HRD
            </span>
          </button>

          <div className="relative order-2 w-full sm:w-[260px]">
            <Search
              className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9a9da3]"
              strokeWidth={1.8}
            />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                if (event.target.value) setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              placeholder="Cari nama, username, departemen..."
              aria-label="Cari trainee dan catatan HRD"
              className="h-9 w-full rounded-lg border border-[#ddd7cc] bg-white pl-9 pr-8 text-xs font-medium text-slateink placeholder:font-normal placeholder:text-[#9a9da3] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[#7b7f85] hover:bg-[#f0eee8] hover:text-slateink"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? "Tutup daftar trainee" : "Buka daftar trainee"}
            aria-expanded={open}
            className="order-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#ddd7cc] bg-white text-[#6b7078] transition-colors hover:bg-[#f7f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30"
          >
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", open ? "rotate-180" : "")}
              strokeWidth={2}
            />
          </button>
        </div>

        {open ? (
          <div id="daftar-keputusan-body">
            <div className="flex flex-col gap-3 border-t border-[#e4e0d8]/70 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter tahap keputusan">
                {filterOptions.map((option) => {
                  const active = filter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(option.value)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30",
                        active
                          ? "bg-forest text-white shadow-sm"
                          : "border border-[#ddd7cc] bg-white text-[#5b6264] hover:bg-[#f7f6f2]",
                      )}
                    >
                      {option.label}
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px] leading-none",
                          active ? "bg-white/20 text-white" : "bg-[#f4f1eb] text-[#5b6264]",
                        )}
                      >
                        {option.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#7b7f85]">
                  {visibleTrainees.length} dari {trainees.length} trainee
                </span>
                <label
                  htmlFor="gm-sort"
                  className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                >
                  Urutkan
                </label>
                <select
                  id="gm-sort"
                  value={sortMode}
                  onChange={(event) => setSortMode(event.target.value as GmSort)}
                  className="h-8 rounded-lg border border-[#ddd7cc] bg-white px-2 text-[11px] font-medium text-slateink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                >
                  <option value="priority">Prioritas Tindakan</option>
                  <option value="name">Nama (A–Z)</option>
                  <option value="department">Departemen (A–Z)</option>
                  <option value="ai_desc">Penguasaan AI Tertinggi</option>
                </select>
              </div>
            </div>

            {visibleTrainees.length === 0 ? (
              <div className="border-t border-[#e4e0d8]/70 px-5 py-10 text-center">
                <p className="text-sm font-semibold text-slateink">Tidak ada trainee yang cocok.</p>
                <p className="mt-1 text-xs text-[#7b7f85]">
                  Ubah kata kunci pencarian atau filter untuk melihat daftar lainnya.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-[#e4e0d8]/70">
                <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4e0d8] bg-[#f7f6f2]/80">
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85] sm:px-5"
                      >
                        Trainee
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                      >
                        Kemajuan
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                      >
                        Ringkasan Akhir
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                      >
                        Catatan HRD
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                      >
                        Tahap
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85] sm:px-5"
                      >
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTrainees.map((trainee) => {
                      const stage = stageFor(trainee);
                      const expanded = selectedId === trainee.id;
                      const deptLabel = DEPARTMENT_LABELS[trainee.department] ?? trainee.department;
                      const progress = percent(trainee.approved, trainee.total);
                      return (
                        <Fragment key={trainee.id}>
                          <tr
                            id={`gm-trainee-${trainee.id}`}
                            tabIndex={0}
                            aria-expanded={expanded}
                            onClick={(event) => {
                              if ((event.target as HTMLElement).closest("a,button")) return;
                              toggleRow(trainee.id);
                            }}
                            onKeyDown={(event) => handleRowKeyDown(event, trainee.id)}
                            className={cn(
                              "cursor-pointer border-b border-[#ece8e1] align-top transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/30",
                              expanded ? "bg-[#fbfaf8]" : "bg-white hover:bg-[#faf9f6]",
                            )}
                          >
                            <td className="px-4 py-3.5 sm:px-5">
                              <div className="flex items-center gap-2.5">
                                <InitialsAvatar
                                  name={trainee.fullName}
                                  photoUrl={trainee.photoUrl}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-slateink">
                                    {trainee.fullName}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] text-[#7b7f85]">
                                    {trainee.username} · {deptLabel}
                                    {trainee.cohort ? ` · ${trainee.cohort}` : ""}
                                  </p>
                                </div>
                                <ChevronDown
                                  className={cn(
                                    "h-3.5 w-3.5 shrink-0 text-[#9a9da3] transition-transform",
                                    expanded ? "rotate-180" : "",
                                  )}
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="w-[130px]">
                                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                                  <span className="text-forest">{progress}%</span>
                                  <span className="text-[#7b7f85]">
                                    {trainee.approved}/{trainee.total} item
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#eeece6]">
                                  <div
                                    className="h-full rounded-full bg-forest"
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                                <p className="mt-1 text-[10px] text-[#8a8d95]">
                                  {trainee.filled}/{trainee.total} terisi
                                </p>
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="min-w-[170px] max-w-[220px]">
                                {trainee.aiScore !== null ? (
                                  <>
                                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slateink">
                                      <Sparkles
                                        className="h-3.5 w-3.5 shrink-0 text-forest"
                                        strokeWidth={1.9}
                                      />
                                      {trainee.aiScore}% penguasaan
                                    </p>
                                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#7b7f85]">
                                      {trainee.aiSummary || "Ringkasan naratif belum tersedia."}
                                    </p>
                                  </>
                                ) : (
                                  <span className="text-[11px] text-[#8a8d95]">
                                    Belum ada ringkasan akhir
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="min-w-[160px] max-w-[220px]">
                                {trainee.hrdVerifiedAt ? (
                                  <>
                                    {trainee.hrdNote ? (
                                      <p className="line-clamp-2 text-[11px] leading-snug text-slateink">
                                        &ldquo;{trainee.hrdNote}&rdquo;
                                      </p>
                                    ) : (
                                      <p className="text-[11px] italic text-[#8a8d95]">
                                        Tanpa catatan khusus
                                      </p>
                                    )}
                                    <p className="mt-0.5 truncate text-[10px] text-[#8a8d95]">
                                      {trainee.hrdApprovedByName ?? "HRD"} ·{" "}
                                      {formatDate(trainee.hrdVerifiedAt)}
                                    </p>
                                  </>
                                ) : (
                                  <span className="text-[11px] text-[#8a8d95]">Belum tersedia</span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              {stage === "finalized" ? (
                                <div className="space-y-1">
                                  <DecisionBadge decision={trainee.decision} />
                                  <p className="text-[10px] text-[#7b7f85]">
                                    {formatDate(trainee.gmApprovedAt)}
                                  </p>
                                </div>
                              ) : stage === "pending_gm" ? (
                                <StatusPill tone="warning" dot={false}>
                                  Menunggu tanda tangan GM
                                </StatusPill>
                              ) : stage === "pending_hrd" ? (
                                <StatusPill tone="info" dot={false}>
                                  Menunggu persetujuan HRD
                                </StatusPill>
                              ) : (
                                <StatusPill tone="neutral" dot={false}>
                                  Belum ada permintaan
                                </StatusPill>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right sm:px-5">
                              <div className="flex flex-col items-end gap-1.5">
                                <Link
                                  href={`/evaluations/${trainee.id}`}
                                  className={cn(
                                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30",
                                    stage === "pending_gm"
                                      ? "bg-forest text-white hover:bg-[#185a39]"
                                      : "border border-[#d6ddd8] bg-white text-forest hover:bg-forest-soft/60",
                                  )}
                                >
                                  {stage === "pending_gm" ? (
                                    <PenLine className="h-3 w-3" strokeWidth={2} />
                                  ) : null}
                                  {stage === "pending_gm" ? "Tanda Tangani" : "Lihat Evaluasi"}
                                </Link>
                                {trainee.certificateId ? (
                                  <Link
                                    href={`/certificates/${trainee.certificateId}`}
                                    className="text-[10px] font-semibold text-forest hover:underline"
                                  >
                                    Lihat sertifikat
                                  </Link>
                                ) : null}
                              </div>
                            </td>
                          </tr>

                          {expanded ? (
                            <tr className="border-b border-[#e4e0d8] bg-[#fbfaf8] last:border-b-0">
                              <td colSpan={6} className="px-4 py-4 sm:px-5">
                                <div className="space-y-3.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[11px] text-[#7b7f85]">
                                      Ringkasan akhir &amp; catatan HRD untuk{" "}
                                      <span className="font-semibold text-slateink">
                                        {trainee.fullName}
                                      </span>
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedId(null)}
                                      className="rounded-full border border-[#ddd7cc] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#5b6264] transition-colors hover:bg-[#f7f6f2]"
                                    >
                                      Tutup ringkasan
                                    </button>
                                  </div>

                                  <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                                    <div className="rounded-xl border border-[#e4e0d8] bg-white p-3.5">
                                      <div className="flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-soft text-forest">
                                          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} />
                                        </span>
                                        <h3 className="text-xs font-semibold text-slateink">
                                          Ringkasan Akhir Trainee
                                        </h3>
                                      </div>

                                      {trainee.aiScore !== null ? (
                                        <>
                                          <div className="mt-3 flex items-start gap-4">
                                            <div className="shrink-0">
                                              <p className="text-2xl font-semibold leading-none tracking-tight text-slateink">
                                                {trainee.aiScore}%
                                              </p>
                                              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-forest">
                                                Penguasaan
                                              </p>
                                            </div>
                                            <p className="min-w-0 text-[11px] leading-relaxed text-[#4b5563]">
                                              {trainee.aiSummary || "Ringkasan naratif belum tersedia."}
                                            </p>
                                          </div>
                                          {trainee.aiStrengths.length > 0 || trainee.aiGaps.length > 0 ? (
                                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                              <StrengthList items={trainee.aiStrengths} />
                                              <GapList items={trainee.aiGaps} />
                                            </div>
                                          ) : null}
                                          <p className="mt-3 border-t border-[#ece8e1] pt-2 text-[10px] leading-relaxed text-[#7b7f85]">
                                            Checklist {trainee.approved}/{trainee.total} item disetujui ·{" "}
                                            {trainee.filled}/{trainee.total} terisi · Diperbarui{" "}
                                            {formatDateTime(trainee.aiUpdatedAt)}
                                          </p>
                                        </>
                                      ) : (
                                        <p className="mt-3 text-[11px] leading-relaxed text-[#7b7f85]">
                                          Belum ada AI Auto-Summary. Ringkasan akhir dapat dibuat HRD setelah
                                          permintaan kelulusan Supervisor tersedia.
                                        </p>
                                      )}
                                    </div>

                                    <div className="rounded-xl border border-[#e4e0d8] bg-white p-3.5">
                                      <div className="flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-soft text-forest">
                                          <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                                        </span>
                                        <h3 className="text-xs font-semibold text-slateink">
                                          Catatan dari HRD
                                        </h3>
                                      </div>

                                      {trainee.hrdVerifiedAt ? (
                                        <>
                                          <p className="mt-2 text-[10px] text-[#7b7f85]">
                                            Disetujui oleh{" "}
                                            <span className="font-semibold text-slateink">
                                              {trainee.hrdApprovedByName ?? "HRD"}
                                            </span>{" "}
                                            pada {formatDateTime(trainee.hrdVerifiedAt)}
                                          </p>
                                          <blockquote className="mt-2 rounded-xl border border-forest/15 bg-forest-soft/40 px-3 py-2.5 text-[11px] leading-relaxed text-[#334155]">
                                            {trainee.hrdNote ? (
                                              <>&ldquo;{trainee.hrdNote}&rdquo;</>
                                            ) : (
                                              <span className="italic text-[#7b7f85]">
                                                HRD tidak menambahkan catatan khusus untuk permintaan ini.
                                              </span>
                                            )}
                                          </blockquote>
                                        </>
                                      ) : trainee.confirmationAt ? (
                                        <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-[11px] leading-relaxed text-sky-800">
                                          Permintaan sudah diajukan Supervisor dan menunggu persetujuan HRD.
                                          Catatan HRD akan tampil di sini setelah disetujui.
                                        </p>
                                      ) : (
                                        <p className="mt-3 rounded-xl border border-[#e4e0d8] bg-[#f7f6f2] px-3 py-2.5 text-[11px] leading-relaxed text-[#7b7f85]">
                                          Belum ada permintaan kelulusan dari Supervisor Departemen, sehingga
                                          belum ada catatan HRD.
                                        </p>
                                      )}

                                      {stage === "finalized" ? (
                                        <div className="mt-3 rounded-xl border border-forest/15 bg-forest-soft/40 p-3">
                                          <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">
                                            Tanda tangan akhir
                                          </p>
                                          <p className="mt-1 text-[11px] font-semibold text-slateink">
                                            {trainee.decision
                                              ? DECISION_LABELS[trainee.decision] ?? trainee.decision
                                              : "Selesai"}
                                          </p>
                                          <p className="mt-0.5 text-[10px] leading-relaxed text-[#7b7f85]">
                                            Ditandatangani {formatDateTime(trainee.gmApprovedAt)} oleh{" "}
                                            {trainee.gmApprovedByName ?? "General Manager"}
                                          </p>
                                        </div>
                                      ) : null}

                                      <div className="mt-3 flex flex-wrap items-center gap-2">
                                        <Link
                                          href={`/evaluations/${trainee.id}`}
                                          className={cn(
                                            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30",
                                            stage === "pending_gm"
                                              ? "bg-forest text-white hover:bg-[#185a39]"
                                              : "border border-[#d6ddd8] bg-white text-forest hover:bg-forest-soft/60",
                                          )}
                                        >
                                          {stage === "pending_gm"
                                            ? "Buka Evaluasi & Tanda Tangani"
                                            : "Buka Evaluasi"}
                                          <ArrowRight className="h-3 w-3" strokeWidth={2} />
                                        </Link>
                                        {trainee.certificateId ? (
                                          <Link
                                            href={`/certificates/${trainee.certificateId}`}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-[#d6ddd8] bg-white px-3 py-1.5 text-[11px] font-semibold text-forest transition-colors hover:bg-forest-soft/60"
                                          >
                                            <Award className="h-3 w-3" strokeWidth={1.9} />
                                            Lihat Sertifikat
                                          </Link>
                                        ) : null}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-[#e4e0d8] bg-[#fbfaf8] px-4 py-3 text-[11px] leading-relaxed text-[#7b7f85] sm:px-5">
              <span className="font-semibold text-slateink">Alur tanda tangan akhir:</span> Supervisor
              Departemen mengajukan permintaan kelulusan → HRD menyetujui dan menuliskan catatan → General
              Manager meninjau ringkasan akhir lalu menandatangani keputusan final. E-sertifikat terbit otomatis
              setelah keputusan final.
            </div>
          </div>
        ) : null}
      </section>

      {children}

      <div className="mt-8">
        <JourneyAnalytics
          accounts={analyticsAccounts}
          onOpenAccount={(id) => router.push(`/evaluations/${id}`)}
        />
      </div>
    </>
  );
}
