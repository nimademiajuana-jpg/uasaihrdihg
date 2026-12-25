"use client";

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Filter,
  Loader2,
  PencilLine,
  Plus,
  Power,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { StatusPill } from "@/components/ui";
import {
  DEPARTMENT_LABELS,
  MAX_DIVISION_LENGTH,
  departmentDivisionSuggestions,
} from "@/lib/constants";
import { divisionLabel } from "@/lib/divisions";
import { cn } from "@/lib/format";
import { DEPARTMENTS, type ModuleRow } from "@/lib/types";

interface ModuleFormState {
  scope: "onboarding" | "department";
  department: string;
  division: string;
  title: string;
  description: string;
  orderNo: string;
}

const EMPTY_FORM: ModuleFormState = {
  scope: "department",
  department: "FO",
  division: "",
  title: "",
  description: "",
  orderNo: "5",
};

interface Feedback {
  tone: "success" | "error";
  text: string;
}

function sectionLabel(scope: string, department: string | null): string {
  if (scope === "onboarding") return "Onboarding Umum";
  return `Departemen ${department ?? "—"}`;
}

function buildPayload(form: ModuleFormState) {
  return {
    scope: form.scope,
    department: form.scope === "department" ? form.department : undefined,
    division: form.scope === "department" ? form.division.trim() : "",
    title: form.title.trim(),
    description: form.description.trim(),
    orderNo: Number(form.orderNo),
  };
}

