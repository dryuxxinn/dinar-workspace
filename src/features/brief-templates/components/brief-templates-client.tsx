"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
} from "@/lib/constants/workspace";
import {
  BRIEF_TEMPLATE_CATEGORIES,
  composeBriefFromTemplate,
  parseTemplateChecklists,
} from "@/features/brief-templates/schemas/brief-template.schema";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TaskPriorityBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type { BriefTemplateRow, TaskPriority } from "@/types/database.types";

interface BriefTemplatesClientProps {
  initialTemplates: BriefTemplateRow[];
  isHeadOfMedia: boolean;
  migrationPending: boolean;
}

export function BriefTemplatesClient({
  initialTemplates,
  isHeadOfMedia,
  migrationPending,
}: BriefTemplatesClientProps) {
  const router = useRouter();
  const searchId = useId();
  const catFilterId = useId();
  const nameId = useId();
  const categoryId = useId();
  const priorityId = useId();
  const objectiveId = useId();
  const outputSpecsId = useId();
  const briefBodyId = useId();
  const checklistsId = useId();
  const refNotesId = useId();

  const [templates, setTemplates] =
    useState<BriefTemplateRow[]>(initialTemplates);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] =
    useState<BriefTemplateRow | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(BRIEF_TEMPLATE_CATEGORIES[0]);
  const [defaultPriority, setDefaultPriority] =
    useState<TaskPriority>("medium");
  const [objective, setObjective] = useState("");
  const [outputSpecs, setOutputSpecs] = useState("");
  const [briefBody, setBriefBody] = useState("");
  const [checklistsText, setChecklistsText] = useState("");
  const [referenceNotes, setReferenceNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const availableCategories = Array.from(
    new Set([
      ...BRIEF_TEMPLATE_CATEGORIES,
      ...templates.map((t) => t.category),
    ])
  );

  const filtered = templates.filter((tpl) => {
    const matchSearch =
      !search.trim() ||
      tpl.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      tpl.brief_body.toLowerCase().includes(search.trim().toLowerCase());
    const matchCategory =
      categoryFilter === "all" || tpl.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  function openCreateModal() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingTemplate(null);
    setName("");
    setCategory(BRIEF_TEMPLATE_CATEGORIES[0]);
    setDefaultPriority("medium");
    setObjective("");
    setOutputSpecs("");
    setBriefBody("");
    setChecklistsText("");
    setReferenceNotes("");
    setModalOpen(true);
  }

  function openEditModal(tpl: BriefTemplateRow) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingTemplate(tpl);
    setName(tpl.name);
    setCategory(tpl.category);
    setDefaultPriority(tpl.default_priority);
    setObjective(tpl.objective ?? "");
    setOutputSpecs(tpl.output_specs ?? "");
    setBriefBody(tpl.brief_body);
    setChecklistsText(parseTemplateChecklists(tpl.default_checklists).join("\n"));
    setReferenceNotes(tpl.reference_notes ?? "");
    setModalOpen(true);
  }

  async function handleCopyBrief(tpl: BriefTemplateRow) {
    try {
      await navigator.clipboard.writeText(composeBriefFromTemplate(tpl));
      setCopiedId(tpl.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setErrorMsg("Browser tidak mengizinkan salin otomatis ke clipboard.");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);

    const parsedChecklists = checklistsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 2);

    const payload = {
      name: name.trim(),
      category: category.trim(),
      objective: objective.trim() || null,
      output_specs: outputSpecs.trim() || null,
      brief_body: briefBody.trim(),
      default_priority: defaultPriority,
      default_checklists: parsedChecklists,
      reference_notes: referenceNotes.trim() || null,
    };

    try {
      const endpoint = editingTemplate
        ? `/api/brief-templates/${editingTemplate.id}`
        : "/api/brief-templates";
      const method = editingTemplate ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan template brief.");
        return;
      }

      if (editingTemplate) {
        setTemplates((prev) =>
          prev.map((item) => (item.id === editingTemplate.id ? json.data : item))
        );
        setSuccessMsg("Template brief berhasil diperbarui.");
      } else {
        setTemplates((prev) => [json.data, ...prev]);
        setSuccessMsg("Template brief baru berhasil ditambahkan.");
      }

      setModalOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menyimpan template brief.");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive(templateId: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/brief-templates/${templateId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengarsipkan template.");
        return;
      }
      setTemplates((prev) => prev.filter((item) => item.id !== templateId));
      setSuccessMsg("Template brief telah diarsipkan.");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat mengarsipkan template.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Standar Brief Produksi
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Template Brief ({filtered.length})
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Format standar kebutuhan output dan daftar checklist otomatis untuk mempercepat pembuatan brief tim media.
          </p>
        </div>

        {isHeadOfMedia && (
          <button
            type="button"
            disabled={migrationPending}
            onClick={openCreateModal}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
          >
            <WorkspaceIcon name="plus" size={16} />
            <span>Buat template brief</span>
          </button>
        )}
      </div>

      {migrationPending && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-4 text-xs text-[var(--status-warn-ink)]"
        >
          <p className="font-bold uppercase">Migrasi SQL 0014 Belum Dijalankan</p>
          <p className="mt-1">
            Jalankan file{" "}
            <code>supabase/migrations/20261128001400_create_timeline_dependencies_and_brief_templates.sql</code>{" "}
            di Supabase SQL Editor untuk mengaktifkan penyimpanan template brief.
          </p>
        </div>
      )}

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      {/* Search & Category filter */}
      <div className="grid gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:grid-cols-12">
        <div className="sm:col-span-8">
          <label
            htmlFor={searchId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Cari template brief
          </label>
          <input
            id={searchId}
            type="search"
            enterKeyHint="search"
            placeholder="Cari nama template atau kata kunci brief..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="field-control"
          />
        </div>
        <div className="sm:col-span-4">
          <label
            htmlFor={catFilterId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Kategori output
          </label>
          <select
            id={catFilterId}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="field-control"
          >
            <option value="all">Semua kategori</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada template brief tersedia"
          description={
            templates.length === 0
              ? isHeadOfMedia
                ? "Buat template standar pertama (misalnya Reels Produk atau Carousel Edukasi) agar tim dapat menggunakannya saat membuat tugas."
                : "Template brief standar dari Head of Media akan tampil di sini sebagai panduan produksi."
              : "Ubah kata kunci pencarian atau pilih kategori lain."
          }
          action={
            isHeadOfMedia && !migrationPending ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)]"
              >
                Buat template pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((tpl) => {
            const checklistItems = parseTemplateChecklists(tpl.default_checklists);

            return (
              <article
                key={tpl.id}
                className="flex flex-col justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold tracking-wider text-[var(--brand-khaki)] uppercase">
                        {tpl.category}
                      </span>
                      <h2 className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
                        {tpl.name}
                      </h2>
                    </div>
                    <TaskPriorityBadge priority={tpl.default_priority} />
                  </div>

                  {tpl.objective && (
                    <div className="text-xs">
                      <span className="font-bold text-[var(--text-muted)] uppercase">
                        Tujuan:
                      </span>{" "}
                      <span className="text-[var(--text-primary)]">
                        {tpl.objective}
                      </span>
                    </div>
                  )}

                  {tpl.output_specs && (
                    <div className="text-xs">
                      <span className="font-bold text-[var(--text-muted)] uppercase">
                        Spesifikasi:
                      </span>{" "}
                      <span className="text-[var(--text-primary)]">
                        {tpl.output_specs}
                      </span>
                    </div>
                  )}

                  <div className="rounded-[6px] bg-[var(--bg-subtle)] p-3 text-xs whitespace-pre-wrap text-[var(--text-primary)]">
                    {tpl.brief_body}
                  </div>

                  {checklistItems.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                        Checklist default ({checklistItems.length} item)
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-primary)]">
                        {checklistItems.slice(0, 5).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <WorkspaceIcon
                              name="check"
                              size={14}
                              className="mt-0.5 shrink-0 text-[var(--brand-primary)]"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                        {checklistItems.length > 5 && (
                          <li className="text-[var(--text-muted)]">
                            +{checklistItems.length - 5} item checklist lainnya
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                  {tpl.reference_notes && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Catatan: {tpl.reference_notes}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {isHeadOfMedia && (
                      <Link
                        href={`/tasks?new=1&template_id=${tpl.id}`}
                        className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-3.5 text-xs font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
                      >
                        Gunakan untuk tugas
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyBrief(tpl)}
                      className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      {copiedId === tpl.id ? "Tersalin" : "Salin brief"}
                    </button>
                  </div>

                  {isHeadOfMedia && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(tpl)}
                        className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleArchive(tpl.id)}
                        className="inline-flex h-11 items-center rounded-[6px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                      >
                        Arsipkan
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingTemplate ? "Ubah Template Brief" : "Buat Template Brief Baru"
        }
        description="Template ini dapat dipilih langsung saat membuat tugas baru dan otomatis menyertakan checklist default."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor={nameId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Nama template
            </label>
            <input
              id={nameId}
              type="text"
              required
              minLength={3}
              maxLength={200}
              placeholder="Contoh: Instagram Reels Pengenalan Produk"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={categoryId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Kategori
              </label>
              <select
                id={categoryId}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field-control"
              >
                {BRIEF_TEMPLATE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor={priorityId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Prioritas default
              </label>
              <select
                id={priorityId}
                value={defaultPriority}
                onChange={(e) =>
                  setDefaultPriority(e.target.value as TaskPriority)
                }
                className="field-control"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor={objectiveId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Tujuan produksi (opsional)
            </label>
            <input
              id={objectiveId}
              type="text"
              placeholder="Contoh: Meningkatkan awareness program baru dalam 30 detik pertama"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={outputSpecsId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Spesifikasi output (opsional)
            </label>
            <input
              id={outputSpecsId}
              type="text"
              placeholder="Contoh: Rasio 9:16 (1080x1920), MP4, durasi 30 sampai 45 detik, subtitle wajib"
              value={outputSpecs}
              onChange={(e) => setOutputSpecs(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={briefBodyId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Struktur isi brief
            </label>
            <textarea
              id={briefBodyId}
              rows={5}
              required
              minLength={10}
              placeholder={"Hook (3 detik awal):\nPesan inti:\nCall to action:\nTone & gaya visual:"}
              value={briefBody}
              onChange={(e) => setBriefBody(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={checklistsId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Checklist default (1 item per baris, opsional)
            </label>
            <textarea
              id={checklistsId}
              rows={4}
              placeholder={"Cek rasio & safe zone teks\nTambahkan subtitle terbaca\nPastikan audio bersih & seimbang\nUnggah link Google Drive ke task"}
              value={checklistsText}
              onChange={(e) => setChecklistsText(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={refNotesId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Referensi &amp; catatan tambahan (opsional)
            </label>
            <input
              id={refNotesId}
              type="text"
              placeholder="Contoh: Ikuti panduan warna dan font resmi DinarKR"
              value={referenceNotes}
              onChange={(e) => setReferenceNotes(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:opacity-60"
            >
              {busy
                ? "Menyimpan..."
                : editingTemplate
                  ? "Simpan perubahan"
                  : "Simpan template"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
