"use client";

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  KeyRound,
  Loader2,
  Lock,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { InitialsAvatar, StatusPill } from "@/components/ui";
import { durationDays, durationLabel, trainingPeriodLabel, learningProgressLabel } from "@/lib/analytics";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/format";
import type { LearningStage, ManagedUser } from "@/lib/types";

const STAGE_TONE: Record<LearningStage, "neutral" | "success" | "warning" | "danger" | "info"> = {
  selesai: "success",
  menunggu_gm: "info",
  menunggu_hrd: "warning",
  belum_konfirmasi: "neutral",
  belum_mulai: "neutral",
  nonaktif: "neutral",
};

type SortMode = "recent" | "name" | "department" | "active" | "inactive";

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: "recent", label: "Terakhir Beraktivitas" },
  { value: "name", label: "Nama (A–Z)" },
  { value: "department", label: "Departemen (A–Z)" },
  { value: "active", label: "Akun Aktif" },
  { value: "inactive", label: "Inaktif" },
];

interface Feedback {
  tone: "success" | "error";
  text: string;
}

function activityTime(value: string | null): number {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function byRecentActivity(a: ManagedUser, b: ManagedUser): number {
  return (
    activityTime(b.lastActiveAt) - activityTime(a.lastActiveAt) ||
    a.fullName.localeCompare(b.fullName, "id")
  );
}

export function UnifiedAccountsTable({
  users,
  focusAccountId,
  focusNonce,
  onSelectedChange,
  title = "Daftar Trainee",
  sectionId = "daftar-trainee",
  emptyMessage = "Belum ada akun operasional pada properti ini.",
  showNote = true,
}: {
  users: ManagedUser[];
  focusAccountId?: number | null;
  focusNonce?: number;
  onSelectedChange?: (id: number | null) => void;
  title?: string;
  sectionId?: string;
  emptyMessage?: string;
  showNote?: boolean;
}) {
  const router = useRouter();
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(focusAccountId != null);
  const [selectedId, setSelectedId] = useState<number | null>(focusAccountId ?? null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [resetTargetId, setResetTargetId] = useState<number | null>(null);
  const [resetPin, setResetPin] = useState("");
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    if (focusAccountId == null) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`account-row-${focusAccountId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusAccountId, focusNonce]);

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = query
      ? users.filter((entry) => {
          const department = entry.department
            ? DEPARTMENT_LABELS[entry.department] ?? entry.department
            : "";
          const haystack = [
            entry.fullName,
            entry.username ?? "",
            entry.email ?? "",
            entry.role,
            ROLE_LABELS[entry.role] ?? "",
            entry.department ?? "",
            department,
            entry.cohort ?? "",
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(query);
        })
      : [...users];

    if (sortMode === "name") {
      return list.sort((a, b) => a.fullName.localeCompare(b.fullName, "id"));
    }
    if (sortMode === "department") {
      return list.sort((a, b) => {
        const departmentA = a.department ? DEPARTMENT_LABELS[a.department] ?? a.department : "";
        const departmentB = b.department ? DEPARTMENT_LABELS[b.department] ?? b.department : "";
        if (!departmentA && departmentB) return 1;
        if (departmentA && !departmentB) return -1;
        return (
          departmentA.localeCompare(departmentB, "id") ||
          a.fullName.localeCompare(b.fullName, "id")
        );
      });
    }
    if (sortMode === "active") {
      return list.filter((entry) => entry.isActive).sort(byRecentActivity);
    }
    if (sortMode === "inactive") {
      return list.filter((entry) => !entry.isActive).sort(byRecentActivity);
    }
    return list.sort(byRecentActivity);
  }, [search, sortMode, users]);

  async function runAction(
    userId: number,
    body: Record<string, unknown>,
  ): Promise<{ ok: boolean; message?: string; error?: string }> {
    setBusyId(userId);
    setRowError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/accounts/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; error?: string }
        | null;
      if (!response.ok || !data?.ok) {
        const error = data?.error ?? "Aksi gagal diproses.";
        setRowError({ id: userId, text: error });
        return { ok: false, error };
      }
      setFeedback({ tone: "success", text: data.message ?? "Aksi berhasil." });
      router.refresh();
      return { ok: true, message: data.message };
    } catch {
      const error = "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";
      setRowError({ id: userId, text: error });
      return { ok: false, error };
    } finally {
      setBusyId(null);
    }
  }

  function toggleSelected(userId: number) {
    const next = selectedId === userId ? null : userId;
    setSelectedId(next);
    onSelectedChange?.(next);
    setResetTargetId(null);
    setResetPin("");
    setDeleteTargetId(null);
    setRowError(null);
    setFeedback(null);
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, userId: number) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleSelected(userId);
    }
  }

  function openReset(userId: number) {
    setSelectedId(userId);
    setResetTargetId(userId);
    setResetPin("");
    setRowError(null);
    setDeleteTargetId(null);
    setFeedback(null);
  }

  function openDelete(userId: number) {
    setSelectedId(userId);
    setDeleteTargetId(userId);
    setResetTargetId(null);
    setResetPin("");
    setRowError(null);
    setFeedback(null);
  }

  async function submitReset(event: FormEvent<HTMLFormElement>, userId: number) {
    event.preventDefault();
    if (!/^\d{6}$/.test(resetPin)) {
      setRowError({ id: userId, text: "PIN sementara harus 6 digit angka." });
      return;
    }
    const result = await runAction(userId, { action: "reset_pin", pin: resetPin });
    if (result.ok) {
      setResetTargetId(null);
      setResetPin("");
    }
  }

  async function toggleActive(user: ManagedUser) {
    setDeleteTargetId(null);
    setResetTargetId(null);
    setResetPin("");
    await runAction(user.id, { action: "set_active", isActive: !user.isActive });
  }

  async function confirmDelete(user: ManagedUser) {
    const result = await runAction(user.id, { action: "delete" });
    setDeleteTargetId(null);
    if (result.ok) {
      setSelectedId(null);
      onSelectedChange?.(null);
    }
  }

  const activeCount = users.filter((entry) => entry.isActive).length;

  return (
    <div className="space-y-4">
      {feedback ? (
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
            feedback.tone === "success"
              ? "border-forest/20 bg-forest-soft text-forest"
              : "border-red-200 bg-red-50 text-red-700",
          )}
          role="status"
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          )}
          <p className="flex-1 font-medium">{feedback.text}</p>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup pesan" className="shrink-0">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls={`${sectionId}-body`}
            className="order-1 min-w-0 text-left"
          >
            <span className="block text-sm font-semibold text-slateink">{title}</span>
            <span className="mt-0.5 block text-[11px] text-[#7b7f85]">
              {activeCount} aktif · {users.length - activeCount} nonaktif
              {open ? " · klik akun untuk detail & edit" : " · klik untuk melihat daftar"}
            </span>
          </button>
          <div className="relative order-3 w-full sm:order-2 sm:w-56 md:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8d95]"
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
              aria-label={`Cari di ${title}`}
              className="h-9 w-full rounded-lg border border-[#ddd7cc] bg-white pl-9 pr-8 text-xs font-medium text-slateink placeholder:font-normal placeholder:text-[#9a9da3] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[#7b7f85] hover:bg-[#f0eee8] hover:text-slateink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls={`${sectionId}-body`}
            aria-label={open ? `Tutup ${title}` : `Buka ${title}`}
            className="order-2 ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e4e0d8] bg-[#f7f6f2] text-[#5b6264] transition-colors hover:bg-[#f0eee8] sm:order-3"
          >
            <ChevronDown
              className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
              strokeWidth={1.9}
            />
          </button>
        </div>

        {open ? (
          <div id={`${sectionId}-body`} className="border-t border-[#e4e0d8]">
            {users.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#7b7f85]">{emptyMessage}</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e0d8]/70 px-4 py-2.5 sm:px-5">
                  <p className="text-[11px] text-[#7b7f85]">
                    {visibleUsers.length !== users.length
                      ? `${visibleUsers.length} dari ${users.length} akun ditampilkan`
                      : `${users.length} akun`}
                  </p>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`${sectionId}-sort`} className="text-[11px] font-semibold text-[#7b7f85]">
                      Urutkan
                    </label>
                    <select
                      id={`${sectionId}-sort`}
                      value={sortMode}
                      onChange={(event) => setSortMode(event.target.value as SortMode)}
                      className="h-9 w-auto rounded-lg border border-[#ddd7cc] bg-white px-2.5 text-xs font-semibold text-slateink focus:border-forest focus:outline-none"
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {visibleUsers.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-[#7b7f85]">
                    {search.trim()
                      ? "Tidak ada akun yang cocok dengan pencarian."
                      : "Tidak ada akun pada filter ini."}
                  </div>
                ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[640px]">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Departemen</th>
                  <th>Terakhir Aktif</th>
                  <th className="w-8 text-right">
                    <span className="sr-only">Pilih akun</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((user) => {
                  const busy = busyId === user.id;
                  const isSelected = selectedId === user.id;
                  const isResetting = resetTargetId === user.id;
                  const isDeleting = deleteTargetId === user.id;
                  const rowErr = rowError?.id === user.id ? rowError.text : null;
                  const days = durationDays(user);

                  return (
                    <Fragment key={user.id}>
                      <tr
                        id={`account-row-${user.id}`}
                        tabIndex={0}
                        aria-expanded={isSelected}
                        onClick={() => toggleSelected(user.id)}
                        onKeyDown={(event) => handleRowKeyDown(event, user.id)}
                        className={cn(
                          "cursor-pointer align-top transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40",
                          !user.isActive
                            ? "bg-slate-100/80 text-slate-400 opacity-75"
                            : isSelected
                              ? "bg-forest-soft/40"
                              : "hover:bg-[#f7f6f2]/70",
                        )}
                      >
                        <td>
                          <div className="flex items-start gap-3">
                            <div className={cn("shrink-0", !user.isActive && "grayscale")}>
                              <InitialsAvatar name={user.fullName} photoUrl={user.photoUrl} size="sm" />
                            </div>
                            <div className="min-w-0">
                              <p
                                className={cn(
                                  "flex flex-wrap items-center gap-1.5 text-sm font-semibold",
                                  user.isActive ? "text-slateink" : "text-slate-500",
                                )}
                              >
                                {user.fullName}
                                {user.isAnchorHrd ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200">
                                    <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                                    HRD Paten
                                  </span>
                                ) : null}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p
                            className={cn(
                              "whitespace-nowrap text-xs font-medium",
                              user.isActive ? "text-[#4b5563]" : "text-slate-500",
                            )}
                          >
                            {user.department ? DEPARTMENT_LABELS[user.department] ?? user.department : "—"}
                          </p>
                        </td>
                        <td>
                          <p
                            className={cn(
                              "whitespace-nowrap text-[11px]",
                              user.isActive ? "text-[#7b7f85]" : "text-slate-400",
                            )}
                          >
                            {formatDateTime(user.lastActiveAt)}
                          </p>
                        </td>
                        <td className="text-right">
                          <ChevronDown
                            className={cn(
                              "ml-auto h-4 w-4 transition-transform",
                              user.isActive ? "text-[#7b7f85]" : "text-slate-400",
                              isSelected && "rotate-180",
                            )}
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                        </td>
                      </tr>

                      {isSelected ? (
                        <tr>
                          <td colSpan={4} className="!border-b !border-[#e4e0d8] !bg-[#fbfaf8] !px-4 !py-4">
                            <div className="space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs text-[#7b7f85]">
                                  Detail akun{" "}
                                  <span className="font-semibold text-slateink">{user.fullName}</span>
                                </p>
                                <button
                                  type="button"
                                  onClick={() => toggleSelected(user.id)}
                                  className="text-[11px] font-semibold text-[#7b7f85] hover:text-slateink"
                                >
                                  Tutup
                                </button>
                              </div>

                              <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                                <div className="rounded-xl border border-[#e4e0d8] bg-white p-3.5">
                                  <div className="flex items-center gap-2">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-soft text-forest">
                                      <UserRound className="h-3.5 w-3.5" strokeWidth={1.9} />
                                    </span>
                                    <h4 className="text-xs font-semibold text-slateink">Detail Akun</h4>
                                  </div>

                                  <dl className="mt-3 grid gap-x-4 gap-y-2 text-[11px] sm:grid-cols-2">
                                    <div>
                                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Username</dt>
                                      <dd className="mt-0.5 font-mono font-semibold text-slateink">{user.username ?? "—"}</dd>
                                    </div>
                                    <div>
                                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Role</dt>
                                      <dd className="mt-0.5 font-medium text-slateink">{ROLE_LABELS[user.role] ?? user.role}</dd>
                                    </div>
                                    <div>
                                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Email</dt>
                                      <dd className="mt-0.5 break-all text-[#4b5563]">{user.email ?? "—"}</dd>
                                    </div>
                                    <div>
                                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Departemen</dt>
                                      <dd className="mt-0.5 text-[#4b5563]">
                                        {user.department ? DEPARTMENT_LABELS[user.department] ?? user.department : "—"}
                                      </dd>
                                    </div>
                                    {user.cohort ? (
                                      <div>
                                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Cohort</dt>
                                        <dd className="mt-0.5 text-[#4b5563]">{user.cohort}</dd>
                                      </div>
                                    ) : null}
                                    <div>
                                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Status</dt>
                                      <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                                        <StatusPill
                                          tone={user.isActive ? "success" : "neutral"}
                                          className="px-2 py-0.5 text-[10px]"
                                        >
                                          {user.isActive ? "Aktif" : "Nonaktif"}
                                        </StatusPill>
                                        {user.isTrainee && user.learningStage ? (
                                          <StatusPill
                                            tone={STAGE_TONE[user.learningStage]}
                                            dot={false}
                                            className="px-2 py-0.5 text-[10px]"
                                          >
                                            {user.learningStageLabel}
                                          </StatusPill>
                                        ) : null}
                                        {user.mustChangePin ? (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                                            <Lock className="h-3 w-3" strokeWidth={2} />
                                            Wajib ganti PIN
                                          </span>
                                        ) : null}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8a8d95]">Terakhir Aktif</dt>
                                      <dd className="mt-0.5 text-[#4b5563]">{formatDateTime(user.lastActiveAt)}</dd>
                                    </div>
                                  </dl>

                                  {user.isTrainee ? (
                                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#ece8e1] pt-2.5 text-[10px] text-[#7b7f85]">
                                      <span>
                                        Progres: <span className="font-semibold text-slateink">{learningProgressLabel(user)}</span>
                                      </span>
                                      <span>
                                        Masa training:{" "}
                                        <span className="font-semibold text-slateink">
                                          {trainingPeriodLabel(user)}
                                        </span>
                                      </span>
                                      <span>
                                        Durasi: <span className="font-semibold text-slateink">{durationLabel(days)}</span>
                                      </span>
                                    </div>
                                  ) : (
                                    <p className="mt-3 border-t border-[#ece8e1] pt-2.5 text-[10px] leading-relaxed text-[#7b7f85]">
                                      Akun operasional ({ROLE_LABELS[user.role] ?? user.role}). Gunakan menu Edit Akun di
                                      samping untuk mengelola akun.
                                    </p>
                                  )}
                                </div>

                                <div className="rounded-xl border border-[#e4e0d8] bg-white p-3.5">
                                  <h4 className="text-xs font-semibold text-slateink">Edit Akun</h4>
                                  <p className="mt-0.5 text-[10px] text-[#7b7f85]">
                                    Reset PIN darurat, ubah status aktif, atau hapus akun.
                                  </p>

                                  <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openReset(user.id)}
                                      disabled={!user.canReset || busy}
                                      title={!user.canReset ? user.protectedNote ?? "Tidak dapat direset" : undefined}
                                      className="btn-secondary btn-sm"
                                    >
                                      <KeyRound className="h-3.5 w-3.5" strokeWidth={1.8} />
                                      Reset PIN
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleActive(user)}
                                      disabled={!user.canToggleActive || busy}
                                      title={!user.canToggleActive ? user.protectedNote ?? "Tidak dapat diubah" : undefined}
                                      className={cn("btn-sm", user.isActive ? "btn-secondary" : "btn-primary")}
                                    >
                                      {busy ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Power className="h-3.5 w-3.5" strokeWidth={1.8} />
                                      )}
                                      {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openDelete(user.id)}
                                      disabled={!user.canDelete || busy}
                                      title={
                                        !user.canDelete
                                          ? user.protectedNote ?? "Tidak dapat dihapus"
                                          : "Hapus akun (hanya jika belum memiliki riwayat)"
                                      }
                                      className="btn-secondary btn-sm text-red-600 hover:bg-red-50 disabled:text-slate-400"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                      Hapus
                                    </button>
                                  </div>

                                  {(!user.canReset || !user.canDelete || !user.canToggleActive) && user.protectedNote ? (
                                    <p className="mt-2 text-[10px] leading-snug text-[#7b7f85]">{user.protectedNote}</p>
                                  ) : null}

                                  {isResetting ? (
                                    <form
                                      onSubmit={(event) => submitReset(event, user.id)}
                                      className="mt-3 space-y-2 rounded-xl border border-[#e4e0d8] bg-[#fbfaf8] p-3"
                                    >
                                      <label htmlFor={`reset-pin-${user.id}`} className="label">
                                        PIN sementara untuk {user.fullName} (6 digit)
                                      </label>
                                      <input
                                        id={`reset-pin-${user.id}`}
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        maxLength={6}
                                        value={resetPin}
                                        onChange={(event) =>
                                          setResetPin(event.target.value.replace(/\D/g, "").slice(0, 6))
                                        }
                                        placeholder="Contoh: 482913"
                                        disabled={busy}
                                        className="input max-w-xs tracking-[0.2em]"
                                      />
                                      <p className="text-[10px] leading-relaxed text-[#7b7f85]">
                                        Pengguna wajib mengganti PIN ini saat login berikutnya. PIN tidak ditampilkan di audit
                                        log.
                                      </p>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="submit"
                                          disabled={busy || resetPin.length !== 6}
                                          className="btn-primary btn-sm"
                                        >
                                          {busy ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.8} />
                                          )}
                                          Simpan PIN Sementara
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setResetTargetId(null);
                                            setResetPin("");
                                            setRowError(null);
                                          }}
                                          disabled={busy}
                                          className="btn-secondary btn-sm"
                                        >
                                          Batal
                                        </button>
                                      </div>
                                    </form>
                                  ) : null}

                                  {isDeleting ? (
                                    <div className="mt-3 space-y-2.5 rounded-xl border border-red-200 bg-red-50/70 p-3">
                                      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slateink">
                                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" strokeWidth={1.8} />
                                        <span>
                                          Hapus akun <span className="font-bold">{user.fullName}</span> ({user.username})
                                          secara permanen? Akun dengan riwayat Learning Journey atau persetujuan akan
                                          ditolak sistem — nonaktifkan akun sebagai alternatif.
                                        </span>
                                      </p>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setDeleteTargetId(null)}
                                          disabled={busy}
                                          className="btn-secondary btn-sm"
                                        >
                                          Batal
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => confirmDelete(user)}
                                          disabled={busy}
                                          className="btn-danger btn-sm"
                                        >
                                          {busy ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                          )}
                                          Ya, Hapus Permanen
                                        </button>
                                      </div>
                                    </div>
                                  ) : null}

                                  {rowErr ? (
                                    <div
                                      className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[11px] leading-relaxed text-red-700"
                                      role="alert"
                                    >
                                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                                      <p className="flex-1">{rowErr}</p>
                                      <button
                                        type="button"
                                        onClick={() => setRowError(null)}
                                        aria-label="Tutup pesan"
                                        className="shrink-0"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ) : null}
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
              </>
            )}
          </div>
        ) : null}
      </section>

      {showNote ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#e4e0d8] bg-white px-4 py-3.5 text-[11px] leading-relaxed text-[#7b7f85]">
          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-forest" strokeWidth={1.8} />
          <p>
            Klik salah satu akun untuk melihat detail dan menu Edit (Reset PIN, Nonaktifkan/Aktifkan, Hapus). Baris
            berwarna abu menandakan akun sudah nonaktif. Akun HRD Manager dan General Manager bersifat paten; akun Anda
            sendiri dikelola lewat halaman Pengaturan, dan akun dengan riwayat Learning Journey dilindungi dari
            penghapusan.
          </p>
        </div>
      ) : null}
    </div>
  );
}
