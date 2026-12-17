"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Paperclip, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatBytes, localName, todayIso } from "@/lib/format";
import { useAssignees, useLookups } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { SaveWorkItem, WorkItemDetail, WorkKind, WorkPriority, WorkStatus } from "@/lib/types";
import { Button } from "@/components/ui/core";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useRefreshWork } from "./use-refresh-work";

export const acceptedFiles = ".png,.jpg,.jpeg,.gif,.webp,.pdf,.docx,.xlsx,.txt,.csv";
const maxFileBytes = 10 * 1024 * 1024;

interface Props {
  kind: WorkKind;
  /** The item being edited; absent when creating. */
  item?: WorkItemDetail;
  /** When creating a task from a ticket. */
  ticket?: { id: number; reference: string };
  onClose: () => void;
  onSaved: (item: WorkItemDetail) => void;
}

/** Create or edit a task or ticket. Mount it only while it is open: its state starts from the props. */
export function WorkItemForm({ kind, item, ticket, onClose, onSaved }: Props) {
  const { t, lang, errorText } = useI18n();
  const { user, isManager } = useAuth();
  const toast = useToast();
  const refresh = useRefreshWork();
  const lookups = useLookups();
  const { data: assignees } = useAssignees();
  const fileInput = useRef<HTMLInputElement>(null);

  const editing = Boolean(item);
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [typeId, setTypeId] = useState(item ? String(item.typeId) : "");
  const [locationId, setLocationId] = useState(item ? String(item.locationId) : "");
  const [areaId, setAreaId] = useState(item?.areaId ? String(item.areaId) : "");
  const [date, setDate] = useState(item?.date ?? todayIso());
  const [dueDate, setDueDate] = useState(item?.dueDate ?? "");
  const [status, setStatus] = useState<WorkStatus>(item?.status ?? "Pending");
  const [priority, setPriority] = useState<WorkPriority>(item?.priority ?? "Normal");
  // Employees always work for themselves; a manager starts with nobody chosen.
  const [assignedToId, setAssignedToId] = useState(item ? (item.assignedToId ?? "") : isManager ? "" : (user?.id ?? ""));
  const [sourceId, setSourceId] = useState(item?.sourceId ? String(item.sourceId) : "");
  const [sourceDetail, setSourceDetail] = useState(item?.sourceDetail ?? "");
  const [overrideReason, setOverrideReason] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const location = lookups.locations.find((entry) => String(entry.id) === locationId);
  const areas = location?.areas ?? [];
  const assignee = assignees?.find((entry) => entry.id === assignedToId);
  // The server checks capacity only when the work moves to someone new and is still open.
  const assigneeChanged = assignedToId !== (item?.assignedToId ?? "");
  const checksCapacity = isManager && assigneeChanged && Boolean(assignee) && status !== "Completed";
  const needsReason = checksCapacity && (assignee?.availability === "AtCapacity" || assignee?.availability === "Unavailable");
  const dueBeforeDate = Boolean(dueDate) && dueDate < date;

  const missing = {
    name: !name.trim(),
    type: !typeId,
    location: !locationId,
    date: !date,
    reason: needsReason && !overrideReason.trim(),
  };
  const invalid = Object.values(missing).some(Boolean) || dueBeforeDate;
  const required = (flag: boolean) => (submitted && flag ? t("common.required") : null);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const accepted: File[] = [];
    for (const file of Array.from(list)) {
      if (file.size > maxFileBytes) {
        toast.error(t("work.fileFailed", { name: file.name, reason: t("errors.Attachment_Too_Large") }));
      } else {
        accepted.push(file);
      }
    }
    setFiles((current) => [...current, ...accepted]);
    if (fileInput.current) fileInput.current.value = "";
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (invalid || busy) return;

    const body: SaveWorkItem = {
      name: name.trim(),
      description: description.trim() || null,
      taskTypeId: Number(typeId),
      locationId: Number(locationId),
      locationAreaId: areaId ? Number(areaId) : null,
      date,
      dueDate: dueDate || null,
      status,
      priority,
      assignedToId: assignedToId || null,
      assignmentSourceId: sourceId ? Number(sourceId) : null,
      assignmentSourceDetail: sourceDetail.trim() || null,
      ticketId: ticket?.id ?? item?.ticketId ?? null,
      overrideReason: needsReason ? overrideReason.trim() : null,
    };

    setBusy(true);
    setError(null);
    const plural = kind === "Ticket" ? "tickets" : "tasks";
    try {
      const saved = item
        ? await api.put<WorkItemDetail>(`/${plural}/${item.id}`, body)
        : ticket
          ? await api.post<WorkItemDetail>(`/tickets/${ticket.id}/tasks`, body)
          : await api.post<WorkItemDetail>(`/${plural}`, body);

      // The item exists now; a file that fails does not undo it, it is reported and can be retried from the item.
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        try {
          await api.upload(`/${plural}/${saved.id}/attachments`, form);
        } catch (failure) {
          toast.error(t("work.fileFailed", { name: file.name, reason: errorText(failure) }));
        }
      }

      toast.success(`${saved.reference} · ${item ? t("work.updated_") : t("work.created_")}`);
      await refresh();
      onSaved(saved);
    } catch (failure) {
      if (failure instanceof ApiError && (failure.has("Assignee_At_Capacity") || failure.has("Assignee_Unavailable"))) {
        // Their workload changed since the list was loaded: fetch it again so the reason box appears.
        void refresh();
      }
      setError(errorText(failure));
      setBusy(false);
    }
  };

  const title = item
    ? `${kind === "Ticket" ? t("work.editTicket") : t("work.editTask")} · ${item.reference}`
    : ticket
      ? `${t("work.addLinkedTask")} · ${ticket.reference}`
      : kind === "Ticket"
        ? t("work.openTicket")
        : t("work.addTask");

  return (
    <Dialog
      open
      onClose={busy ? () => {} : onClose}
      title={title}
      size="lg"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="work-item-form" variant="primary" loading={busy}>
            {files.length > 0 && busy ? t("work.uploading") : t("common.save")}
          </Button>
        </>
      }
    >
      <form id="work-item-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger sm:col-span-2">
            {error}
          </p>
        ) : null}

        <Field label={kind === "Ticket" ? t("work.ticketName") : t("work.taskName")} required error={required(missing.name)} className="sm:col-span-2">
          {(props) => <Input {...props} value={name} onChange={(event) => setName(event.target.value)} maxLength={200} autoFocus />}
        </Field>

        <Field label={t("work.description")} className="sm:col-span-2">
          {(props) => <Textarea {...props} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} rows={3} />}
        </Field>

        <Field label={kind === "Ticket" ? t("work.ticketType") : t("work.taskType")} required error={required(missing.type)}>
          {(props) => (
            <Select {...props} value={typeId} onChange={(event) => setTypeId(event.target.value)}>
              <option value="">{t("work.choose")}</option>
              {/* The current value stays selectable even if it was deactivated since. */}
              {item && !lookups.types.some((entry) => entry.id === item.typeId) ? (
                <option value={item.typeId}>{localName(lang, item.typeName, item.typeNameAr)}</option>
              ) : null}
              {lookups.types.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {localName(lang, entry.name, entry.nameAr)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label={t("work.priority")}>
          {(props) => (
            <Select {...props} value={priority} onChange={(event) => setPriority(event.target.value as WorkPriority)}>
              {(["Normal", "High", "Urgent"] as const).map((value) => (
                <option key={value} value={value}>
                  {t(`priority.${value}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label={t("work.location")} required error={required(missing.location)}>
          {(props) => (
            <Select
              {...props}
              value={locationId}
              onChange={(event) => {
                setLocationId(event.target.value);
                setAreaId("");
              }}
            >
              <option value="">{t("work.choose")}</option>
              {item && !lookups.locations.some((entry) => entry.id === item.locationId) ? (
                <option value={item.locationId}>{localName(lang, item.locationName, item.locationNameAr)}</option>
              ) : null}
              {lookups.locations.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {localName(lang, entry.name, entry.nameAr)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label={`${t("work.area")} (${t("common.optional")})`}>
          {(props) => (
            <Select {...props} value={areaId} onChange={(event) => setAreaId(event.target.value)} disabled={!locationId || areas.length === 0}>
              <option value="">{!locationId ? t("work.chooseLocationFirst") : areas.length === 0 ? t("work.noAreas") : t("common.none")}</option>
              {areas.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {localName(lang, entry.name, entry.nameAr)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label={t("work.date")} required error={required(missing.date)}>
          {(props) => <Input {...props} type="date" value={date} onChange={(event) => setDate(event.target.value)} />}
        </Field>

        <Field label={`${t("work.dueDate")} (${t("common.optional")})`} error={dueBeforeDate ? t("work.dueBeforeDate") : null}>
          {(props) => <Input {...props} type="date" value={dueDate} min={date || undefined} onChange={(event) => setDueDate(event.target.value)} />}
        </Field>

        {/* After creation the status moves through the actions on the item, which record who and when. */}
        {editing ? null : (
          <Field label={t("common.status")}>
            {(props) => (
              <Select {...props} value={status} onChange={(event) => setStatus(event.target.value as WorkStatus)}>
                {(["Pending", "InProgress", "Completed"] as const).map((value) => (
                  <option key={value} value={value}>
                    {t(`status.${value}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}

        <Field label={t("work.assignedTo")} hint={isManager ? undefined : t("work.selfOnly")}>
          {(props) =>
            isManager ? (
              <Select {...props} value={assignedToId} onChange={(event) => setAssignedToId(event.target.value)}>
                <option value="">{t("common.unassigned")}</option>
                {item?.assignedToId && !assignees?.some((entry) => entry.id === item.assignedToId) ? (
                  <option value={item.assignedToId}>{item.assignedToName}</option>
                ) : null}
                {assignees?.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {`${entry.fullName} — ${t(`availability.${entry.availability}`)} (${entry.activeCount}/${entry.maxActive})`}
                  </option>
                ))}
              </Select>
            ) : (
              <Input {...props} value={item ? (item.assignedToName ?? t("common.unassigned")) : `${user?.fullName ?? ""} (${t("work.me")})`} disabled readOnly />
            )
          }
        </Field>

        {checksCapacity && assignee && assignee.availability !== "Available" ? (
          <div className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning sm:col-span-2">
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {t(
                  assignee.availability === "Unavailable"
                    ? "work.unavailableWarning"
                    : assignee.availability === "AtCapacity"
                      ? "work.capacityWarning"
                      : "work.busyWarning",
                  { name: assignee.fullName, active: assignee.activeCount, max: assignee.maxActive },
                )}
              </span>
            </p>
          </div>
        ) : null}

        {needsReason ? (
          <Field label={t("work.overrideReason")} required error={required(missing.reason)} className="sm:col-span-2">
            {(props) => <Input {...props} value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} maxLength={500} />}
          </Field>
        ) : null}

        {/* Where the work came from is assignment data: employees can set it on their own new work, not change it later. */}
        <Field label={`${t("work.source")} (${t("common.optional")})`}>
          {(props) => (
            <Select {...props} value={sourceId} onChange={(event) => setSourceId(event.target.value)} disabled={editing && !isManager}>
              <option value="">{t("common.none")}</option>
              {item?.sourceId && !lookups.sources.some((entry) => entry.id === item.sourceId) ? (
                <option value={item.sourceId}>{localName(lang, item.sourceName, item.sourceNameAr)}</option>
              ) : null}
              {lookups.sources.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {localName(lang, entry.name, entry.nameAr)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label={`${t("work.sourceDetail")} (${t("common.optional")})`}>
          {(props) => (
            <Input {...props} value={sourceDetail} onChange={(event) => setSourceDetail(event.target.value)} maxLength={200} disabled={editing && !isManager} />
          )}
        </Field>

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-xs font-medium">{t("work.attachments")}</p>
          <input ref={fileInput} type="file" multiple accept={acceptedFiles} className="sr-only" id="work-item-files" onChange={(event) => addFiles(event.target.files)} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" icon={Paperclip} onClick={() => fileInput.current?.click()}>
              {t("work.upload")}
            </Button>
            <span className="text-xs text-muted">{t("work.uploadHint")}</span>
          </div>
          {files.length > 0 ? (
            <>
              <ul className="mt-2 space-y-1">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs">
                    <Paperclip className="size-3.5 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{file.name}</span>
                    <span className="shrink-0 text-muted">{formatBytes(file.size)}</span>
                    <button
                      type="button"
                      aria-label={`${t("work.removeFile")}: ${file.name}`}
                      onClick={() => setFiles((current) => current.filter((_, position) => position !== index))}
                      className="shrink-0 text-muted hover:text-danger"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-muted">{t("work.filesAfterSave")}</p>
            </>
          ) : null}
        </div>
      </form>
    </Dialog>
  );
}
