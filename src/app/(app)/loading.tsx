export default function AppLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Memuat halaman…</span>
      <div className="h-4 w-28 rounded-full bg-slate-200/80" />
      <div className="mt-3 h-7 w-64 max-w-full rounded-lg bg-slate-200/80" />
      <div className="mt-2 h-4 w-full max-w-xl rounded bg-slate-100" />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="card p-5">
            <div className="h-3 w-20 rounded bg-slate-200/80" />
            <div className="mt-3 h-8 w-16 rounded bg-slate-200/80" />
            <div className="mt-3 h-3 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="card space-y-4 p-6">
          <div className="h-5 w-40 rounded bg-slate-200/80" />
          {[0, 1, 2].map((index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <div className="h-3.5 w-36 rounded bg-slate-200/70" />
                <div className="h-3.5 w-10 rounded bg-slate-100" />
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
        <div className="card space-y-4 p-6">
          <div className="h-5 w-32 rounded bg-slate-200/80" />
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex items-center gap-3">
              <div className="h-9 w-9 shrink-0 rounded-full bg-slate-200/70" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3.5 w-2/3 rounded bg-slate-200/70" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
