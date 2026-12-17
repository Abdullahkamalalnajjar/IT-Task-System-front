"use client";

import { AlarmClock, AlertTriangle, RefreshCw, UserPlus } from "lucide-react";
import { formatDate, formatRelative } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { AppNotification } from "@/lib/types";
import { cn } from "@/components/ui/core";

const icons = { Assigned: UserPlus, StatusChanged: RefreshCw, DueSoon: AlarmClock, Overdue: AlertTriangle };
const tones = {
  Assigned: "bg-info-soft text-info",
  StatusChanged: "bg-success-soft text-success",
  DueSoon: "bg-warning-soft text-warning",
  Overdue: "bg-danger-soft text-danger",
};

/** Where a notification leads: the list of its kind with the item opened. */
export function notificationHref(note: AppNotification): string | null {
  if (!note.workItemId) return null;
  return `${note.kind === "Ticket" ? "/tickets" : "/tasks"}?open=${note.workItemId}`;
}

export function useNotificationText() {
  const { t, lang } = useI18n();
  return (note: AppNotification): string => {
    const reference = note.reference ?? "";
    switch (note.type) {
      case "Assigned":
        return note.actorName ? t("notifications.Assigned", { actor: note.actorName, reference }) : t("notifications.AssignedSystem", { reference });
      case "StatusChanged":
        return t("notifications.StatusChanged", {
          actor: note.actorName ?? "—",
          reference,
          status: note.data ? t(`status.${note.data}`) : "",
        });
      case "DueSoon":
        return t("notifications.DueSoon", { reference, date: formatDate(note.data, lang) });
      case "Overdue":
        return t("notifications.Overdue", { reference, date: formatDate(note.data, lang) });
      default:
        return reference;
    }
  };
}

export function NotificationRow({ note, onOpen, action }: { note: AppNotification; onOpen: () => void; action?: React.ReactNode }) {
  const { lang } = useI18n();
  const text = useNotificationText();
  const Icon = icons[note.type] ?? RefreshCw;

  return (
    <div className={cn("flex items-start gap-3 border-b border-line px-3.5 py-3 last:border-b-0", !note.isRead && "bg-primary-soft/40")}>
      <span className={cn("mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg", tones[note.type] ?? tones.StatusChanged)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-start">
        <span className={cn("block text-sm", !note.isRead && "font-medium")}>{text(note)}</span>
        {note.title ? <span className="mt-0.5 block truncate text-xs text-muted">{note.title}</span> : null}
        <span className="mt-0.5 block text-[11px] text-muted">{formatRelative(note.createdUtc, lang)}</span>
      </button>
      {!note.isRead ? <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-primary" /> : null}
      {action}
    </div>
  );
}
