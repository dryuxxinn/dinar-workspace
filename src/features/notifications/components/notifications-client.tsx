"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/utils/format";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import type { NotificationRow } from "@/types/database.types";

interface NotificationsClientProps {
  initialNotifications: NotificationRow[];
}

export function NotificationsClient({
  initialNotifications,
}: NotificationsClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationRow[]>(initialNotifications);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visible =
    filter === "unread" ? items.filter((n) => !n.is_read) : items;
  const unreadCount = items.filter((n) => !n.is_read).length;

  async function markOneRead(id: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/notifications/${id}/read`, {
      method: "PATCH",
    });
    if (!res.ok) {
      setErrorMsg("Gagal menandai notifikasi telah dibaca.");
      return;
    }
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
    );
    router.refresh();
  }

  async function markAllRead() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      if (!res.ok) {
        setErrorMsg("Gagal memperbarui status notifikasi.");
        return;
      }
      setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Pusat Notifikasi
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Notifikasi Workspace ({unreadCount} belum dibaca)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Pembaruan penugasan baru, permintaan revisi, keputusan QC, dan penyelesaian tugas.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={markAllRead}
            className="inline-flex h-11 shrink-0 items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
          >
            {busy ? "Memperbarui..." : "Tandai semua dibaca"}
          </button>
        )}
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} />}

      <div role="tablist" aria-label="Filter notifikasi" className="flex gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          onClick={() => setFilter("all")}
          className={`inline-flex h-10 items-center rounded-[6px] px-3.5 text-xs font-bold ${
            filter === "all"
              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
              : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          }`}
        >
          Semua ({items.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "unread"}
          onClick={() => setFilter("unread")}
          className={`inline-flex h-10 items-center rounded-[6px] px-3.5 text-xs font-bold ${
            filter === "unread"
              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
              : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          }`}
        >
          Belum dibaca ({unreadCount})
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Tidak ada notifikasi"
          description={
            filter === "unread"
              ? "Semua notifikasi Anda sudah ditandai terbaca."
              : "Notifikasi akan masuk secara otomatis ketika ada penugasan baru atau pembaruan QC."
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {visible.map((notif) => (
            <li
              key={notif.id}
              className={`flex flex-col gap-3 rounded-[8px] border p-4 sm:flex-row sm:items-center sm:justify-between ${
                notif.is_read
                  ? "border-[var(--border-default)] bg-[var(--bg-surface)]"
                  : "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!notif.is_read && (
                    <span
                      aria-label="Belum dibaca"
                      className="h-2 w-2 rounded-full bg-[var(--brand-primary)]"
                    />
                  )}
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {notif.title}
                  </h2>
                </div>
                <p className="text-sm text-[var(--text-primary)]">
                  {notif.message}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDateTime(notif.created_at)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {notif.reference_type === "task" && notif.reference_id && (
                  <Link
                    href={`/tasks/${notif.reference_id}`}
                    className="inline-flex h-10 items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                  >
                    Buka tugas
                  </Link>
                )}
                {!notif.is_read && (
                  <button
                    type="button"
                    onClick={() => markOneRead(notif.id)}
                    className="inline-flex h-10 items-center rounded-[6px] bg-[var(--brand-primary)] px-3 text-xs font-bold text-[var(--brand-primary-ink)]"
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
