"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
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
import {
  DEFAULT_DINARKR_TEMPLATES,
  extractBriefPreviewLines,
  toVirtualPresetRows,
} from "@/features/brief-templates/constants/default-templates";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TaskPriorityBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type {
  BriefTemplateRow,
  ProfileRow,
  ProjectRow,
  TaskPriority,
} from "@/types/database.types";

interface BriefTemplatesClientProps {
  initialTemplates: BriefTemplateRow[];
  projects: Pick<ProjectRow, "id" | "name">[];
  creatives: Pick<ProfileRow, "id" | "full_name" | "email">[];
  isHeadOfMedia: boolean;
  migrationPending: boolean;
}

function isVirtualPreset(template: BriefTemplateRow): boolean {
  return template.created_by === "system-preset";
}

export function BriefTemplatesClient({
  initialTemplates,
  projects,
  creatives,
  isHeadOfMedia,
  migrationPending,
}: BriefTemplatesClientProps) {
  const router = useRouter();
  const searchId = useId();
  const catFilterId = useId();

  // Template CRUD modal field IDs
  const nameId = useId();
  const categoryId = useId();
  const priorityId = useId();
  const objectiveId = useId();
  const outputSpecsId = useId();
  const briefBodyId = useId();
  const checklistsId = useId();
  const refNotesId = useId();

  // Inline "Gunakan template" Create Task modal field IDs
  const taskProjectId = useId();
  const taskTitleId = useId();
  const taskDescId = useId();
  const taskPriorityId = useId();
  const taskStartId = useId();
  const taskDueId = useId();
  const taskPublishId = useId();

  const [dbTemplates, setDbTemplates] =
    useState<BriefTemplateRow[]>(initialTemplates);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Template CRUD modal state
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

  // Inline Create Task from Template modal state
  const [usingTemplate, setUsingTemplate] = useState<BriefTemplateRow | null>(
    null
  );
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskStartDate, setTaskStartDate] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskPublishAt, setTaskPublishAt] = useState("");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [primaryAssigneeId, setPrimaryAssigneeId] = useState("");
  const [createdTaskLink, setCreatedTaskLink] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // If DB has no saved templates yet, show the 6 standard DinarKR presets immediately
  const showingFallbackPresets = dbTemplates.length === 0;
  const templates = useMemo(
    () => (showingFallbackPresets ? toVirtualPresetRows() : dbTemplates),
    [showingFallbackPresets, dbTemplates]
  );

  const missingStandardCount = useMemo(() => {
    const existingNames = new Set(
      dbTemplates.map((t) => t.name.trim().toLowerCase())
    );
    return DEFAULT_DINARKR_TEMPLATES.filter(
      (preset) => !existingNames.has(preset.name.trim().toLowerCase())
    ).length;
  }, [dbTemplates]);

  const availableCategories = Array.from(
    new Set([
      ...BRIEF_TEMPLATE_CATEGORIES,
      ...templates.map((t) => t.category),
    ])
  );

  const filtered = templates.filter((tpl) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      tpl.name.toLowerCase().includes(q) ||
      tpl.category.toLowerCase().includes(q) ||
      tpl.brief_body.toLowerCase().includes(q);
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

  function openUseTemplateModal(tpl: BriefTemplateRow) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setCreatedTaskLink(null);
    setUsingTemplate(tpl);
    setProjectId(projects[0]?.id ?? "");
    setTaskTitle("");
    setTaskDescription(composeBriefFromTemplate(tpl));
    setTaskPriority(tpl.default_priority);
    setTaskStartDate("");
    setTaskDueDate("");
    setTaskPublishAt("");
    setSelectedAssignees([]);
    setPrimaryAssigneeId("");
  }

  function toggleAssignee(userId: string) {
    setSelectedAssignees((prev) => {
      const exists = prev.includes(userId);
      const next = exists
        ? prev.filter((id) => id !== userId)
        : [...prev, userId];
      if (exists && primaryAssigneeId === userId) {
        setPrimaryAssigneeId(next[0] ?? "");
      } else if (!exists && next.length === 1) {
        setPrimaryAssigneeId(userId);
      }
      return next;
    });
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

  async function handleSeedPresets() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSeeding(true);

    try {
      const res = await fetch("/api/brief-templates/seed", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          json?.error?.message ?? "Gagal memuat 6 template standar DinarKR."
        );
        return;
      }

      setDbTemplates(json.data?.templates ?? []);
      setSuccessMsg(
        json.meta?.message ?? "Template standar DinarKR berhasil disimpan."
      );
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat memuat template standar.");
    } finally {
      setSeeding(false);
    }
  }

  async function handleSubmitTemplate(event: FormEvent<HTMLFormElement>) {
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
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan template brief.");
        return;
      }

      if (editingTemplate) {
        setDbTemplates((prev) =>
          prev.map((item) => (item.id === editingTemplate.id ? json.data : item))
        );
        setSuccessMsg("Template brief berhasil diperbarui.");
      } else {
        setDbTemplates((prev) => [...prev, json.data]);
        setSuccessMsg("Template brief baru berhasil ditambahkan.");
      }

      setModalOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menyimpan template.");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveTemplate(tpl: BriefTemplateRow) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/brief-templates/${tpl.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengarsipkan template.");
        return;
      }
      setDbTemplates((prev) => prev.filter((item) => item.id !== tpl.id));
      setSuccessMsg(`Template "${tpl.name}" telah diarsipkan.`);
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat mengarsipkan template.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTaskFromTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!usingTemplate) return;

    setErrorMsg(null);
    if (!projectId) {
      setErrorMsg("Pilih proyek terlebih dahulu sebelum menyimpan tugas.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          title: taskTitle.trim(),
          description: taskDescription.trim() || null,
          priority: taskPriority,
          start_date: taskStartDate || null,
          due_date: taskDueDate ? new Date(taskDueDate).toISOString() : null,
          publish_at: taskPublishAt ? new Date(taskPublishAt).toISOString() : null,
          assignee_ids:
            selectedAssignees.length > 0 ? selectedAssignees : undefined,
          primary_assignee_id:
            selectedAssignees.length > 0 && primaryAssigneeId
              ? primaryAssigneeId
              : null,
        }),
      });

      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal membuat tugas dari template.");
        return;
      }

      const createdTaskId: string | undefined = json.data?.id;
      const checklists = parseTemplateChecklists(
        usingTemplate.default_checklists
      );

      if (createdTaskId && checklists.length > 0) {
        await Promise.all(
          checklists.map((itemTitle, index) =>
            fetch(`/api/tasks/${createdTaskId}/checklists`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: itemTitle, position: index }),
            })
          )
        );
      }

      setUsingTemplate(null);
      setCreatedTaskLink(
        createdTaskId ? { id: createdTaskId, title: taskTitle.trim() } : null
      );
      setSuccessMsg(
        `Tugas "${taskTitle.trim()}" berhasil dibuat dari template "${usingTemplate.name}".`
      );
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat membuat tugas dari template.");
    } finally {
      setBusy(false);
    }
  }

  const usingChecklists = usingTemplate
    ? parseTemplateChecklists(usingTemplate.default_checklists)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            DinarKR / Creative Operations
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Template Brief ({filtered.length})
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Katalog struktur brief standar DinarKR untuk mempercepat pembuatan tugas produksi beserta checklist bawaan.
          </p>
        </div>

        {isHeadOfMedia && (
          <div className="flex flex-wrap items-center gap-2">
            {missingStandardCount > 0 && !migrationPending && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedPresets}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {seeding
                  ? "Memuat preset..."
                  : `Simpan ${missingStandardCount} preset standar`}
              </button>
            )}
            <button
              type="button"
              disabled={migrationPending}
              onClick={openCreateModal}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <WorkspaceIcon name="plus" size={16} />
              <span>Buat template baru</span>
            </button>
          </div>
        )}
      </div>

      {/* Reference-style instructional banner */}
      <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-muted)]">
        Gunakan template untuk membuat tugas baru secara langsung. Pilih proyek, PIC, deadline produksi, dan jadwal tayang sesuai kebutuhan.
        {showingFallbackPresets && !migrationPending && (
          <span className="ml-1 font-semibold text-[var(--text-primary)]">
            Saat ini menampilkan 6 preset standar bawaan DinarKR.
          </span>
        )}
      </div>

      {migrationPending && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-4 text-xs text-[var(--status-warn-ink)]"
        >
          <p className="font-bold uppercase">Migrasi SQL 0014 Belum Dijalankan</p>
          <p className="mt-1">
            Enam preset standar DinarKR tetap dapat digunakan untuk membuat tugas atau disalin ke clipboard. Untuk menyimpan atau mengedit template kustom di database, jalankan{" "}
            <code>
              supabase/migrations/20261128001400_create_timeline_dependencies_and_brief_templates.sql
            </code>{" "}
            di Supabase SQL Editor.
          </p>
        </div>
      )}

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          <span>{successMsg}</span>
          {createdTaskLink && (
            <Link
              href={`/tasks/${createdTaskLink.id}`}
              className="inline-flex min-h-11 items-center rounded-[6px] border border-[var(--status-ok-ink)] px-3 text-xs font-bold underline underline-offset-2"
            >
              Buka detail tugas
            </Link>
          )}
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="grid gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:grid-cols-12">
        <div className="sm:col-span-7">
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
            placeholder="Cari nama template, kategori, atau kata kunci..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="field-control min-h-11"
          />
        </div>
        <div className="sm:col-span-5">
          <label
            htmlFor={catFilterId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Kategori
          </label>
          <select
            id={catFilterId}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="field-control min-h-11"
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

      {/* 2-Column Editorial Numbered Cards (matching reference) */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada template yang cocok"
          description="Ubah kata kunci pencarian atau pilih kategori lain."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((tpl, index) => {
            const checklistItems = parseTemplateChecklists(tpl.default_checklists);
            const previewLines = extractBriefPreviewLines(tpl.brief_body, 4);
            const cardNumber = String(index + 1).padStart(2, "0");
            const virtual = isVirtualPreset(tpl);

            return (
              <article
                key={tpl.id}
                className="flex flex-col justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  {/* Top row: gold/khaki icon + category on left, large tabular number on right */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[var(--bg-subtle)] text-[var(--brand-khaki)]">
                        <WorkspaceIcon name="templates" size={18} />
                      </span>
                      <span className="rounded-[4px] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-bold text-[var(--brand-khaki)]">
                        {tpl.category}
                      </span>
                      <TaskPriorityBadge priority={tpl.default_priority} />
                      {virtual && (
                        <span className="rounded-[4px] border border-[var(--border-default)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                          Preset bawaan
                        </span>
                      )}
                    </div>
                    <span
                      aria-hidden="true"
                      className="font-display text-3xl font-semibold leading-none tracking-tight text-[var(--border-strong)] tabular-nums select-none"
                    >
                      {cardNumber}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
                    {tpl.name}
                  </h2>

                  {/* 4 concise prompt lines matching reference anatomy */}
                  <ul className="mt-3 space-y-1.5 text-xs text-[var(--text-muted)]">
                    {previewLines.map((line, i) => (
                      <li key={i} className="truncate">
                        {line}
                      </li>
                    ))}
                  </ul>

                  {checklistItems.length > 0 && (
                    <p className="mt-3 text-[11px] font-semibold text-[var(--text-muted)]">
                      Termasuk {checklistItems.length} item checklist pelaksanaan bawaan
                    </p>
                  )}
                </div>

                {/* Action Footer */}
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border-default)] pt-4">
                  {isHeadOfMedia && (
                    <button
                      type="button"
                      onClick={() => openUseTemplateModal(tpl)}
                      className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
                    >
                      <span>Gunakan template</span>
                      <WorkspaceIcon name="plus" size={14} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyBrief(tpl)}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {copiedId === tpl.id ? "Tersalin" : "Salin brief"}
                  </button>

                  {isHeadOfMedia && !virtual && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(tpl)}
                        className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleArchiveTemplate(tpl)}
                        className="inline-flex h-11 cursor-pointer items-center rounded-[6px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)] disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Inline Create Task From Template Modal (no page jump, inspired by reference) */}
      <ModalDialog
        open={usingTemplate !== null}
        onClose={() => setUsingTemplate(null)}
        title={
          usingTemplate
            ? `Buat Tugas: ${usingTemplate.name}`
            : "Buat Tugas dari Template"
        }
        description="Struktur brief, prioritas, dan checklist default sudah terisi otomatis. Lengkapi proyek, judul tugas, PIC, dan jadwal."
      >
        {usingTemplate && (
          <form onSubmit={handleCreateTaskFromTemplate} className="space-y-4">
            {projects.length === 0 ? (
              <div className="rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-3.5 text-xs text-[var(--status-warn-ink)]">
                Belum ada proyek aktif. Buat proyek terlebih dahulu pada menu{" "}
                <Link href="/projects" className="font-bold underline">
                  Proyek &amp; Campaign
                </Link>
                .
              </div>
            ) : (
              <div>
                <label
                  htmlFor={taskProjectId}
                  className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Proyek terkait
                </label>
                <select
                  id={taskProjectId}
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="field-control min-h-11"
                >
                  <option value="">Pilih proyek...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor={taskTitleId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Judul output / kebutuhan
              </label>
              <input
                id={taskTitleId}
                type="text"
                required
                minLength={3}
                maxLength={200}
                placeholder={`Contoh: ${usingTemplate.name} - Batch 1`}
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="field-control min-h-11"
              />
            </div>

            <div>
              <label
                htmlFor={taskDescId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Kebutuhan / brief (terisi dari template)
              </label>
              <textarea
                id={taskDescId}
                rows={7}
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                className="field-control font-mono text-xs"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={taskPriorityId}
                  className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Prioritas
                </label>
                <select
                  id={taskPriorityId}
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as TaskPriority)
                  }
                  className="field-control min-h-11"
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={taskStartId}
                  className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Tanggal mulai
                </label>
                <input
                  id={taskStartId}
                  type="date"
                  value={taskStartDate}
                  onChange={(e) => setTaskStartDate(e.target.value)}
                  className="field-control min-h-11"
                />
              </div>

              <div>
                <label
                  htmlFor={taskDueId}
                  className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Deadline produksi
                </label>
                <input
                  id={taskDueId}
                  type="datetime-local"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="field-control min-h-11"
                />
              </div>

              <div>
                <label
                  htmlFor={taskPublishId}
                  className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Target tayang
                </label>
                <input
                  id={taskPublishId}
                  type="datetime-local"
                  value={taskPublishAt}
                  onChange={(e) => setTaskPublishAt(e.target.value)}
                  className="field-control min-h-11"
                />
              </div>
            </div>

            {creatives.length > 0 && (
              <fieldset className="space-y-2 rounded-[6px] border border-[var(--border-default)] p-3">
                <legend className="px-1 text-xs font-bold text-[var(--text-muted)] uppercase">
                  Tugaskan PIC (opsional, multi-PIC)
                </legend>
                <div className="space-y-1.5">
                  {creatives.map((member) => {
                    const checked = selectedAssignees.includes(member.id);
                    return (
                      <div
                        key={member.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAssignee(member.id)}
                            className="h-4 w-4 cursor-pointer"
                          />
                          <span className="font-medium text-[var(--text-primary)]">
                            {member.full_name}
                          </span>
                        </label>
                        {checked && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--brand-khaki)]">
                            <input
                              type="radio"
                              name="template-primary-assignee"
                              checked={primaryAssigneeId === member.id}
                              onChange={() => setPrimaryAssigneeId(member.id)}
                            />
                            <span>PIC Utama</span>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {usingChecklists.length > 0 && (
              <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  Checklist otomatis ditambahkan ({usingChecklists.length} item):
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                  {usingChecklists.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUsingTemplate(null)}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy || projects.length === 0}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Menyimpan..." : "Simpan tugas"}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Create / Edit Custom Template Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingTemplate ? "Ubah Template Brief" : "Buat Template Brief Baru"
        }
        description="Template aktif langsung tersedia untuk dipakai membuat tugas produksi beserta checklist otomatis."
      >
        <form onSubmit={handleSubmitTemplate} className="space-y-4">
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
              placeholder="Contoh: Brief Reels Pengumuman Event"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field-control min-h-11"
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
                className="field-control min-h-11"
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
                className="field-control min-h-11"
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
              maxLength={1500}
              placeholder="Contoh: Meningkatkan awareness program baru di Instagram"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="field-control min-h-11"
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
              maxLength={1500}
              placeholder="Contoh: Video vertikal 9:16, durasi 30-45 detik, subtitle bersih"
              value={outputSpecs}
              onChange={(e) => setOutputSpecs(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor={briefBodyId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Struktur brief (poin panduan)
            </label>
            <p className="mb-1.5 text-xs text-[var(--text-muted)]">
              Empat baris pertama akan tampil sebagai ringkasan cepat pada kartu katalog template.
            </p>
            <textarea
              id={briefBodyId}
              rows={6}
              required
              minLength={10}
              maxLength={8000}
              placeholder={
                "Tujuan dan audiens:\nPesan utama & copy final:\nUkuran dan format:\nReferensi visual & aset:"
              }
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
              Checklist default (1 item per baris)
            </label>
            <p className="mb-1.5 text-xs text-[var(--text-muted)]">
              Setiap baris otomatis menjadi checklist pada tugas yang dibuat dari template ini.
            </p>
            <textarea
              id={checklistsId}
              rows={4}
              placeholder={
                "Cek brief, ukuran, dan identitas visual\nSiapkan desain utama dan adaptasi format\nPeriksa ejaan, logo, dan hirarki informasi\nKirim final serta file kerja untuk QC"
              }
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
              Catatan referensi (opsional)
            </label>
            <input
              id={refNotesId}
              type="text"
              maxLength={2000}
              placeholder="Contoh: Gunakan folder brand kit resmi di Google Drive"
              value={referenceNotes}
              onChange={(e) => setReferenceNotes(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan template"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
