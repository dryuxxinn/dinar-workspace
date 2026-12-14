"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { closeTopLayerDialog } from "@/lib/utils/top-layer-exit";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}

/**
 * Native <dialog> modal following modern-web-guidance `dialog`,
 * `light-dismiss-a-dialog`, `prevent-page-scroll-under-modal-dialog`,
 * and `animate-to-from-top-layer`.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  description,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.removeAttribute("data-closing");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      void closeTopLayerDialog(dialog);
    }
  }, [open]);

  // Route Escape / native cancel through animated exit helper
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onCancel = (event: Event) => {
      event.preventDefault();
      void closeTopLayerDialog(dialog);
    };

    dialog.addEventListener("cancel", onCancel);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
    };
  }, []);

  // Fallback light-dismiss for browsers without native `closedby="any"` (Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        void closeTopLayerDialog(dialog);
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  function handleClose() {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={handleClose}
      className="workspace-dialog"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--border-default)] px-5 py-4">
        <div>
          <h2
            id={titleId}
            className="font-display text-xl font-semibold tracking-wide text-[var(--text-primary)] uppercase"
          >
            {title}
          </h2>
          {description && (
            <p id={descId} className="mt-1 text-xs text-[var(--text-muted)]">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void closeTopLayerDialog(dialogRef.current)}
          aria-label="Tutup dialog"
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <WorkspaceIcon name="close" size={16} />
        </button>
      </div>
      <div className="overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  );
}
