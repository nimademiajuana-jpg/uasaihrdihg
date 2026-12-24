import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white font-poppins text-[#242729]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-5 pt-7 sm:px-10 lg:px-14 lg:pt-9">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#d38764]">
              Learning Journey
            </p>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-[#242729] sm:text-[32px]">
              Login Operasional
            </h1>
          </div>
          <Link
            href="/"
            aria-label="IHG Hotels & Resorts — kembali ke beranda"
            className="shrink-0 pt-1 opacity-90 transition-opacity hover:opacity-70"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ihg-logo.svg" alt="IHG Hotels & Resorts" className="h-7 w-auto sm:h-8" />
          </Link>
        </header>

        <main className="flex flex-1 items-start justify-center pb-6 pt-8 sm:pt-10">
          <section className="relative w-full max-w-[1240px] overflow-hidden rounded-[28px] bg-[#eeebe6] px-5 py-12 sm:px-10 sm:py-16 lg:py-[72px]">
            <div className="mx-auto w-full max-w-[440px]">{children}</div>
          </section>
        </main>

        <p className="pb-6 text-center text-[11px] leading-relaxed text-[#9a9c9e]">
          UAS AI in Business — Opsi A · Gunakan data dummy. Jangan memasukkan data tamu atau kredensial produksi.
        </p>
      </div>
    </div>
  );
}
