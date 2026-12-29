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
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { HrUserForm } from "@/components/hr-user-form";
import { InitialsAvatar, StatusPill } from "@/components/ui";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/format";

export interface ManagedAccount {
  id: number;
  fullName: string;
  username: string | null;
  email: string | null;
  role: string;
  department: string | null;
  cohort: string | null;
  photoUrl: string | null;
  isAnchorHrd: boolean;
  isActive: boolean;
  mustChangePin: boolean;
  lastActivityAt: string | null;
  canReset: boolean;
  canToggleActive: boolean;
  canDelete: boolean;
  protectedNote: string | null;
}

type SortFilter = "last_active" | "name" | "active" | "inactive";

const SORT_OPTIONS: { value: SortFilter; label: string }[] = [
  { value: "last_active", label: "Terakhir Beraktivitas" },
  { value: "name", label: "Nama" },
  { value: "active", label: "Akun Aktif" },
  { value: "inactive", label: "Inaktif" },
];

const ROLE_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  hrd: "success",
  gm: "warning",
  trainee: "neutral",
};

interface Feedback {
  tone: "success" | "error";
  text: string;
}

export function HrdAccountManager({
  users,
}: {
  users: ManagedAccount[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortFilter>("last_active");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [resetPin, setResetPin] = useState("");
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; text: string } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const visibleUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = users.filter((u) => {
      if (!q) return true;
      const hay = [u.fullName, u.username ?? "", u.email ?? "", u.role, u.department ?? ""]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === "active") list = list.filter((u) => u.isActive);
    if (sortBy === "inactive") list = list.filter((u) => !u.isActive);

    list = [...list].sort((a, b) => {
      if (sortBy === "name") return a.fullName.localeCompare(b.fullName, "id");
      // default / active / inactive: last activity desc, fallback updated/created handled by server field
      const ta = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0;
      const tb = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return a.fullName.localeCompare(b.fullName, "id");
    });

    return list;
  }, [users, query, sortBy]);

  function toggleExpand(userId: number) {
    setExpandedId((current) => (current === userId ? null : userId));
    setDeleteTargetId(null);
    setResetPin("");
    setRowError(null);
  }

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

  async function submitReset(event: FormEvent<HTMLFormElement>, userId: number) {
    event.preventDefault();
    if (!/^\d{6}$/.test(resetPin)) {
      setRowError({ id: userId, text: "PIN sementara harus 6 digit angka." });
      return;
    }
    const result = await runAction(userId, { action: "reset_pin", pin: resetPin });
    if (result.ok) {
      setResetPin("");
      setExpandedId(null);
    }
  }

  async function toggleActive(user: ManagedAccount) {
    const result = await runAction(user.id, { action: "set_active", isActive: !user.isActive });
    if (result.ok) setDeleteTargetId(null);
  }

  async function confirmDelete(user: ManagedAccount) {
    const result = await runAction(user.id, { action: "delete" });
    if (result.ok) {
      setDeleteTargetId(null);
      setExpandedId(null);
    }
  }

  const activeCount = users.filter((u) => u.isActive).length;
  const inactiveCount = users.length - activeCount;

  return (
    <section id="kelola-akun" className="scroll-mt-24 rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]">
      <div className="border-b border-[#e4e0d8] px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7b7f85]">Akses & Akun</p>
            <h2 className="mt-1 text-[18px] font-semibold text-slateink">Kelola Akun</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#7b7f85]">
              Kelola akun trainee dan staf operasional. Klik akun untuk reset PIN, nonaktifkan, atau hapus.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-forest-soft px-2.5 py-1 text-forest">{activeCount} aktif</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-500">{inactiveCount} nonaktif</span>
          </div>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        <HrUserForm />

        {feedback ? (
          <div
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
              feedback.tone === "success"
                ? "border-[#1e6b44]/20 bg-forest-soft text-forest"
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

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <label htmlFor="account-search" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#7b7f85]">
              Cari akun
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa0a6]" />
              <input
                id="account-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nama atau username..."
                className="w-full rounded-xl border border-[#ddd8cf] bg-[#fbfaf7] py-2.5 pl-9 pr-3 text-sm text-slateink placeholder:text-[#a3a6aa] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
            </div>
          </div>
          <div className="w-full sm:w-56">
            <label htmlFor="account-sort" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#7b7f85]">
              Urutkan / Tampilkan
            </label>
            <div className="relative">
              <select
                id="account-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortFilter)}
                className="w-full appearance-none rounded-xl border border-[#ddd8cf] bg-[#fbfaf7] px-3 py-2.5 pr-9 text-sm font-medium text-slateink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7f85]" />
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#e4e0d8]">
          {visibleUsers.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#7b7f85]">
              Tidak ada akun yang cocok dengan filter ini.
            </div>
          ) : (
            <ul className="divide-y divide-[#ece8e1]">
              {visibleUsers.map((user) => {
                const expanded = expandedId === user.id;
                const busy = busyId === user.id;
                const rowErr = rowError?.id === user.id ? rowError.text : null;
                const isDeleting = deleteTargetId === user.id;
                return (
                  <li key={user.id} className={cn(!user.isActive && "bg-[#f6f5f2]")}>
                    <button
                      type="button"
                      onClick={() => toggleExpand(user.id)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#f7f6f2]/80 sm:items-center",
                        expanded && "bg-[#f7f6f2]/70",
                      )}
                      aria-expanded={expanded}
                      aria-controls={`account-panel-${user.id}`}
                    >
                      <InitialsAvatar
                        name={user.fullName}
                        photoUrl={user.photoUrl}
                        size="md"
                        className={cn(!user.isActive && "opacity-50 grayscale")}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className={cn("truncate text-sm font-semibold", user.isActive ? "text-slateink" : "text-[#8a8d95]")}>
                            {user.fullName}
                          </p>
                          <StatusPill tone={ROLE_TONE[user.role] ?? "neutral"} dot={false} className="px-2 py-0.5 text-[10px]">
                            {ROLE_LABELS[user.role] ?? user.role}
                          </StatusPill>
                          {!user.isActive ? (
                            <StatusPill tone="neutral" className="px-2 py-0.5 text-[10px]">Nonaktif</StatusPill>
                          ) : null}
                          {user.mustChangePin ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                              <Lock className="h-3 w-3" strokeWidth={2} />
                              Wajib ganti PIN
                            </span>
                          ) : null}
                        </div>
                        <p className={cn("mt-0.5 truncate text-[11px]", user.isActive ? "text-[#6b7078]" : "text-[#9a9da3]")}>
                          <span className="font-mono">{user.username ?? "—"}</span>
                          {user.email ? <span className="font-sans"> · {user.email}</span> : null}
                          {user.department ? (
                            <span> · {DEPARTMENT_LABELS[user.department] ?? user.department}</span>
                          ) : null}
                        </p>
                        <p className="mt-1 text-[10px] text-[#9a9da3]">
                          Terakhir beraktivitas:{" "}
                          <span className={cn(user.lastActivityAt ? "text-[#6b7078]" : "text-[#a8aaaf]")}>
                            {user.lastActivityAt ? formatDateTime(user.lastActivityAt) : "Belum ada aktivitas"}
                          </span>
                        </p>
                      </div>
                      <ChevronDown
                        className={cn(
                          "mt-1 h-4 w-4 shrink-0 text-[#9a9da3] transition-transform sm:mt-0",
                          expanded && "rotate-180",
                        )}
                        strokeWidth={1.8}
                      />
                    </button>

                    {expanded ? (
                      <div id={`account-panel-${user.id}`} className="border-t border-[#ece8e1] bg-[#fbfaf7] px-4 py-4 sm:px-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => { setDeleteTargetId(null); setRowError(null); }}
                            className="hidden"
                            aria-hidden="true"
                            tabIndex={-1}
                          >
                            noop
                          </button>
                          <span className="mr-auto text-[11px] font-semibold text-[#6b7078]">
                            Aksi akun: <span className="text-slateink">{user.fullName}</span>
                          </span>
                          <button
                            type="button"
                            disabled={!user.canToggleActive || busy}
                            onClick={() => toggleActive(user)}
                            title={!user.canToggleActive ? user.protectedNote ?? "Tidak dapat diubah" : undefined}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                              user.isActive
                                ? "border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                : "border border-forest/20 bg-forest-soft text-forest hover:bg-[#d3eadc]",
                            )}
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" strokeWidth={1.8} />}
                            {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            disabled={!user.canDelete || busy}
                            onClick={() => {
                              setDeleteTargetId((cur) => (cur === user.id ? null : user.id));
                              setRowError(null);
                            }}
                            title={!user.canDelete ? user.protectedNote ?? "Tidak dapat dihapus" : "Hapus akun"}
                            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                            Hapus
                          </button>
                        </div>

                        {user.protectedNote ? (
                          <p className="mt-2 text-[11px] leading-relaxed text-[#7b7f85]">{user.protectedNote}</p>
                        ) : null}

                        <div className="mt-4 rounded-xl border border-[#e4e0d8] bg-white p-4">
                          <p className="text-xs font-semibold text-slateink">Reset PIN</p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#7b7f85]">
                            Buat PIN sementara 6 digit. Pengguna wajib mengganti PIN saat login berikutnya.
                          </p>
                          <form onSubmit={(e) => submitReset(e, user.id)} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                            <div className="min-w-0 flex-1">
                              <label htmlFor={`reset-pin-${user.id}`} className="sr-only">
                                PIN sementara untuk {user.fullName}
                              </label>
                              <input
                                id={`reset-pin-${user.id}`}
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                maxLength={6}
                                value={expandedId === user.id ? resetPin : ""}
                                onChange={(e) => setResetPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                placeholder="PIN sementara 6 digit"
                                disabled={busy || !user.canReset}
                                className="w-full rounded-xl border border-[#ddd8cf] bg-[#fbfaf7] px-3 py-2.5 font-mono text-sm tracking-[0.2em] text-slateink placeholder:font-sans placeholder:tracking-normal placeholder:text-[#a3a6aa] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 disabled:opacity-60"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={busy || !user.canReset || resetPin.length !== 6}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#185a3a] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" strokeWidth={1.8} />}
                              Simpan PIN Sementara
                            </button>
                          </form>
                          {!user.canReset ? (
                            <p className="mt-2 text-[11px] text-[#7b7f85]">
                              {user.protectedNote ?? "Akun ini tidak dapat direset dari sini."}
                            </p>
                          ) : null}
                        </div>

                        {isDeleting ? (
                          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4">
                            <p className="flex items-start gap-2 text-xs leading-relaxed text-red-800">
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                              <span>
                                Hapus akun <span className="font-bold">{user.fullName}</span> ({user.username}) secara permanen?
                                Akun dengan riwayat Learning Journey akan ditolak sistem.
                              </span>
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(null)}
                                disabled={busy}
                                className="inline-flex items-center rounded-full border border-[#ddd8cf] bg-white px-3 py-1.5 text-xs font-semibold text-slateink hover:bg-[#f7f6f2] disabled:opacity-50"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmDelete(user)}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />}
                                Ya, Hapus Permanen
                              </button>
                            </div>
                          </div>
                        ) : null}

                        {rowErr ? (
                          <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700" role="alert">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                            <p className="flex-1">{rowErr}</p>
                            <button type="button" onClick={() => setRowError(null)} aria-label="Tutup pesan" className="shrink-0">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[#7b7f85]">
          Menampilkan {visibleUsers.length} dari {users.length} akun. Urutan default: terakhir beraktivitas.
        </p>
      </div>
    </section>
  );
}
