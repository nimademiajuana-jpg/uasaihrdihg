"use client";

import { ChevronDown, Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export interface DemoAccount {
  label: string;
  username: string;
  secret: string;
  hint: string;
}

export function LoginForm({ demoAccounts }: { demoAccounts: DemoAccount[] }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!identifier.trim() || !secret.trim()) {
      setError("Username dan PIN wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: identifier, pin: secret }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; redirect?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Login gagal. Silakan coba lagi.");
        return;
      }
      router.replace(data.redirect ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: DemoAccount) {
    setIdentifier(account.username);
    setSecret(account.secret);
    setError(null);
  }

  const inputClass =
    "h-[52px] w-full rounded-full border-2 border-transparent bg-[#62686c] px-6 text-center text-[15px] font-medium tracking-wide text-[#f4f3f0] placeholder:text-[#c2c5c7] transition-colors focus:border-[#1e6b44] focus:bg-[#5a6064] focus:outline-none disabled:cursor-not-allowed disabled:opacity-70";

  return (
    <div>
      <div className="text-center">
        <h2 className="text-[34px] font-bold leading-tight tracking-tight text-[#1e6b44] sm:text-[44px]">
          Learning Journey
        </h2>
        <p className="mt-1.5 text-sm text-[#8a8f90] sm:text-[15px]">Onboarding hingga sertifikat</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-9 space-y-6 sm:mt-11" noValidate>
        <div>
          <label
            htmlFor="identifier"
            className="mb-2 block text-center text-[11px] font-medium uppercase tracking-[0.22em] text-[#a5a4a2]"
          >
            Username
          </label>
          <input
            id="identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="trainee.b.jkt"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            className={inputClass}
            disabled={loading}
          />
        </div>

        <div>
          <label
            htmlFor="secret"
            className="mb-2 block text-center text-[11px] font-medium uppercase tracking-[0.22em] text-[#a5a4a2]"
          >
            PIN
          </label>
          <div className="relative">
            <input
              id="secret"
              name="secret"
              type={showSecret ? "text" : "password"}
              inputMode="numeric"
              autoComplete="current-password"
              placeholder="••••••"
              maxLength={6}
              value={secret}
              onChange={(event) => setSecret(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className={`${inputClass} px-12 tracking-[0.3em] placeholder:tracking-[0.2em]`}
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => setShowSecret((current) => !current)}
              className="absolute inset-y-0 right-4 flex items-center px-1 text-[#c2c5c7] transition-colors hover:text-white"
              aria-label={showSecret ? "Sembunyikan PIN" : "Tampilkan PIN"}
            >
              {showSecret ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.7} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={1.7} />}
            </button>
          </div>
        </div>

        {error ? (
          <div
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-700"
            role="alert"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex justify-center pt-1">
          <button
            type="submit"
            className="inline-flex h-[46px] min-w-[132px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#b8400a] px-8 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(184,64,10,0.8)] transition-colors hover:bg-[#9a3507] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8400a]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#eeebe6] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Memverifikasi…
              </>
            ) : (
              "Masuk"
            )}
          </button>
        </div>
      </form>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-[#8a8f90]">
        Gunakan username dan 6-digit PIN dari HRD properti Anda. Setelah 5 percobaan gagal, akun terkunci sementara
        selama 15 menit.
      </p>

      {demoAccounts.length > 0 ? (
        <details className="group mt-6 rounded-2xl border border-[#e0dcd3] bg-white/60 px-4 py-3 open:bg-white/80">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-[#414854]">
            <span>Akun demo untuk pengujian</span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#8a8f90]">
              {demoAccounts.length} akun
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" strokeWidth={2} />
            </span>
          </summary>
          <p className="mt-2 text-[11px] leading-relaxed text-[#8a8f90]">
            Klik akun untuk mengisi formulir otomatis, lalu tekan Masuk. PIN demo:{" "}
            <code className="rounded bg-[#eeebe6] px-1.5 py-0.5 font-mono text-[10px] text-[#414854]">
              {demoAccounts[0]?.secret}
            </code>
          </p>
          <div className="thin-scroll mt-3 grid max-h-[280px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {demoAccounts.map((account) => (
              <button
                key={account.username}
                type="button"
                onClick={() => fillDemo(account)}
                className="rounded-xl border border-[#e6e2da] bg-[#f8f6f2] px-3 py-2.5 text-left transition-colors hover:border-[#1e6b44]/40 hover:bg-[#eef5f0]"
              >
                <span className="block text-[11px] font-semibold leading-snug text-[#414854]">{account.label}</span>
                <span className="mt-0.5 block truncate font-mono text-[10px] text-[#8a8f90]">{account.username}</span>
                <span className="mt-1 block text-[10px] leading-snug text-[#9a9c9e]">{account.hint}</span>
              </button>
            ))}
          </div>
        </details>
      ) : null}

      <div className="mt-7 text-center text-xs">
        <Link href="/" className="font-medium text-[#6b7078] transition-colors hover:text-[#1e6b44]">
          ← Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
