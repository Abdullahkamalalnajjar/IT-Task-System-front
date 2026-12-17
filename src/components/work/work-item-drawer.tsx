"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CheckCircle2, Download, Paperclip, Pencil, Play, Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { api } from "@/lib/api";
import { formatBytes, formatDate, formatDateTime, localName } from "@/lib/format";
import { useApi, useCanCreate } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { Attachment, HistoryEntry, WorkItemDetail, WorkKind, WorkStatus } from "@/lib/types";
import { Button, EmptyState, ErrorState, IconButton, LoadingRows } from "@/components/ui/core";
import { ConfirmDialog, Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { PriorityBadge, StatusBadge } from "./badges";
import { useRefreshWork } from "./use-refresh-work";
import { acceptedFiles, WorkItemForm } from "./work-item-form";
import { locationText } from "./work-table";

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm">{children}</dd>
    </div>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">{children}</h3>
      {action}
    </div>
  );
}

function useHistoryText() {
  const { t, lang } = useI18n();
  const status = (value: string | null) => (value ? t(`status.${value}`) : "—");
  const priority = (value: string | null) => (value ? t(`priority.${value}`) : "—");
  const due = (value: string | null) => (value ? formatDate(value, lang) : t("work.noDue"));

  return (entry: HistoryEntry): string => {
    switch (entry.field) {
      case "Created":
        return t("work.historyCreated", { value: status(entry.newValue) });
      case "Status":
        return t("work.historyStatus", { old: status(entry.oldValue), new: status(entry.newValue) });
      case "Assignment":
        if (entry.oldValue && entry.newValue) return t("work.historyReassigned", { old: entry.oldValue, new: entry.newValue });
        if (entry.newValue) return t("work.historyAssigned", { new: entry.newValue });
        return t("work.historyUnassigned", { old: entry.oldValue ?? "—" });
      case "Priority":
        return t("work.historyPriority", { old: priority(entry.oldValue), new: priority(entry.newValue) });
      case "DueDate":
        return t("work.historyDue", { old: due(entry.oldValue), new: due(entry.newValue) });
      case "Edited":
        return t("work.historyEdited", { value: entry.newValue ?? "" });
      case "Deleted":
        return t("work.historyDeleted");
      default:
        return entry.field;
    }
  };
}

