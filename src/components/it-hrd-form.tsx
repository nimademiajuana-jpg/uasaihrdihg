"use client";

import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface FormState {
  fullName: string;
  username: string;
  email: string;
  pin: string;
}

const EMPTY_FORM: FormState = { fullName: "", username: "", email: "", pin: "" };

export function ItHrdForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const fullName = form.fullName.trim();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim();
    const pin = form.pin.trim();

    if (fullName.length < 2 || fullName.length > 100) {
      setError("Nama lengkap harus 2-100 karakter.");
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      setError("Username harus 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Format email hotel tidak valid.");
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setError("PIN awal harus 6 digit angka.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/it/hrd-managers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, username, email, pin }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string; isAnchorHrd?: boolean }
        | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error ?? "Gagal membuat HRD Manager.");
        return;
      }
      setSuccess(data.message ?? "HRD Manager berhasil dibuat.");
      setForm(EMPTY_FORM);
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
          <h2 className="text-base font-bold text-navy">Tambah HRD Manager</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            HRD Manager pertama pada properti otomatis ditandai sebagai HRD paten. HRD paten tidak dapat dihapus oleh
            role mana pun — hanya dapat direset atau dinonaktifkan lewat portal ini.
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
          {open ? "Tutup Formulir" : "Tambah HRD Manager"}
        </button>
      </div>

      {success ? (
        <div className="mx-5 mb-4 flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-3 text-xs leading-relaxed text-teal-800" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          <p className="flex-1 font-medium">{success}</p>
          <button type="button" onClick={() => setSuccess(null)} aria-label="Tutup pesan" className="shrink-0">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {open ? (
        <form onSubmit={handleSubmit} className="space-y-4 border-t border-line bg-surface/40 px-5 py-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="it-hrd-full-name" className="label">
                Nama Lengkap
              </label>
              <input
                id="it-hrd-full-name"
                value={form.fullName}
                onChange={(event) => update("fullName", event.target.value)}
                maxLength={100}
                disabled={submitting}
                placeholder="Contoh: Rina Kartika"
                className="input"
                required
              />
            </div>
            <div>
              <label htmlFor="it-hrd-username" className="label">
                Username
              </label>
              <input
                id="it-hrd-username"
                value={form.username}
                onChange={(event) => update("username", event.target.value.toLowerCase())}
                maxLength={30}
                autoCapitalize="none"
                spellCheck={false}
                disabled={submitting}
                placeholder="Contoh: hrd.jkt3"
                className="input font-mono text-xs"
                required
              />
            </div>
            <div>
              <label htmlFor="it-hrd-email" className="label">
                Email Hotel
              </label>
              <input
                id="it-hrd-email"
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value.toLowerCase())}
                maxLength={120}
                disabled={submitting}
                placeholder="hrd.jkt3@ihg.example"
                className="input text-xs"
                required
              />
            </div>
            <div>
              <label htmlFor="it-hrd-pin" className="label">
                PIN Awal (6 digit)
              </label>
              <input
                id="it-hrd-pin"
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
            </div>
          </div>

          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" strokeWidth={1.8} />
            Pengguna wajib mengganti PIN saat login pertama. PIN tidak pernah ditampilkan pada audit log.
          </p>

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
                  Buat HRD Manager
                </>
              )}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
