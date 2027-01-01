"use client";

import { AlertCircle, CheckCircle2, Loader2, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DEPARTMENT_LABELS, ROLE_OPTIONS } from "@/lib/constants";
import { DEPARTMENTS, isParticipantRole, isSupervisorRole } from "@/lib/types";

interface FormState {
  fullName: string;
  username: string;
  email: string;
  role: string;
  department: string;
  cohort: string;
  pin: string;
}

const EMPTY_FORM: FormState = {
  fullName: "",
  username: "",
  email: "",
  role: "trainee",
  department: "FO",
  cohort: "",
  pin: "",
};

export function HrUserForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isParticipant = isParticipantRole(form.role);
  const isSupervisor = isSupervisorRole(form.role);
  const needsDepartment = isParticipant || isSupervisor;
  const isHrdStaff = form.role === "hrd_staff";

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const pin = form.pin.trim();
    if (form.fullName.trim().length < 2) {
      setError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(form.username.trim().toLowerCase())) {
      setError("Username harus 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.");
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setError("PIN awal harus 6 digit angka.");
      return;
    }
    if (needsDepartment && !form.department) {
      setError(
        isSupervisor
          ? "Departemen wajib dipilih untuk Supervisor Departemen."
          : "Departemen wajib dipilih untuk Trainee atau Probation.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/hr/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          username: form.username.trim().toLowerCase(),
          email: form.email.trim(),
          role: form.role,
          department: needsDepartment ? form.department : undefined,
          cohort: isParticipant ? form.cohort.trim() : "",
          pin,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error ?? "Gagal membuat akun.");
        return;
      }
      setSuccess(data.message ?? "Akun berhasil dibuat.");
      setForm({ ...EMPTY_FORM, role: form.role, department: form.department });
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card mb-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-navy">Tambah Akun Operasional</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Buat akun Trainee, Probation, Supervisor Departemen, atau HRD Staff untuk properti Anda. Pengguna wajib
            mengganti PIN saat login pertama.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen((value) => !value);
            setError(null);
          }}
          className={open ? "btn-secondary" : "btn-primary"}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" strokeWidth={1.8} /> : <UserPlus className="h-4 w-4" strokeWidth={1.8} />}
          {open ? "Tutup Formulir" : "Tambah Akun"}
        </button>
      </div>

      {success ? (
        <div className="mx-5 mb-4 flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          <p className="flex-1 font-medium">{success}</p>
          <button type="button" onClick={() => setSuccess(null)} aria-label="Tutup pesan" className="shrink-0">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {open ? (
        <form onSubmit={handleSubmit} className="space-y-4 border-t border-line bg-surface/40 px-5 py-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-full-name" className="label">
                Nama Lengkap
              </label>
              <input
                id="new-full-name"
                value={form.fullName}
                onChange={(event) => update("fullName", event.target.value)}
                maxLength={100}
                disabled={submitting}
                placeholder="Contoh: Nadia Permata"
                className="input"
                required
              />
            </div>
            <div>
              <label htmlFor="new-username" className="label">
                Username
              </label>
              <input
                id="new-username"
                value={form.username}
                onChange={(event) => update("username", event.target.value.toLowerCase())}
                maxLength={30}
                autoCapitalize="none"
                spellCheck={false}
                disabled={submitting}
                placeholder="Contoh: trainee.e.dps"
                className="input font-mono text-xs"
                required
              />
              <p className="mt-1 text-[11px] text-muted">3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="new-role" className="label">
                Role
              </label>
              <select
                id="new-role"
                value={form.role}
                onChange={(event) => update("role", event.target.value)}
                disabled={submitting}
                className="input"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-department" className="label">
                Departemen{" "}
                {needsDepartment
                  ? isSupervisor
                    ? "(wajib untuk supervisor)"
                    : "(wajib)"
                  : isHrdStaff
                    ? "(otomatis HRD)"
                    : "(tidak wajib)"}
              </label>
              <select
                id="new-department"
                value={needsDepartment ? form.department : isHrdStaff ? "HRD" : ""}
                onChange={(event) => update("department", event.target.value)}
                disabled={submitting || !needsDepartment}
                className="input"
              >
                {!needsDepartment ? (
                  <option value={isHrdStaff ? "HRD" : ""}>
                    {isHrdStaff ? "HRD · Human Resources" : "—"}
                  </option>
                ) : null}
                {needsDepartment
                  ? DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept} · {DEPARTMENT_LABELS[dept] ?? dept}
                      </option>
                    ))
                  : null}
              </select>
            </div>
            <div>
              <label htmlFor="new-cohort" className="label">
                Cohort <span className="font-normal normal-case tracking-normal">(opsional)</span>
              </label>
              <input
                id="new-cohort"
                value={isParticipant ? form.cohort : ""}
                onChange={(event) => update("cohort", event.target.value)}
                maxLength={40}
                disabled={submitting || !isParticipant}
                placeholder={isParticipant ? "Contoh: 2026-Q4" : "—"}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="new-email" className="label">
                Email <span className="font-normal normal-case tracking-normal">(opsional)</span>
              </label>
              <input
                id="new-email"
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                maxLength={120}
                disabled={submitting}
                placeholder="nama@ihg.example"
                className="input"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-pin" className="label">
                PIN Awal (6 digit)
              </label>
              <input
                id="new-pin"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={form.pin}
                onChange={(event) => update("pin", event.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                disabled={submitting}
                placeholder="Contoh: 482913"
                className="input max-w-xs tracking-[0.2em]"
                required
              />
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Sampaikan PIN awal secara langsung kepada pengguna. PIN tidak disimpan dalam bentuk teks biasa dan wajib
                diganti saat login pertama.
              </p>
            </div>
          </div>

          {error ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-700" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              disabled={submitting}
              className="btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Membuat Akun…
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" strokeWidth={1.8} />
                  Buat Akun
                </>
              )}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