/** The full record of one task or ticket, with the actions the viewer is allowed to take. */
export function WorkItemDrawer({ kind, id, onClose }: { kind: WorkKind; id: number; onClose: () => void }) {
  const { t, lang, errorText } = useI18n();
  const toast = useToast();
  const refresh = useRefreshWork();
  const canCreate = useCanCreate();
  const historyText = useHistoryText();
  const plural = kind === "Ticket" ? "tickets" : "tasks";
  const { data: item, error, isLoading, mutate } = useApi<WorkItemDetail>(`/${plural}/${id}`);

  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [removing, setRemoving] = useState<Attachment | null>(null);
  const [busy, setBusy] = useState<WorkStatus | "upload" | null>(null);

  const changeStatus = async (status: WorkStatus) => {
    if (busy) return;
    setBusy(status);
    try {
      await api.patch(`/${plural}/${id}/status`, { status });
      toast.success(t("work.statusChanged"));
      await refresh();
    } catch (failure) {
      toast.failure(failure);
    } finally {
      setBusy(null);
    }
  };

  const upload = async (list: FileList | null) => {
    if (!list || busy) return;
    setBusy("upload");
    for (const file of Array.from(list)) {
      const form = new FormData();
      form.append("file", file);
      try {
        await api.upload(`/${plural}/${id}/attachments`, form);
      } catch (failure) {
        toast.error(t("work.fileFailed", { name: file.name, reason: errorText(failure) }));
      }
    }
    if (fileInput.current) fileInput.current.value = "";
    await mutate();
    setBusy(null);
  };

  const remove = async () => {
    try {
      await api.delete(`/${plural}/${id}`);
      toast.success(t("common.deleted"));
      await refresh();
      onClose();
    } catch (failure) {
      toast.failure(failure);
    }
  };

  const removeAttachment = async () => {
    if (!removing) return;
    try {
      await api.delete(`/attachments/${removing.id}`);
      await mutate();
    } catch (failure) {
      toast.failure(failure);
    }
  };

  const statusActions: { status: WorkStatus; label: string; icon: typeof Play; primary?: boolean }[] = !item?.canChangeStatus
    ? []
    : item.status === "Pending"
      ? [
          { status: "InProgress", label: t("work.start"), icon: Play, primary: true },
          { status: "Completed", label: t("work.complete"), icon: CheckCircle2 },
        ]
      : item.status === "InProgress"
        ? [
            { status: "Completed", label: t("work.complete"), icon: CheckCircle2, primary: true },
            { status: "Pending", label: t("work.backToPending"), icon: Undo2 },
          ]
        : [{ status: "InProgress", label: t("work.reopen"), icon: RotateCcw }];

  return (
    <>
      <Dialog open onClose={onClose} title={item ? `${item.reference} · ${t(`kind.${kind}`)}` : t(`kind.${kind}`)} variant="drawer">
        {error ? (
          <ErrorState error={error} onRetry={() => void mutate()} />
        ) : isLoading || !item ? (
          <LoadingRows rows={8} />
        ) : (
          <div>
            <h3 className="text-lg font-semibold leading-snug">{item.name}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={item.status} overdue={item.isOverdue} />
              <PriorityBadge priority={item.priority} />
            </div>

            {statusActions.length > 0 || item.canEdit || item.canDelete ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {statusActions.map((action) => (
                  <Button
                    key={action.status}
                    size="sm"
                    variant={action.primary ? "primary" : "secondary"}
                    icon={action.icon}
                    loading={busy === action.status}
                    disabled={busy !== null}
                    onClick={() => void changeStatus(action.status)}
                  >
                    {action.label}
                  </Button>
                ))}
                {item.canEdit ? (
                  <Button size="sm" icon={Pencil} onClick={() => setEditing(true)}>
                    {t("common.edit")}
                  </Button>
                ) : null}
                {item.canDelete ? (
                  <Button size="sm" variant="ghost" icon={Trash2} className="text-danger!" onClick={() => setConfirmDelete(true)}>
                    {t("common.delete")}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {item.description ? <p className="mt-4 whitespace-pre-wrap break-words rounded-lg bg-surface-2 p-3 text-sm">{item.description}</p> : null}

            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
              <DetailRow label={t("work.type")}>{localName(lang, item.typeName, item.typeNameAr)}</DetailRow>
              <DetailRow label={t("work.location")}>{locationText(item, lang)}</DetailRow>
              <DetailRow label={t("work.date")}>{formatDate(item.date, lang)}</DetailRow>
              <DetailRow label={t("work.dueDate")}>
                <span className={item.isOverdue ? "font-medium text-danger" : undefined}>{formatDate(item.dueDate, lang)}</span>
              </DetailRow>
              <DetailRow label={t("work.assignedTo")}>
                {item.assignedToName ?? <span className="text-muted">{t("common.unassigned")}</span>}
              </DetailRow>
              <DetailRow label={t("work.source")}>
                {item.sourceName ? [localName(lang, item.sourceName, item.sourceNameAr), item.sourceDetail].filter(Boolean).join(" · ") : (item.sourceDetail ?? "—")}
              </DetailRow>
              <DetailRow label={t("work.createdBy")}>{item.createdByName ?? "—"}</DetailRow>
              <DetailRow label={t("work.created")}>{formatDateTime(item.createdUtc, lang)}</DetailRow>
              {item.assignedAtUtc ? <DetailRow label={t("work.assignedAt")}>{formatDateTime(item.assignedAtUtc, lang)}</DetailRow> : null}
              {item.startedAtUtc ? <DetailRow label={t("work.started")}>{formatDateTime(item.startedAtUtc, lang)}</DetailRow> : null}
              {item.completedAtUtc ? <DetailRow label={t("work.completed")}>{formatDateTime(item.completedAtUtc, lang)}</DetailRow> : null}
              {item.ticket ? (
                <DetailRow label={t("work.fromTicket")}>
                  <Link href={`/tickets?open=${item.ticket.id}`} className="font-medium text-primary hover:underline">
                    <span dir="ltr">{item.ticket.reference}</span> · {item.ticket.name}
                  </Link>
                </DetailRow>
              ) : null}
            </dl>

            {item.overrideReason ? (
              <p className="mt-4 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
                <span className="font-medium">{t("work.overrideRecorded")}:</span> {item.overrideReason}
              </p>
            ) : null}

            {kind === "Ticket" ? (
              <>
                <SectionTitle
                  action={
                    canCreate ? (
                      <Button size="sm" icon={Plus} onClick={() => setAddingTask(true)}>
                        {t("work.addLinkedTask")}
                      </Button>
                    ) : null
                  }
                >
                  {t("work.linkedTasks")}
                </SectionTitle>
                {item.linkedTasks.length === 0 ? (
                  <p className="text-sm text-muted">{t("work.noLinkedTasks")}</p>
                ) : (
                  <ul className="divide-y divide-line rounded-lg border border-line">
                    {item.linkedTasks.map((task) => (
                      <li key={task.id}>
                        <Link href={`/tasks?open=${task.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-surface-2">
                          <span className="min-w-0">
                            <span className="block font-mono text-[11px] text-muted" dir="ltr">
                              {task.reference}
                            </span>
                            <span className="block truncate text-sm font-medium">{task.name}</span>
                            <span className="block truncate text-xs text-muted">{task.assignedToName ?? t("common.unassigned")}</span>
                          </span>
                          <StatusBadge status={task.status} overdue={task.isOverdue} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}

            <SectionTitle
              action={
                item.canEdit ? (
                  <>
                    <input ref={fileInput} type="file" multiple accept={acceptedFiles} className="sr-only" onChange={(event) => void upload(event.target.files)} />
                    <Button size="sm" icon={Paperclip} loading={busy === "upload"} disabled={busy !== null} onClick={() => fileInput.current?.click()}>
                      {busy === "upload" ? t("work.uploading") : t("work.upload")}
                    </Button>
                  </>
                ) : null
              }
            >
              {t("work.attachments")}
            </SectionTitle>
            {item.attachments.length === 0 ? (
              <p className="text-sm text-muted">{t("work.noAttachments")}</p>
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {item.attachments.map((file) => (
                  <li key={file.id} className="flex items-center gap-2 px-3 py-2">
                    <Paperclip className="size-4 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{file.fileName}</span>
                      <span className="block truncate text-[11px] text-muted">
                        {[formatBytes(file.sizeBytes), file.uploadedByName, formatDateTime(file.createdUtc, lang)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <IconButton
                      label={`${t("common.open")}: ${file.fileName}`}
                      icon={Download}
                      onClick={() => void api.download(`/attachments/${file.id}`, file.fileName).catch(toast.failure)}
                    />
                    {item.canEdit ? <IconButton label={`${t("work.removeFile")}: ${file.fileName}`} icon={Trash2} onClick={() => setRemoving(file)} /> : null}
                  </li>
                ))}
              </ul>
            )}

            <SectionTitle>{t("work.history")}</SectionTitle>
            {item.history.length === 0 ? (
              <EmptyState />
            ) : (
              <ol className="relative space-y-4 border-s border-line ps-4">
                {item.history.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span aria-hidden className="absolute -start-[21px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-primary" />
                    <p className="text-sm">{historyText(entry)}</p>
                    {entry.note ? <p className="mt-0.5 break-words text-xs text-muted">“{entry.note}”</p> : null}
                    <p className="mt-0.5 text-[11px] text-muted">
                      {[entry.changedByName, formatDateTime(entry.changedAtUtc, lang)].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Dialog>

      {editing && item ? <WorkItemForm kind={kind} item={item} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} /> : null}
      {addingTask && item ? (
        <WorkItemForm kind="Task" ticket={{ id: item.id, reference: item.reference }} onClose={() => setAddingTask(false)} onSaved={() => setAddingTask(false)} />
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        danger
        title={t("work.deleteTitle", { reference: item?.reference ?? "" })}
        message={t("work.deleteHint")}
        confirmLabel={t("common.delete")}
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        open={removing !== null}
        danger
        title={`${t("work.removeFile")}?`}
        message={removing?.fileName}
        confirmLabel={t("common.delete")}
        onConfirm={removeAttachment}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
