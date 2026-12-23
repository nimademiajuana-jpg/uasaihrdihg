import { Download, History, ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { requireItWithProperty } from "@/lib/auth";
import { ACTION_LABELS, AUTH_AUDIT_PREFIXES, ROLE_LABELS } from "@/lib/constants";
import { getAuditLogs } from "@/lib/audit";
import { cn, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit & Auth" };

const PREFIX_LABELS: Record<string, string> = {
  "auth.": "Autentikasi",
  "it.": "Portal IT",
  "user.": "Manajemen Akun",
  "hrd.": "Pembuatan HRD",
  "module.": "Master Modul",
  "certificate.template": "Template Sertifikat",
};

function metaSummary(metadataJson: string): string {
  let meta: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(metadataJson) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      meta = parsed as Record<string, unknown>;
    }
  } catch {
    meta = {};
  }
  const parts: string[] = [];
  for (const [key, value] of Object.entries(meta)) {
    if (value === null || value === undefined || value === "") continue;
    if (typeof value === "object") continue;
    parts.push(`${key}=${String(value)}`);
    if (parts.length >= 4) break;
  }
  return parts.join(" · ");
}

export default async function ItAuditAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ prefix?: string | string[] }>;
}) {
  const user = await requireItWithProperty();
  const params = await searchParams;
  const rawPrefix = typeof params.prefix === "string" ? params.prefix : "";
  const activePrefix = AUTH_AUDIT_PREFIXES.includes(rawPrefix) ? rawPrefix : null;
  const prefixes = activePrefix ? [activePrefix] : AUTH_AUDIT_PREFIXES;

  const logs = await getAuditLogs({
    propertyId: user.selectedPropertyId,
    prefixes,
    includeGlobal: true,
    limit: 500,
  });

  return (
    <div>
      <PageHeader
        eyebrow="Portal IT · Properti Terpilih"
        title="Audit & Auth"
        description={`Riwayat percobaan login, reset PIN, dan perubahan master data untuk ${user.selectedProperty.hotel_name}. Login portal IT bersifat global (tanpa properti) sehingga ikut tercatat di sini.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {logs.length} aktivitas
            </span>
            <a href="/api/export?type=audit" download className="btn-secondary btn-sm">
              <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
              Ekspor CSV
            </a>
          </div>
        }
      />

      {/* Filter prefix */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Link
          href="/it/audit-auth"
          className={cn(
            "rounded-full px-3.5 py-1.5 text-[11px] font-semibold ring-1 ring-inset transition-colors",
            !activePrefix
              ? "bg-navy text-white ring-navy"
              : "bg-white text-ink ring-line hover:bg-surface",
          )}
        >
          Semua Kategori
        </Link>
        {AUTH_AUDIT_PREFIXES.map((prefix) => {
          const active = activePrefix === prefix;
          return (
            <Link
              key={prefix}
              href={`/it/audit-auth?prefix=${encodeURIComponent(prefix)}`}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[11px] font-semibold ring-1 ring-inset transition-colors",
                active ? "bg-[#0F766E] text-white ring-[#0F766E]" : "bg-white text-ink ring-line hover:bg-surface",
              )}
            >
              {PREFIX_LABELS[prefix] ?? prefix}
            </Link>
          );
        })}
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-navy ring-1 ring-inset ring-line">
              <ScrollText className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-navy">
                {activePrefix ? PREFIX_LABELS[activePrefix] ?? activePrefix : "Seluruh Kategori"}
              </h2>
              <p className="text-[11px] text-muted">Maksimum 500 aktivitas terbaru</p>
            </div>
          </div>
          <StatusPill tone="info">Properti {user.selectedProperty.code}</StatusPill>
        </div>

        {logs.length === 0 ? (
          <div className="px-5 py-6">
            <EmptyState
              icon={<History className="h-5 w-5 text-muted" strokeWidth={1.7} />}
              title="Belum ada aktivitas pada kategori ini"
              description="Coba kategori lain atau lakukan aksi seperti login, reset PIN, atau pembuatan akun."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[960px]">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Aktor</th>
                  <th>Aksi</th>
                  <th>Target</th>
                  <th>Detail Metadata</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <p className="whitespace-nowrap text-xs font-medium text-ink">
                        {formatDateTime(log.created_at)}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">#{log.id}</p>
                    </td>
                    <td>
                      <p className="text-xs font-semibold text-navy">{log.actor_name ?? "Sistem"}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {log.actor_role ? ROLE_LABELS[log.actor_role] ?? log.actor_role : "Tanpa aktor"}
                      </p>
                    </td>
                    <td>
                      <p className="text-xs font-semibold text-ink">
                        {ACTION_LABELS[log.action] ?? log.action}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{log.action}</p>
                    </td>
                    <td>
                      <p className="text-xs text-ink">{log.target_type ?? "—"}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {log.target_id !== null ? `ID ${log.target_id}` : "—"}
                      </p>
                    </td>
                    <td>
                      <p className="text-[11px] leading-relaxed text-muted">
                        {metaSummary(log.metadata_json) || "—"}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
