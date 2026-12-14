"use client";

import { useId, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { showWorkspaceToast } from "@/components/ui/workspace-toast";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { formatDate } from "@/lib/utils/format";
import {
  ASSET_CATEGORIES,
  MAX_ASSET_LINKS,
  type AssetCategory,
  type AssetLinkItem,
} from "@/features/assets/schemas/asset.schema";
import type { WorkspaceAssetItem } from "@/features/assets/services/asset.service";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type { ProjectRow } from "@/types/database.types";

interface AssetsManagerClientProps {
  initialAssets: WorkspaceAssetItem[];
  projects: Pick<ProjectRow, "id" | "name">[];
  currentUserId: string;
  isHeadOfMedia: boolean;
  canManageAssets: boolean;
  migrationPending: boolean;
}

const GENERAL_PROJECT_FILTER = "__general__";

function resolveDisplayLinks(asset: WorkspaceAssetItem): AssetLinkItem[] {
  if (Array.isArray(asset.links) && asset.links.length > 0) {
    return asset.links;
  }
  return asset.drive_url
    ? [{ label: "Buka Drive", url: asset.drive_url }]
    : [];
}

export function AssetsManagerClient({
  initialAssets,
  projects,
  currentUserId,
  isHeadOfMedia,
  canManageAssets,
  migrationPending,
}: AssetsManagerClientProps) {
  const router = useRouter();
  const searchId = useId();
  const categoryFilterId = useId();
  const projectFilterId = useId();
  const titleId = useId();
  const categoryId = useId();
  const projectIdInput = useId();
  const descriptionId = useId();

  const [assets, setAssets] = useState<WorkspaceAssetItem[]>(initialAssets);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<WorkspaceAssetItem | null>(
    null
  );
  const [deletingAsset, setDeletingAsset] = useState<WorkspaceAssetItem | null>(
    null
  );

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<AssetCategory>("Hasil Final");
  const [linkRows, setLinkRows] = useState<AssetLinkItem[]>([
    { label: "", url: "" },
  ]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = assets.filter((asset) => {
    const q = search.trim().toLowerCase();
    const displayLinks = resolveDisplayLinks(asset);
    const matchSearch =
      !q ||
      asset.title.toLowerCase().includes(q) ||
      asset.category.toLowerCase().includes(q) ||
      (asset.description?.toLowerCase().includes(q) ?? false) ||
      (asset.project?.name.toLowerCase().includes(q) ?? false) ||
      (asset.creator?.full_name.toLowerCase().includes(q) ?? false) ||
      displayLinks.some(
        (link) =>
          link.label.toLowerCase().includes(q) ||
          link.url.toLowerCase().includes(q)
      );
    const matchCategory =
      categoryFilter === "all" || asset.category === categoryFilter;
    const matchProject =
      projectFilter === "all" ||
      (projectFilter === GENERAL_PROJECT_FILTER
        ? !asset.project_id
        : asset.project_id === projectFilter);
    return matchSearch && matchCategory && matchProject;
  });

  const activeFilterCount =
    (categoryFilter !== "all" ? 1 : 0) + (projectFilter !== "all" ? 1 : 0);

  function resetFilters() {
    setSearch("");
    setCategoryFilter("all");
    setProjectFilter("all");
  }

  function openCreateModal() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingAsset(null);
    setTitle("");
    setCategory("Hasil Final");
    setLinkRows([{ label: "", url: "" }]);
    setSelectedProjectId("");
    setDescription("");
    setFormOpen(true);
  }

  function openEditModal(asset: WorkspaceAssetItem) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingAsset(asset);
    setTitle(asset.title);
    setCategory(
      (ASSET_CATEGORIES.includes(asset.category as AssetCategory)
        ? asset.category
        : "Umum") as AssetCategory
    );
    const existingLinks = resolveDisplayLinks(asset);
    setLinkRows(
      existingLinks.length > 0
        ? existingLinks.map((item) => ({
            label:
              item.label === "Link Drive" || item.label === "Buka Drive"
                ? ""
                : item.label,
            url: item.url,
          }))
        : [{ label: "", url: asset.drive_url }]
    );
    setSelectedProjectId(asset.project_id ?? "");
    setDescription(asset.description ?? "");
    setFormOpen(true);
  }

  function updateLinkRow(
    index: number,
    field: "label" | "url",
    value: string
  ) {
    setLinkRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  }

  function addLinkRow() {
    setLinkRows((prev) =>
      prev.length >= MAX_ASSET_LINKS ? prev : [...prev, { label: "", url: "" }]
    );
  }

  function removeLinkRow(index: number) {
    setLinkRows((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
    );
  }

  async function refreshAssets() {
    const res = await fetch("/api/assets?page=1&limit=100");
    if (res.ok) {
      const json = await res.json();
      setAssets(json.data ?? []);
    }
    router.refresh();
  }

  async function handleSaveAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanedLinks = linkRows
      .map((row) => ({
        label: row.label.trim(),
        url: row.url.trim(),
      }))
      .filter((row) => row.url.length > 0);

    if (cleanedLinks.length === 0) {
      setErrorMsg("Minimal satu tautan Google Drive atau link valid wajib diisi.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        category,
        drive_url: cleanedLinks[0].url,
        links: cleanedLinks,
        project_id: selectedProjectId || null,
        description: description.trim() || null,
      };

      const url = editingAsset
        ? `/api/assets/${editingAsset.id}`
        : "/api/assets";
      const method = editingAsset ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menyimpan data asset.");
        return;
      }

      const savedTitle = title.trim();
      const wasEditing = Boolean(editingAsset);
      setFormOpen(false);
      setEditingAsset(null);
      setSuccessMsg(
        wasEditing
          ? "Data asset berhasil diperbarui."
          : "Asset Drive baru berhasil ditambahkan."
      );
      showWorkspaceToast({
        title: wasEditing
          ? "Asset berhasil diperbarui"
          : "Asset Drive baru ditambahkan",
        description: savedTitle,
      });
      await refreshAssets();
    } catch {
      setErrorMsg("Koneksi terputus saat menyimpan asset.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingAsset) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch(`/api/assets/${deletingAsset.id}`, {
        method: "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menghapus asset.");
        return;
      }

      const deletedTitle = deletingAsset.title;
      setDeletingAsset(null);
      setSuccessMsg("Asset berhasil dihapus.");
      showWorkspaceToast({
        title: "Asset dihapus",
        description: deletedTitle,
        variant: "info",
      });
      await refreshAssets();
    } catch {
      setErrorMsg("Koneksi terputus saat menghapus asset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div
        style={{ "--stagger": 0 } as CSSProperties}
        className="pop-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Menu Extra · Repositori Link Drive
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Daftar Asset ({filtered.length})
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Daftar tautan Google Drive untuk brand kit, dokumentasi, footage, template desain, dan materi final tim. Satu asset dapat menyimpan banyak tautan sekaligus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!canManageAssets ? (
            <span className="inline-flex h-11 items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-muted)]">
              Mode monitoring (Hanya lihat)
            </span>
          ) : (
            <button
              type="button"
              disabled={migrationPending}
              onClick={openCreateModal}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-primary-ink)] shadow-[0_8px_20px_rgba(29,66,79,0.2)] hover:opacity-90 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <WorkspaceIcon name="plus" size={16} />
              <span>Tambah asset</span>
            </button>
          )}
        </div>
      </div>

      {migrationPending && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-4 text-xs text-[var(--status-warn-ink)]"
        >
          <p className="font-bold">Migrasi SQL 0021 belum dijalankan di Supabase</p>
          <p className="mt-1">
            Jalankan file migrasi SQL <code>0021</code> dan <code>0022</code> pada Supabase SQL Editor untuk mengaktifkan tabel <code>workspace_assets</code> dan fitur multi-link.
          </p>
        </div>
      )}

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      {/* Compact 1-bar search + collapsible Filter bar */}
      <div
        style={{ "--stagger": 1 } as CSSProperties}
        className="bento-card pop-in rounded-[18px] p-4"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <label htmlFor={searchId} className="visually-hidden">
              Cari asset
            </label>
            <input
              id={searchId}
              type="search"
              enterKeyHint="search"
              placeholder="Cari nama asset, kategori, proyek, pembuat, label link, atau catatan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen((prev) => !prev)}
              className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-[6px] border px-4 text-xs font-bold transition-colors ${
                filterOpen || activeFilterCount > 0
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {(activeFilterCount > 0 || search.trim().length > 0) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {filterOpen && (
          <div className="mt-3 grid gap-3 border-t border-[var(--border-default)] pt-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={categoryFilterId}
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Kategori
              </label>
              <select
                id={categoryFilterId}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="all">Semua kategori</option>
                {ASSET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={projectFilterId}
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Proyek terkait
              </label>
              <select
                id={projectFilterId}
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="all">Semua proyek</option>
                <option value={GENERAL_PROJECT_FILTER}>
                  Umum (tidak terikat proyek)
                </option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada asset yang cocok"
          description={
            assets.length === 0
              ? canManageAssets
                ? "Simpan tautan Google Drive pertama melalui tombol Tambah asset di kanan atas."
                : "Belum ada daftar asset yang ditambahkan oleh tim."
              : "Ubah kata kunci pencarian atau klik Reset untuk melihat seluruh asset."
          }
          action={
            assets.length === 0 && canManageAssets && !migrationPending ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)]"
              >
                Tambah asset pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabel daftar asset Google Drive"
          style={{ "--stagger": 2 } as CSSProperties}
          className="pop-in table-wrapper"
        >
          <table className="data-table">
            <caption className="visually-hidden">
              Daftar asset workspace yang disimpan dengan tautan Google Drive
            </caption>
            <thead>
              <tr>
                <th scope="col">Nama Asset</th>
                <th scope="col">Kategori</th>
                <th scope="col">Proyek</th>
                <th scope="col">Ditambahkan oleh</th>
                <th scope="col">Tautan Drive &amp; Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((asset) => {
                const canModifyRow =
                  canManageAssets &&
                  (isHeadOfMedia || asset.created_by === currentUserId);
                const displayLinks = resolveDisplayLinks(asset);

                return (
                  <tr key={asset.id}>
                    <th scope="row">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {asset.title}
                        </span>
                        {displayLinks.length > 1 && (
                          <span className="inline-flex rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            {displayLinks.length} link
                          </span>
                        )}
                      </div>
                      {asset.description && (
                        <p className="mt-0.5 line-clamp-2 max-w-md text-xs font-normal text-[var(--text-muted)]">
                          {asset.description}
                        </p>
                      )}
                    </th>
                    <td data-label="Kategori">
                      <span className="inline-flex rounded-[4px] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-khaki)]">
                        {asset.category}
                      </span>
                    </td>
                    <td data-label="Proyek">
                      <span className="text-xs text-[var(--text-muted)]">
                        {asset.project?.name ?? "Umum"}
                      </span>
                    </td>
                    <td data-label="Ditambahkan oleh">
                      <div className="inline-flex items-center gap-2">
                        <AvatarChip
                          name={asset.creator?.full_name ?? "Anggota"}
                          avatarUrl={asset.creator?.avatar_url}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {asset.creator?.full_name ?? "Anggota"}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {asset.creator?.role
                              ? `${ROLE_LABELS[asset.creator.role]} · `
                              : ""}
                            {formatDate(asset.created_at)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Tautan Drive & Aksi">
                      <div className="flex flex-wrap items-center gap-2">
                        {displayLinks.map((link, idx) => (
                          <a
                            key={`${asset.id}-link-${idx}`}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={link.url}
                            className="inline-flex min-h-10 max-w-[200px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--brand-primary)] hover:border-[var(--brand-primary)]"
                          >
                            <WorkspaceIcon
                              name="external"
                              size={13}
                              className="shrink-0"
                            />
                            <span className="truncate">
                              {displayLinks.length === 1 &&
                              link.label === "Link Drive"
                                ? "Buka Drive"
                                : link.label}
                            </span>
                          </a>
                        ))}

                        {canModifyRow && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(asset)}
                              className="inline-flex h-10 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                setDeletingAsset(asset);
                              }}
                              className="inline-flex h-10 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-2.5 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)]"
                            >
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Asset Modal */}
      <ModalDialog
        open={formOpen && canManageAssets}
        onClose={() => setFormOpen(false)}
        title={editingAsset ? "Edit Asset Drive" : "Tambah Asset Baru"}
        description="Simpan satu atau lebih tautan folder/file Google Drive agar mudah diakses seluruh tim termasuk Marketing."
      >
        <form onSubmit={handleSaveAsset} className="space-y-4">
          {errorMsg && <ErrorBanner message={errorMsg} />}

          <div>
            <label
              htmlFor={titleId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Nama asset
            </label>
            <input
              id={titleId}
              name="title"
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="Contoh: Brand Kit Resmi 2026 atau Folder Footage Event"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
                className="field-control min-h-11"
              >
                {ASSET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={projectIdInput}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Proyek terkait (opsional)
              </label>
              <select
                id={projectIdInput}
                name="project_id"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="">Umum (tidak terikat proyek)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                Daftar tautan Google Drive ({linkRows.length}/{MAX_ASSET_LINKS})
              </span>
              {linkRows.length < MAX_ASSET_LINKS && (
                <button
                  type="button"
                  onClick={addLinkRow}
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                >
                  <WorkspaceIcon name="plus" size={13} />
                  <span>Tambah link</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {linkRows.map((row, idx) => (
                <div
                  key={`asset-link-input-${idx}`}
                  className="grid gap-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-4">
                    <label
                      htmlFor={`asset-link-label-${idx}`}
                      className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]"
                    >
                      Label (opsional)
                    </label>
                    <input
                      id={`asset-link-label-${idx}`}
                      type="text"
                      maxLength={100}
                      placeholder={
                        idx === 0 ? "Contoh: Folder Utama" : `Link ${idx + 1}`
                      }
                      value={row.label}
                      onChange={(e) =>
                        updateLinkRow(idx, "label", e.target.value)
                      }
                      className="field-control min-h-11 bg-[var(--bg-surface)]"
                    />
                  </div>
                  <div
                    className={
                      linkRows.length > 1 ? "sm:col-span-6" : "sm:col-span-8"
                    }
                  >
                    <label
                      htmlFor={`asset-link-url-${idx}`}
                      className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]"
                    >
                      URL Google Drive / Link {idx + 1}
                    </label>
                    <input
                      id={`asset-link-url-${idx}`}
                      type="url"
                      required={idx === 0}
                      placeholder="https://drive.google.com/drive/folders/..."
                      value={row.url}
                      onChange={(e) =>
                        updateLinkRow(idx, "url", e.target.value)
                      }
                      className="field-control min-h-11 bg-[var(--bg-surface)]"
                    />
                  </div>
                  {linkRows.length > 1 && (
                    <div className="flex items-end sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => removeLinkRow(idx)}
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)]"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor={descriptionId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Catatan / isi folder (opsional)
            </label>
            <textarea
              id={descriptionId}
              name="description"
              rows={3}
              maxLength={2000}
              placeholder="Format file, versi terbaru, atau petunjuk penggunaan asset..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? "Menyimpan..."
                : editingAsset
                  ? "Simpan perubahan"
                  : "Simpan asset"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Asset Confirmation Modal */}
      <ModalDialog
        open={Boolean(deletingAsset) && canManageAssets}
        onClose={() => setDeletingAsset(null)}
        title="Hapus Asset"
        description="Tautan Google Drive ini akan dihapus dari daftar Asset workspace. File asli di Google Drive Anda tidak ikut terhapus."
      >
        <div className="space-y-4">
          {deletingAsset && (
            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-sm">
              <p className="font-bold text-[var(--text-primary)]">
                {deletingAsset.title}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Kategori: {deletingAsset.category}
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletingAsset(null)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmDelete}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-danger-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Menghapus..." : "Ya, hapus asset"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
