"use client";

import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Power,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useState, type FormEvent } from "react";
import { InitialsAvatar, StatusPill } from "@/components/ui";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/format";

export interface ManagedUser {
  id: number;
  fullName: string;
  username: string | null;
  email: string | null;
  role: string;
  department: string | null;
  cohort: string | null;
  isAnchorHrd: boolean;
  isActive: boolean;
  mustChangePin: boolean;
  canReset: boolean;
  canToggleActive: boolean;
  canDelete: boolean;
  protectedNote: string | null;
}

const ROLE_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  it: "info",
  hrd: "success",
  gm: "warning",
  duty_manager: "info",
  trainee: "neutral",
};

interface Feedback {
  tone: "success" | "error";
  text: string;
}

export function UsersTable({ users, viewer }: { users: ManagedUser[]; viewer: "hrd" | "it" }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [resetTargetId, setResetTargetId] = useState<number | null>(null);
  const [resetPin, setResetPin] = useState("");
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; text: string } | null>(null);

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

  function openReset(userId: number) {
    setResetTargetId(userId);
    setResetPin("");
    setRowError(null);
    setDeleteTargetId(null);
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
    await runAction(user.id, { action: "set_active", isActive: !user.isActive });
  }

  async function confirmDelete(user: ManagedUser) {
    const result = await runAction(user.id, { action: "delete" });
    if (result.ok) setDeleteTargetId(null);
    if (!result.ok) setDeleteTargetId(null);
  }

  if (users.length === 0) {
    return (
      <div className="card px-5 py-10 text-center text-sm text-muted">
        Belum ada akun operasional pada properti ini.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
            feedback.tone === "success"
              ? "border-ihg/20 bg-ihg-soft text-ihg"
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

      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-base min-w-[920px]">
            <thead>
              <tr>
                <th>Nama &amp; Kredensial</th>
                <th>Role</th>
                <th>Departemen</th>
                <th>Status Akun</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const busy = busyId === user.id;
                const isResetting = resetTargetId === user.id;
                const isDeleting = deleteTargetId === user.id;
                const rowErr = rowError?.id === user.id ? rowError.text : null;
                return (
                  <Fragment key={user.id}>
                  <tr className={cn(!user.isActive && "bg-surface/60", isResetting && "bg-ihg-soft/30")}>
                    <td>
                      <div className="flex items-start gap-3">
                        <InitialsAvatar name={user.fullName} size="sm" />
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-navy">
                            {user.fullName}
                            {user.isAnchorHrd ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200">
                                <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                                HRD Paten
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {user.username ?? "—"}
                            {user.email ? <span className="font-sans"> · {user.email}</span> : null}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusPill tone={ROLE_TONE[user.role] ?? "neutral"} dot={false}>
                        {ROLE_LABELS[user.role] ?? user.role}
                      </StatusPill>
                    </td>
                    <td>
                      <p className="whitespace-nowrap text-xs font-medium text-ink">
                        {user.department ? DEPARTMENT_LABELS[user.department] ?? user.department : "—"}
                      </p>
                      {user.cohort ? <p className="text-[11px] text-muted">Cohort {user.cohort}</p> : null}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {user.isActive ? (
                          <StatusPill tone="success">Aktif</StatusPill>
                        ) : (
                          <StatusPill tone="danger">Nonaktif</StatusPill>
                        )}
                        {user.mustChangePin ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                            <Lock className="h-3 w-3" strokeWidth={2} />
                            Wajib ganti PIN
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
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
                          onClick={() => {
                            setDeleteTargetId(user.id);
                            setResetTargetId(null);
                            setRowError(null);
                            setFeedback(null);
                          }}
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
                      {(!user.canReset || !user.canDelete) && user.protectedNote ? (
                        <p className="mt-1.5 text-right text-[10px] leading-snug text-muted">{user.protectedNote}</p>
                      ) : null}
                    </td>
                  </tr>
                  {isResetting || isDeleting || rowErr ? (
                    <tr>
                      <td colSpan={5} className="!border-b !border-line !bg-surface/70 !px-4 !py-3">
                        {isResetting ? (
                          <form
                            onSubmit={(event) => submitReset(event, user.id)}
                            className="flex flex-col gap-2 sm:flex-row sm:items-end"
                          >
                            <div className="min-w-0 flex-1">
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
                                onChange={(event) => setResetPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                                placeholder="Contoh: 482913"
                                disabled={busy}
                                className="input max-w-xs tracking-[0.2em]"
                              />
                              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                Pengguna wajib mengganti PIN ini saat login berikutnya. PIN tidak ditampilkan di audit log.
                              </p>
                            </div>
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
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="flex items-start gap-2 text-xs leading-relaxed text-ink">
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" strokeWidth={1.8} />
                              <span>
                                Hapus akun <span className="font-bold">{user.fullName}</span> ({user.username}) secara
                                permanen? Akun dengan riwayat Learning Journey atau persetujuan akan ditolak sistem —
                                nonaktifkan akun sebagai alternatif.
                              </span>
                            </p>
                            <div className="flex shrink-0 items-center gap-2">
                              <button type="button" onClick={() => setDeleteTargetId(null)} disabled={busy} className="btn-secondary btn-sm">
                                Batal
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmDelete(user)}
                                disabled={busy}
                                className="btn-danger btn-sm"
                              >
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />}
                                Ya, Hapus Permanen
                              </button>
                            </div>
                          </div>
                        ) : null}

                        {rowErr ? (
                          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700" role="alert">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                            <p className="flex-1">{rowErr}</p>
                            <button type="button" onClick={() => setRowError(null)} aria-label="Tutup pesan" className="shrink-0">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-[11px] leading-relaxed text-muted">
        <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.8} />
        <p>
          {viewer === "it"
            ? "Portal IT dapat mereset PIN, mengaktifkan/menonaktifkan, atau menghapus akun yang belum memiliki riwayat pada properti terpilih — termasuk HRD Manager paten (kecuali penghapusan)."
            : "HRD dapat mengelola akun operasional di properti sendiri. Akun HRD Manager paten, akun Anda sendiri, dan akun dengan riwayat Learning Journey dilindungi dari perubahan tertentu."}
        </p>
      </div>
    </div>
  );
}