export function ModulesManager({ modules, canEdit }: { modules: ModuleRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState<ModuleFormState>(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<ModuleFormState>(EMPTY_FORM);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; text: string } | null>(null);

  const filtered = useMemo(() => {
    if (filter === "all") return modules;
    if (filter === "onboarding") return modules.filter((mod) => mod.scope === "onboarding");
    return modules.filter((mod) => mod.scope === "department" && mod.department === filter);
  }, [modules, filter]);

  const grouped = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: ModuleRow[] }> = [];
    for (const mod of filtered) {
      const key = mod.scope === "onboarding" ? "onboarding" : `dept:${mod.department ?? ""}`;
      let group = groups.find((entry) => entry.key === key);
      if (!group) {
        group = { key, label: sectionLabel(mod.scope, mod.department), items: [] };
        groups.push(group);
      }
      group.items.push(mod);
    }
    return groups;
  }, [filtered]);

  const activeCount = modules.filter((mod) => mod.is_active === 1).length;
  const onboardingCount = modules.filter((mod) => mod.scope === "onboarding").length;

  function validate(form: ModuleFormState): string | null {
    if (form.title.trim().length < 3 || form.title.trim().length > 140) {
      return "Judul modul harus 3-140 karakter.";
    }
    if (form.scope === "department" && !DEPARTMENTS.includes(form.department as (typeof DEPARTMENTS)[number])) {
      return "Departemen wajib dipilih untuk modul departemen.";
    }
    if (form.scope === "department") {
      const division = form.division.trim().replace(/\s+/g, " ");
      if (division.length > MAX_DIVISION_LENGTH) {
        return `Divisi maksimal ${MAX_DIVISION_LENGTH} karakter.`;
      }
    }
    const order = Number(form.orderNo);
    if (!Number.isInteger(order) || order < 1 || order > 99) {
      return "Urutan harus bilangan bulat 1-99.";
    }
    return null;
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddError(null);
    setFeedback(null);
    const validation = validate(addForm);
    if (validation) {
      setAddError(validation);
      return;
    }
    setAdding(true);
    try {
      const response = await fetch("/api/hr/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(addForm)),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setAddError(data?.error ?? "Gagal menambahkan modul.");
        return;
      }
      setFeedback({ tone: "success", text: data.message ?? "Modul berhasil ditambahkan." });
      setAddForm({ ...EMPTY_FORM, scope: addForm.scope, department: addForm.department });
      setAddOpen(false);
      router.refresh();
    } catch {
      setAddError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setAdding(false);
    }
  }

  function openEdit(mod: ModuleRow) {
    setEditingId(mod.id);
    setEditForm({
      scope: mod.scope,
      department: mod.department ?? "FO",
      division: mod.division ?? "",
      title: mod.title,
      description: mod.description,
      orderNo: String(mod.order_no),
    });
    setDeleteId(null);
    setRowError(null);
    setFeedback(null);
  }

  async function handleEdit(event: FormEvent<HTMLFormElement>, moduleId: number) {
    event.preventDefault();
    setRowError(null);
    setFeedback(null);
    const validation = validate(editForm);
    if (validation) {
      setRowError({ id: moduleId, text: validation });
      return;
    }
    setBusyId(moduleId);
    setSavingEdit(true);
    try {
      const response = await fetch(`/api/hr/modules/${moduleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", ...buildPayload(editForm) }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setRowError({ id: moduleId, text: data?.error ?? "Gagal memperbarui modul." });
        return;
      }
      setEditingId(null);
      setFeedback({ tone: "success", text: data.message ?? "Modul berhasil diperbarui." });
      router.refresh();
    } catch {
      setRowError({ id: moduleId, text: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi." });
    } finally {
      setBusyId(null);
      setSavingEdit(false);
    }
  }

  async function toggleActive(mod: ModuleRow) {
    setBusyId(mod.id);
    setRowError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/hr/modules/${mod.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_active", isActive: mod.is_active !== 1 }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setRowError({ id: mod.id, text: data?.error ?? "Gagal mengubah status modul." });
        return;
      }
      setFeedback({ tone: "success", text: data.message ?? "Status modul diperbarui." });
      router.refresh();
    } catch {
      setRowError({ id: mod.id, text: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi." });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete(moduleId: number) {
    setBusyId(moduleId);
    setRowError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/hr/modules/${moduleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setRowError({ id: moduleId, text: data?.error ?? "Gagal menghapus modul." });
        setDeleteId(null);
        return;
      }
      setDeleteId(null);
      setFeedback({ tone: "success", text: data.message ?? "Modul dihapus." });
      router.refresh();
    } catch {
      setRowError({ id: moduleId, text: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi." });
    } finally {
      setBusyId(null);
    }
  }

  function renderFormFields(
    form: ModuleFormState,
    update: (patch: Partial<ModuleFormState>) => void,
    disabled: boolean,
    idPrefix: string,
  ) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-2">
          <label htmlFor={`${idPrefix}-scope`} className="label">
            Bagian
          </label>
          <select
            id={`${idPrefix}-scope`}
            value={form.scope}
            onChange={(event) =>
              update({ scope: event.target.value === "onboarding" ? "onboarding" : "department" })
            }
            disabled={disabled}
            className="input"
          >
            <option value="onboarding">Onboarding Umum</option>
            <option value="department">Departemen</option>
          </select>
        </div>
        <div className="lg:col-span-3">
          <label htmlFor={`${idPrefix}-dept`} className="label">
            Departemen
          </label>
          <select
            id={`${idPrefix}-dept`}
            value={form.scope === "department" ? form.department : ""}
            onChange={(event) => update({ department: event.target.value, division: "" })}
            disabled={disabled || form.scope !== "department"}
            className="input"
          >
            {form.scope !== "department" ? <option value="">—</option> : null}
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept} · {DEPARTMENT_LABELS[dept] ?? dept}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 lg:col-span-5">
          <label htmlFor={`${idPrefix}-division`} className="label">
            Divisi / Bagian{" "}
            <span className="font-normal normal-case tracking-normal">(opsional)</span>
          </label>
          <input
            id={`${idPrefix}-division`}
            list={`${idPrefix}-division-options`}
            value={form.scope === "department" ? form.division : ""}
            onChange={(event) => update({ division: event.target.value })}
            maxLength={MAX_DIVISION_LENGTH}
            disabled={disabled || form.scope !== "department"}
            placeholder={
              form.scope === "department"
                ? "Pilih atau ketik, mis. GSE, TO, Bellmaid/Bellman"
                : "Hanya untuk modul departemen"
            }
            className="input"
            autoComplete="off"
          />
          <datalist id={`${idPrefix}-division-options`}>
            {departmentDivisionSuggestions(form.department).map((division) => (
              <option key={division} value={division} />
            ))}
          </datalist>
          <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
            Kelompokkan modul sejenis agar tampil ringkas sebagai dropdown divisi di dashboard trainee.
          </p>
        </div>
        <div className="sm:col-span-2 lg:col-span-2">
          <label htmlFor={`${idPrefix}-order`} className="label">
            Urutan
          </label>
          <input
            id={`${idPrefix}-order`}
            type="number"
            min={1}
            max={99}
            value={form.orderNo}
            onChange={(event) => update({ orderNo: event.target.value })}
            disabled={disabled}
            className="input"
          />
        </div>
        <div className="lg:col-span-12">
          <label htmlFor={`${idPrefix}-title`} className="label">
            Judul Modul (3-140 karakter)
          </label>
          <input
            id={`${idPrefix}-title`}
            value={form.title}
            onChange={(event) => update({ title: event.target.value })}
            maxLength={140}
            disabled={disabled}
            placeholder="Contoh: Standar Layanan Tamu VIP"
            className="input"
          />
        </div>
        <div className="lg:col-span-12">
          <label htmlFor={`${idPrefix}-description`} className="label">
            Deskripsi <span className="font-normal normal-case tracking-normal">(opsional, maks. 600 karakter)</span>
          </label>
          <textarea
            id={`${idPrefix}-description`}
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
            maxLength={600}
            rows={2}
            disabled={disabled}
            placeholder="Ringkasan materi atau kompetensi yang diharapkan dari modul ini…"
            className="textarea min-h-[70px]"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!canEdit ? (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-xs leading-relaxed text-muted">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-navy" strokeWidth={1.8} />
          <p>
            Mode hanya baca — General Manager dapat melihat seluruh master modul, tetapi perubahan hanya dapat dilakukan
            HRD Manager properti.
          </p>
        </div>
      ) : null}

      {feedback ? (
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
            feedback.tone === "success" ? "border-ihg/20 bg-ihg-soft text-ihg" : "border-red-200 bg-red-50 text-red-700",
          )}
          role="status"
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          )}
          <p className="flex-1 font-medium">{feedback.text}</p>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup pesan" className="shrink-0">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Toolbar: filter + tambah */}
      <section className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full max-w-sm">
            <label htmlFor="module-filter" className="label">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5" strokeWidth={1.9} />
                Tampilkan bagian
              </span>
            </label>
            <select
              id="module-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="input"
            >
              <option value="all">Semua bagian ({modules.length} modul)</option>
              <option value="onboarding">Onboarding Umum ({onboardingCount} modul)</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept} · {DEPARTMENT_LABELS[dept] ?? dept} (
                  {modules.filter((mod) => mod.scope === "department" && mod.department === dept).length} modul)
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-surface px-3 py-1.5 text-muted ring-1 ring-inset ring-line">
              {modules.length} total
            </span>
            <span className="rounded-full bg-ihg-soft px-3 py-1.5 text-ihg">{activeCount} aktif</span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">
              {modules.length - activeCount} nonaktif
            </span>
            {canEdit ? (
              <button
                type="button"
                onClick={() => {
                  setAddOpen((value) => !value);
                  setAddError(null);
                }}
                className={addOpen ? "btn-secondary btn-sm" : "btn-primary btn-sm"}
                aria-expanded={addOpen}
              >
                {addOpen ? <X className="h-3.5 w-3.5" strokeWidth={1.9} /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
                {addOpen ? "Tutup" : "Tambah Modul"}
              </button>
            ) : null}
          </div>
        </div>

        {canEdit && addOpen ? (
          <form onSubmit={handleAdd} className="mt-5 space-y-4 rounded-2xl border border-ihg/20 bg-ihg-soft/30 p-4" noValidate>
            <div>
              <h3 className="text-sm font-bold text-navy">Tambah Modul Baru</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                Modul baru langsung aktif untuk seluruh trainee dengan bagian yang sesuai. Modul onboarding umum berlaku
                untuk semua departemen. Isi divisi/bagian untuk modul departemen agar tampil sebagai dropdown ringkas
                di dashboard trainee.
              </p>
            </div>
            {renderFormFields(
              addForm,
              (patch) => setAddForm((prev) => ({ ...prev, ...patch })),
              adding,
              "add",
            )}
            {addError ? (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>{addError}</span>
              </div>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setAddOpen(false)} disabled={adding} className="btn-secondary btn-sm">
                Batal
              </button>
              <button type="submit" disabled={adding} className="btn-primary btn-sm">
                {adding ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menambahkan…
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    Simpan Modul
                  </>
                )}
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {/* Daftar modul per bagian */}
      {grouped.length === 0 ? (
        <div className="card px-5 py-10 text-center text-sm text-muted">
          Tidak ada modul pada filter ini.
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.key} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line bg-surface/70 px-5 py-3">
              <h2 className="text-sm font-bold text-navy">{group.label}</h2>
              <span className="text-[11px] font-semibold text-muted">
                {group.items.length} modul · {group.items.filter((mod) => mod.is_active === 1).length} aktif
              </span>
            </div>
            <ul className="divide-y divide-line/70">
              {group.items.map((mod) => {
                const busy = busyId === mod.id;
                const editing = editingId === mod.id;
                const deleting = deleteId === mod.id;
                const rowErr = rowError?.id === mod.id ? rowError.text : null;
                return (
                  <li key={mod.id} className={cn(!mod.is_active && "bg-surface/60", editing && "bg-ihg-soft/20")}>
                    <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-bold text-navy ring-1 ring-inset ring-line">
                          {mod.order_no}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={cn("text-sm font-semibold leading-snug", mod.is_active ? "text-navy" : "text-muted line-through")}>
                              {mod.title}
                            </p>
                            {mod.is_active ? (
                              <StatusPill tone="success">Aktif</StatusPill>
                            ) : (
                              <StatusPill tone="neutral">Nonaktif</StatusPill>
                            )}
                            {mod.scope === "department" ? (
                              <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted ring-1 ring-inset ring-line">
                                Divisi: {divisionLabel(mod.division)}
                              </span>
                            ) : null}
                          </div>
                          {mod.description ? (
                            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">{mod.description}</p>
                          ) : null}
                          <p className="mt-1 text-[10px] text-slate-400">
                            ID #{mod.id} · {sectionLabel(mod.scope, mod.department)}
                          </p>
                        </div>
                      </div>

                      {canEdit ? (
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5 lg:justify-end">
                          <button
                            type="button"
                            onClick={() => (editing ? setEditingId(null) : openEdit(mod))}
                            disabled={busy}
                            className={editing ? "btn-secondary btn-sm" : "btn-navy btn-sm"}
                          >
                            <PencilLine className="h-3.5 w-3.5" strokeWidth={1.8} />
                            {editing ? "Tutup" : "Edit"}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActive(mod)}
                            disabled={busy}
                            className="btn-secondary btn-sm"
                          >
                            {busy && !savingEdit ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : mod.is_active ? (
                              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.8} />
                            ) : (
                              <Power className="h-3.5 w-3.5" strokeWidth={1.8} />
                            )}
                            {mod.is_active ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteId(mod.id);
                              setEditingId(null);
                              setRowError(null);
                              setFeedback(null);
                            }}
                            disabled={busy}
                            className="btn-secondary btn-sm text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                            Hapus
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {editing ? (
                      <form
                        onSubmit={(event) => handleEdit(event, mod.id)}
                        className="mx-5 mb-4 space-y-4 rounded-2xl border border-ihg/20 bg-white p-4"
                        noValidate
                      >
                        <p className="text-xs font-bold uppercase tracking-wider text-ihg">Edit Modul #{mod.id}</p>
                        {renderFormFields(
                          editForm,
                          (patch) => setEditForm((prev) => ({ ...prev, ...patch })),
                          savingEdit,
                          `edit-${mod.id}`,
                        )}
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                          <button type="button" onClick={() => setEditingId(null)} disabled={savingEdit} className="btn-secondary btn-sm">
                            Batal
                          </button>
                          <button type="submit" disabled={savingEdit} className="btn-primary btn-sm">
                            {savingEdit ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Menyimpan…
                              </>
                            ) : (
                              <>
                                <Save className="h-3.5 w-3.5" strokeWidth={1.8} />
                                Simpan Perubahan
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    ) : null}

                    {deleting ? (
                      <div className="mx-5 mb-4 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="flex items-start gap-2 text-xs leading-relaxed text-red-800">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                          <span>
                            Hapus modul <span className="font-bold">“{mod.title}”</span> secara permanen? Modul yang sudah
                            memiliki riwayat pengisian akan ditolak — nonaktifkan modul sebagai alternatif.
                          </span>
                        </p>
                        <div className="flex shrink-0 items-center gap-2">
                          <button type="button" onClick={() => setDeleteId(null)} disabled={busy} className="btn-secondary btn-sm">
                            Batal
                          </button>
                          <button type="button" onClick={() => confirmDelete(mod.id)} disabled={busy} className="btn-danger btn-sm">
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />}
                            Ya, Hapus
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {rowErr ? (
                      <div className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700" role="alert">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                        <p className="flex-1">{rowErr}</p>
                        <button type="button" onClick={() => setRowError(null)} aria-label="Tutup pesan" className="shrink-0">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-[11px] leading-relaxed text-muted">
        <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.8} />
        <p>
          Modul yang dinonaktifkan tidak muncul pada checklist trainee baru maupun tampilan evaluasi aktif, tetapi riwayat
          pengisian dan audit log tetap tersimpan.
        </p>
      </div>
    </div>
  );
}
