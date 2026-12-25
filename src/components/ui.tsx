import type { ReactNode } from "react";
import {
  APPROVAL_LABELS,
  APPROVAL_TONES,
  DECISION_LABELS,
  DECISION_TONES,
} from "@/lib/constants";
import { cn, initials, percent } from "@/lib/format";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-600 ring-slate-200",
  success: "bg-green-100 text-green-700 ring-green-200",
  warning: "bg-amber-100 text-amber-700 ring-amber-200",
  danger: "bg-red-100 text-red-700 ring-red-200",
  info: "bg-sky-100 text-sky-700 ring-sky-200",
};

const DOT_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-400",
  success: "bg-green-600",
  warning: "bg-amber-500",
  danger: "bg-red-600",
  info: "bg-sky-500",
};

export function StatusPill({
  tone = "neutral",
  children,
  dot = true,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[tone])} /> : null}
      {children}
    </span>
  );
}

export function ApprovalBadge({ status }: { status: string }) {
  return (
    <StatusPill tone={APPROVAL_TONES[status] ?? "neutral"}>
      {APPROVAL_LABELS[status] ?? status}
    </StatusPill>
  );
}

export function DecisionBadge({
  decision,
  pendingLabel = "Menunggu Keputusan",
}: {
  decision: string | null | undefined;
  pendingLabel?: string;
}) {
  if (!decision) return <StatusPill tone="neutral">{pendingLabel}</StatusPill>;
  return (
    <StatusPill tone={DECISION_TONES[decision] ?? "neutral"}>
      {DECISION_LABELS[decision] ?? decision}
    </StatusPill>
  );
}

export function Card({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "aside";
}) {
  return <Tag className={cn("card", className)}>{children}</Tag>;
}

export function ProgressBar({
  value,
  tone = "ihg",
  size = "md",
  className,
}: {
  value: number;
  tone?: "ihg" | "navy" | "amber" | "red" | "green";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const barTone = {
    ihg: "bg-ihg",
    navy: "bg-navy",
    amber: "bg-amber-500",
    red: "bg-red-500",
    green: "bg-green-500",
  }[tone];
  const height = { sm: "h-1.5", md: "h-2.5", lg: "h-3.5" }[size];
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-slate-100", height, className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", barTone)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "green" | "amber" | "red" | "navy";
}) {
  const iconTone = {
    default: "bg-slate-100 text-slate-600",
    green: "bg-ihg-soft text-ihg",
    amber: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
    navy: "bg-slate-200/70 text-navy",
  }[tone];
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-navy">{value}</p>
          {hint ? <p className="mt-1.5 text-xs leading-relaxed text-muted">{hint}</p> : null}
        </div>
        {icon ? (
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconTone)}>
            {icon}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? <p className="section-label mb-2">{eyebrow}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-[28px] sm:leading-tight">{title}</h1>
        {description ? <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-start justify-between gap-3", className)}>
      <div>
        <h2 className="text-base font-bold text-navy">{title}</h2>
        {description ? <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-10 text-center">
      {icon ? (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-muted shadow-sm">
          {icon}
        </span>
      ) : null}
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function InitialsAvatar({
  name,
  photoUrl,
  size = "md",
  className,
}: {
  name: string;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClass = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-xs",
    lg: "h-12 w-12 text-sm",
  }[size];
  if (photoUrl) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 overflow-hidden rounded-full bg-ihg-soft ring-1 ring-inset ring-ihg/10",
          sizeClass,
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl} alt={`Foto ${name}`} className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-ihg-soft font-bold text-ihg ring-1 ring-inset ring-ihg/10",
        sizeClass,
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function MiniProgress({
  filled,
  approved,
  total,
  compact = false,
}: {
  filled: number;
  approved: number;
  total: number;
  compact?: boolean;
}) {
  const filledPct = percent(filled, total);
  const approvedPct = percent(approved, total);
  return (
    <div className={cn("min-w-[140px]", compact ? "space-y-1" : "space-y-1.5")}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
        <span className="text-ihg">{approvedPct}% approved</span>
        <span className="text-muted">
          {approved}/{total} item
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="absolute inset-y-0 left-0 rounded-full bg-ihg/25" style={{ width: `${filledPct}%` }} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-ihg" style={{ width: `${approvedPct}%` }} />
      </div>
      {!compact ? (
        <p className="text-[11px] text-muted">
          Terisi {filled}/{total} · Disetujui {approved}/{total}
        </p>
      ) : null}
    </div>
  );
}
