import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";

export function CollapsibleSection({
  title,
  description,
  icon,
  iconClassName,
  children,
  className,
}: {
  title: string;
  description: ReactNode;
  icon: ReactNode;
  iconClassName?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("card group overflow-hidden", className)}>
      <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition-colors hover:bg-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ihg/30 [&::-webkit-details-marker]:hidden">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-navy ring-1 ring-inset ring-line",
            iconClassName,
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-navy">{title}</h2>
              <div className="mt-0.5 text-xs leading-relaxed text-muted">{description}</div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-muted">
              <span className="group-open:hidden">Buka</span>
              <span className="hidden group-open:inline">Tutup</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" strokeWidth={2} />
            </span>
          </div>
        </div>
      </summary>
      <div className="border-t border-line">{children}</div>
    </details>
  );
}
