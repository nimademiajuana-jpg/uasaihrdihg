import type { ReactNode } from "react";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream font-poppins text-[#242729]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pt-5 sm:px-10 sm:pt-7 lg:px-14 lg:pt-9">
        <header className="flex items-center justify-end">
          <span className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ihg-logo.svg" alt="IHG Hotels & Resorts" className="h-6 w-auto sm:h-8" />
          </span>
        </header>

        <main className="flex flex-1 items-center justify-center py-7 sm:py-14">
          <section className="mx-auto w-full max-w-[330px] sm:max-w-[440px]">{children}</section>
        </main>
      </div>
    </div>
  );
}
