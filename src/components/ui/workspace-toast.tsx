"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

export type WorkspaceToastVariant = "success" | "info" | "error";

export interface WorkspaceToastInput {
  title: string;
  description?: string;
  variant?: WorkspaceToastVariant;
}

interface ToastRecord extends WorkspaceToastInput {
  id: string;
  variant: WorkspaceToastVariant;
  closing?: boolean;
}

const TOAST_EVENT_NAME = "dinarkr-workspace-toast";
const AUTO_DISMISS_MS = 4200;

export function showWorkspaceToast(input: WorkspaceToastInput): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<WorkspaceToastInput>(TOAST_EVENT_NAME, {
      detail: input,
    })
  );
}

function isAnyModalDialogOpen(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector("dialog[open]"));
}

/**
 * Accessible floating glass toast feedback region following modern-web-guidance
 * `persistent-toast-notifications` and `animate-element-entry-exit`:
 * - Queues notifications while a modal `<dialog>` is open so nothing is missed behind an inert backdrop.
 * - Announces visible text via feature-detected `ariaNotify()` with a pre-populated polite live-region fallback.
 * - Pauses auto-dismissal while hovered or keyboard-focused, and restores focus cleanly on manual dismiss.
 */
export function WorkspaceToastRegion() {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const pendingQueueRef = useRef<ToastRecord[]>([]);
  const regionRef = useRef<HTMLDivElement>(null);
  const toastNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const pausedIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const lastFocusedOutsideRef = useRef<HTMLElement | null>(null);

  const announceText = useCallback((record: ToastRecord) => {
    const message = record.description
      ? `${record.title}. ${record.description}`
      : record.title;

    const docWithAriaNotify = document as Document & {
      ariaNotify?: (announcement: string) => void;
    };
    if (typeof docWithAriaNotify.ariaNotify === "function") {
      docWithAriaNotify.ariaNotify(message);
    } else {
      setLiveAnnouncement(message);
    }
  }, []);

  const dismissToast = useCallback((id: string, restoreFocus = false) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    pausedIdsRef.current.delete(id);

    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, closing: true } : item))
    );

    const node = toastNodesRef.current.get(id);
    const finishRemoval = () => {
      setToasts((prev) => {
        const remaining = prev.filter((item) => item.id !== id);
        if (restoreFocus) {
          queueMicrotask(() => {
            const nextToast = remaining[0];
            const nextNode = nextToast
              ? toastNodesRef.current.get(nextToast.id)
              : null;
            const nextCloseBtn =
              nextNode?.querySelector<HTMLButtonElement>("button");
            if (nextCloseBtn) {
              nextCloseBtn.focus();
            } else if (
              lastFocusedOutsideRef.current &&
              document.contains(lastFocusedOutsideRef.current)
            ) {
              lastFocusedOutsideRef.current.focus();
            }
          });
        }
        return remaining;
      });
    };

    if (!node) {
      finishRemoval();
      return;
    }

    node.setAttribute("data-closing", "");
    const animations = node.getAnimations();
    if (animations.length === 0) {
      finishRemoval();
      return;
    }

    void Promise.race([
      Promise.allSettled(animations.map((anim) => anim.finished)),
      new Promise((resolve) => setTimeout(resolve, 320)),
    ]).then(finishRemoval);
  }, []);

  const scheduleAutoDismiss = useCallback(
    (id: string) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      if (pausedIdsRef.current.has(id)) return;

      const timer = setTimeout(() => {
        if (pausedIdsRef.current.has(id)) return;
        dismissToast(id, false);
      }, AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const pushVisibleToast = useCallback(
    (record: ToastRecord) => {
      setToasts((prev) => [...prev.slice(-2), record]);
      announceText(record);
      scheduleAutoDismiss(record.id);
    },
    [announceText, scheduleAutoDismiss]
  );

  const flushPendingIfNoModal = useCallback(() => {
    if (isAnyModalDialogOpen() || pendingQueueRef.current.length === 0) return;
    const queued = pendingQueueRef.current.splice(0);
    for (const item of queued) {
      pushVisibleToast(item);
    }
  }, [pushVisibleToast]);

  useEffect(() => {
    function handleToastEvent(event: Event) {
      const custom = event as CustomEvent<WorkspaceToastInput>;
      if (!custom.detail?.title) return;

      if (
        document.activeElement instanceof HTMLElement &&
        !regionRef.current?.contains(document.activeElement)
      ) {
        lastFocusedOutsideRef.current = document.activeElement;
      }

      const record: ToastRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: custom.detail.title,
        description: custom.detail.description,
        variant: custom.detail.variant ?? "success",
      };

      if (isAnyModalDialogOpen()) {
        pendingQueueRef.current.push(record);
      } else {
        pushVisibleToast(record);
      }
    }

    window.addEventListener(TOAST_EVENT_NAME, handleToastEvent);

    const observer = new MutationObserver(() => {
      flushPendingIfNoModal();
    });
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });

    const timersMap = timersRef.current;
    return () => {
      window.removeEventListener(TOAST_EVENT_NAME, handleToastEvent);
      observer.disconnect();
      for (const timer of timersMap.values()) {
        clearTimeout(timer);
      }
      timersMap.clear();
    };
  }, [flushPendingIfNoModal, pushVisibleToast]);

  function pauseToast(id: string) {
    pausedIdsRef.current.add(id);
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }

  function resumeToast(id: string, container: HTMLDivElement | null) {
    if (
      container &&
      document.activeElement &&
      container.contains(document.activeElement)
    ) {
      return;
    }
    pausedIdsRef.current.delete(id);
    scheduleAutoDismiss(id);
  }

  return (
    <>
      {/* Pre-populated screen reader announcement fallback when ariaNotify() is unavailable */}
      <div className="visually-hidden">
        {liveAnnouncement ? <p>Pengumuman status workspace</p> : null}
        <div aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
      </div>

      <div
        ref={regionRef}
        role="region"
        aria-label="Notifikasi aksi workspace"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(23rem,calc(100vw-2rem))] flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        {toasts.map((toast) => {
          const iconBg =
            toast.variant === "error"
              ? "bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]"
              : toast.variant === "info"
                ? "bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                : "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]";
          const iconName =
            toast.variant === "error"
              ? "alert"
              : toast.variant === "info"
                ? "refresh"
                : "check";

          return (
            <div
              key={toast.id}
              ref={(el) => {
                if (el) {
                  toastNodesRef.current.set(toast.id, el);
                } else {
                  toastNodesRef.current.delete(toast.id);
                }
              }}
              data-closing={toast.closing ? "" : undefined}
              onMouseEnter={() => pauseToast(toast.id)}
              onMouseLeave={(e) => resumeToast(toast.id, e.currentTarget)}
              onFocusCapture={() => pauseToast(toast.id)}
              onBlurCapture={(e) => {
                const current = e.currentTarget;
                const nextFocused = e.relatedTarget as Node | null;
                if (!nextFocused || !current.contains(nextFocused)) {
                  pausedIdsRef.current.delete(toast.id);
                  scheduleAutoDismiss(toast.id);
                }
              }}
              className="workspace-toast-pill pointer-events-auto flex items-start gap-3 rounded-[18px] px-3.5 py-3 text-[var(--text-primary)]"
            >
              <span
                className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconBg}`}
              >
                <WorkspaceIcon name={iconName} size={15} />
              </span>

              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-xs leading-snug font-bold text-[var(--text-primary)] sm:text-[13px]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-snug text-[var(--text-muted)]">
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const hadFocus = Boolean(
                    toastNodesRef.current
                      .get(toast.id)
                      ?.contains(document.activeElement)
                  );
                  dismissToast(toast.id, hadFocus);
                }}
                aria-label={`Tutup pesan: ${toast.title}`}
                className="-my-1 -mr-1 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <WorkspaceIcon name="close" size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
