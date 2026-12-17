"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button, cn, IconButton } from "./core";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** "drawer" slides in from the trailing edge and fills the height. */
  variant?: "modal" | "drawer";
  size?: "sm" | "md" | "lg";
}

const sizes = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl" };

/**
 * Built on the native dialog element: the browser provides the focus trap, Escape to close,
 * and stacking of one dialog over another.
 */
export function Dialog({ open, onClose, title, children, footer, variant = "modal", size = "md" }: DialogProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "m-0 max-h-none max-w-none bg-transparent p-0 text-fg backdrop:bg-black/45 backdrop:backdrop-blur-[2px] open:flex",
        variant === "drawer"
          ? "fixed inset-y-0 end-0 start-auto h-dvh w-full sm:w-[34rem]"
          : "fixed inset-0 size-full items-end justify-center p-0 sm:items-center sm:p-4",
      )}
    >
      <div
        className={cn(
          "flex w-full flex-col bg-surface shadow-card",
          variant === "drawer"
            ? "h-full animate-slide border-s border-line"
            : cn("max-h-[92dvh] animate-rise rounded-t-2xl border border-line sm:rounded-2xl", sizes[size]),
        )}
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="min-w-0 truncate text-base font-semibold">{title}</h2>
          <IconButton label={t("common.close")} icon={X} onClick={onClose} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

/** Asks before a sensitive action and stays open, busy, until the action finishes. */
export function ConfirmDialog({ open, title, message, confirmLabel, danger, onConfirm, onClose }: ConfirmProps) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={confirm}>
            {confirmLabel ?? t("common.confirm")}
          </Button>
        </>
      }
    >
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </Dialog>
  );
}
