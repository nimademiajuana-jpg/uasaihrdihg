"use client";

import { CheckCircle2, KeyRound, Loader2, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function ChangePinForm({ mustChangePin }: { mustChangePin: boolean }) {
  const router = useRouter();
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function sanitize(value: string): string {
    return value.replace(/\D/g, "").slice(0, 6);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!/^\d{6}$/.test(oldPin) || !/^\d{6}$/.test(newPin)) {
      setError("PIN lama dan PIN baru harus 6 digit angka.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("Konfirmasi PIN baru tidak sama.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/settings/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPin, newPin, confirmPin }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; redirect?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Gagal mengganti PIN.");
        return;
      }
      if (mustChangePin) {
        router.replace(data.redirect ?? "/dashboard");
        router.refresh();
        return;
      }
      setSuccess("PIN berhasil diperbarui. Gunakan PIN baru pada login berikutnya.");
      setOldPin("");
      setNewPin("");
      setConfirmPin("");
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex items-start gap-3 rounded-xl border border-line bg-surface/70 px-4 py-3 text-xs leading-relaxed text-muted">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.7} />
        <p>
          PIN harus 6 digit angka dan tidak boleh sama dengan PIN lama. Hindari PIN berurutan atau berulang seperti 123456 atau
          000000.
        </p>
      </div>

      <div>
        <label htmlFor="oldPin" className="label">
          {mustChangePin ? "PIN sementara dari HRD/IT" : "PIN lama"}
        </label>
        <input
          id="oldPin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={6}
          value={oldPin}
          onChange={(event) => setOldPin(sanitize(event.target.value))}
          className="input max-w-xs tracking-[0.35em]"
          placeholder="••••••"
          disabled={loading}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="newPin" className="label">
            PIN baru
          </label>
          <input
            id="newPin"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={newPin}
            onChange={(event) => setNewPin(sanitize(event.target.value))}
            className="input tracking-[0.35em]"
            placeholder="••••••"
            disabled={loading}
          />
        </div>
        <div>
          <label htmlFor="confirmPin" className="label">
            Konfirmasi PIN baru
          </label>
          <input
            id="confirmPin"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={confirmPin}
            onChange={(event) => setConfirmPin(sanitize(event.target.value))}
            className="input tracking-[0.35em]"
            placeholder="••••••"
            disabled={loading}
          />
        </div>
      </div>

      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-sm text-green-700" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
          <span>{success}</span>
        </div>
      ) : null}

      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" strokeWidth={1.8} />}
        {loading ? "Menyimpan…" : mustChangePin ? "Simpan PIN & Lanjutkan" : "Perbarui PIN"}
      </button>
    </form>
  );
}
