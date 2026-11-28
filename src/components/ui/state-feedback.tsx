import type { ReactNode } from "react";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({
  title = "Gagal memuat data",
  message,
  onRetry,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-[8px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] p-4 text-[var(--status-danger-ink)] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <WorkspaceIcon name="alert" size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-xs">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--status-danger-ink)] px-3.5 text-xs font-semibold hover:bg-[var(--bg-surface)]"
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}
