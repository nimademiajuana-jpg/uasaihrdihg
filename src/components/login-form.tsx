"use client";

import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, type FormEvent } from "react";

export interface DemoAccount {
  label: string;
  username: string;
  secret: string;
  hint: string;
}

export function LoginForm({
  mode,
  demoAccounts,
}: {
  mode: "ops" | "it";
  demoAccounts: DemoAccount[];
}) {
  const router = useRouter();
  const isIt = mode === "it";
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!identifier.trim() || !secret.trim()) {
      setError(isIt ? "Email hotel dan kata sandi wajib diisi." : "Username dan PIN wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(isIt ? "/api/it/auth/login" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isIt
            ? { email: identifier, password: secret }
            : { username: identifier, pin: secret },
        ),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; redirect?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Login gagal. Silakan coba lagi.");
        return;
      }
      router.replace(data.redirect ?? (isIt ? "/it/hotels" : "/dashboard"));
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

  return (
    <div>
      <div className="mb-8">
        <p className="section-label mb-2">{isIt ? "Portal IT" : "Portal Operasional"}</p>
        <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
          {isIt ? "Masuk dengan email hotel" : "Masuk ke akun Anda"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {isIt
            ? "Gunakan akun IT terdaftar untuk mengelola properti, HRD Manager paten, dan kredensial akun operasional."
            : "Gunakan username dan 6-digit PIN yang diberikan HRD properti Anda."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="identifier" className="label">
            {isIt ? "Email Hotel / IT" : "Username"}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
              <UserRound className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
            <input
              id="identifier"
              name="identifier"
              type={isIt ? "email" : "text"}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={isIt ? "it.portal@ihg.com" : "contoh: trainee.a.jkt"}
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              className="input pl-11"
              disabled={loading}
            />
          </div>
        </div>

        <div>
          <label htmlFor="secret" className="label">
            {isIt ? "Kata Sandi" : "PIN (6 digit)"}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
              <KeyRound className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
            <input
              id="secret"
              name="secret"
              type={showSecret ? "text" : "password"}
              inputMode={isIt ? "text" : "numeric"}
              autoComplete="current-password"
              placeholder={isIt ? "Kata sandi akun IT" : "••••••"}
              maxLength={isIt ? 128 : 6}
              value={secret}
              onChange={(event) =>
                setSecret(isIt ? event.target.value : event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="input pl-11 pr-11 tracking-[0.18em] placeholder:tracking-normal"
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => setShowSecret((current) => !current)}
              className="absolute inset-y-0 right-3 flex items-center px-1 text-slate-400 transition-colors hover:text-ink"
              aria-label={showSecret ? "Sembunyikan kredensial" : "Tampilkan kredensial"}
            >
              {showSecret ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.7} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={1.7} />}
            </button>
          </div>
          {!isIt ? (
            <p className="mt-1.5 text-[11px] text-muted">PIN dikelola HRD properti. Lupa PIN? Minta reset darurat ke HRD.</p>
          ) : null}
        </div>

        {error ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        ) : null}

        <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Memverifikasi…
            </>
          ) : (
            <>
              Masuk ke Portal
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-line bg-white/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.7} />
        <span>
          {isIt
            ? "Akses portal IT tidak dapat membuka dashboard Learning Journey. Setelah 5 percobaan gagal, akun terkunci sementara selama 15 menit."
            : "Setelah 5 percobaan gagal, akun terkunci sementara selama 15 menit. PIN default wajib diganti saat login pertama."}
        </span>
      </div>

      {demoAccounts.length > 0 ? (
        <details className="group mt-6 rounded-2xl border border-line bg-white p-4 open:shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-navy">
            <span>Akun demo untuk pengujian</span>
            <span className="rounded-full bg-ihg-soft px-2.5 py-0.5 text-[11px] font-semibold text-ihg">
              {demoAccounts.length} akun
            </span>
          </summary>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Klik akun untuk mengisi formulir otomatis, lalu tekan Masuk. {isIt ? "Kata sandi demo:" : "PIN demo:"}{" "}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
              {demoAccounts[0]?.secret}
            </code>
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {demoAccounts.map((account) => (
              <button
                key={account.username}
                type="button"
                onClick={() => fillDemo(account)}
                className="rounded-xl border border-line bg-surface/60 px-3 py-2.5 text-left transition-colors hover:border-ihg/40 hover:bg-ihg-soft/60"
              >
                <span className="block text-xs font-semibold text-ink">{account.label}</span>
                <span className="mt-0.5 block truncate font-mono text-[11px] text-muted">{account.username}</span>
                <span className="mt-1 block text-[10px] leading-snug text-slate-500">{account.hint}</span>
              </button>
            ))}
          </div>
        </details>
      ) : null}

      <div className="mt-8 flex items-center justify-between text-xs text-muted">
        <Link href="/" className="font-semibold text-navy hover:text-ihg">
          Kembali ke beranda
        </Link>
        {!isIt ? (
          <Link href="/it/login" className="font-semibold text-ihg hover:underline">
            Masuk sebagai IT
          </Link>
        ) : (
          <Link href="/login" className="font-semibold text-ihg hover:underline">
            Masuk sebagai staf operasional
          </Link>
        )}
      </div>
    </div>
  );
}
