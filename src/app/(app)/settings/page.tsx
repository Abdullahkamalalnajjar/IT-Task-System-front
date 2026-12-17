"use client";

import { useState } from "react";
import { ChevronDown, Pencil, Plus } from "lucide-react";
import { useSWRConfig } from "swr";
import { api } from "@/lib/api";
import { useLookups, useSystemSettings } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { PERMISSIONS, type Lookup, type SystemSettings } from "@/lib/types";
import { RequirePermission } from "@/components/shell/guards";
import { Badge, Button, Card, CardHeader, cn, EmptyState, IconButton, LoadingRows, PageHeader } from "@/components/ui/core";
import { Field, Input, Tabs, Toggle } from "@/components/ui/form";
import { Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";

type ListKey = "task-types" | "locations" | "assignment-sources";

/** What the lookup dialog is saving: a new value under a collection, or an existing one. */
interface Editing {
  title: string;
  /** POST here to create. */
  createPath?: string;
  /** PUT here to update. */
  updatePath?: string;
  value?: Lookup;
  nextOrder: number;
}

function SystemForm({ initial }: { initial: SystemSettings }) {
  const { t } = useI18n();
  const toast = useToast();
  const { mutate } = useSystemSettings();
  const refreshAll = useSWRConfig().mutate;
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);

  const inRange = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
  const valid = inRange(values.maxActiveTasks, 1, 100) && inRange(values.passwordHistoryCount, 0, 24) && inRange(values.tempPasswordHours, 1, 720);
  const changed = JSON.stringify(values) !== JSON.stringify(initial);

  const number = (key: "maxActiveTasks" | "passwordHistoryCount" | "tempPasswordHours") => ({
    type: "number" as const,
    inputMode: "numeric" as const,
    value: Number.isNaN(values[key]) ? "" : values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [key]: event.target.valueAsNumber }),
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    try {
      await mutate(api.put<SystemSettings>("/settings", values), { revalidate: false });
      // The limit changes everyone's availability.
      void refreshAll((key) => typeof key === "string" && (key.startsWith("/lookups/assignees") || key.startsWith("/dashboard") || key.startsWith("/employees")));
      toast.success(t("common.saved"));
    } catch (failure) {
      toast.failure(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3" noValidate>
      <Field label={t("settings.maxActive")} hint={t("settings.maxActiveHint")} className="sm:col-span-2 lg:col-span-1">
        {(props) => <Input {...props} {...number("maxActiveTasks")} min={1} max={100} />}
      </Field>
      <Field label={t("settings.passwordHistory")}>{(props) => <Input {...props} {...number("passwordHistoryCount")} min={0} max={24} />}</Field>
      <Field label={t("settings.tempHours")}>{(props) => <Input {...props} {...number("tempPasswordHours")} min={1} max={720} />}</Field>
      <div className="sm:col-span-2 lg:col-span-3">
        <Toggle
          checked={values.employeesCanCreate}
          onChange={(checked) => setValues({ ...values, employeesCanCreate: checked })}
          label={t("settings.employeesCanCreate")}
        />
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <Button type="submit" variant="primary" loading={busy} disabled={!valid || !changed}>
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}

function LookupDialog({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { t, errorText } = useI18n();
  const toast = useToast();
  const { mutate } = useSWRConfig();
  const [name, setName] = useState(editing.value?.name ?? "");
  const [nameAr, setNameAr] = useState(editing.value?.nameAr ?? "");
  const [sortOrder, setSortOrder] = useState(String(editing.value?.sortOrder ?? editing.nextOrder));
  const [isActive, setIsActive] = useState(editing.value?.isActive ?? true);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    const body = { name: name.trim(), nameAr: nameAr.trim() || null, sortOrder: Number(sortOrder) || 0, isActive };
    try {
      if (editing.updatePath) await api.put(editing.updatePath, body);
      else if (editing.createPath) await api.post(editing.createPath, body);
      // Both the management lists and the form dropdowns read from these.
      await mutate((key) => typeof key === "string" && key.startsWith("/lookups/"));
      toast.success(t("settings.itemSaved"));
      onClose();
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={busy ? () => {} : onClose}
      title={editing.title}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="lookup-form" variant="primary" loading={busy}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form id="lookup-form" onSubmit={submit} className="space-y-4" noValidate>
        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Field label={t("common.name")} required error={submitted && !name.trim() ? t("common.required") : null}>
          {(props) => <Input {...props} dir="ltr" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} autoFocus />}
        </Field>
        <Field label={`${t("common.nameAr")} (${t("common.optional")})`}>
          {(props) => <Input {...props} dir="rtl" lang="ar" value={nameAr} onChange={(event) => setNameAr(event.target.value)} maxLength={100} />}
        </Field>
        <Field label={t("common.order")}>
          {(props) => <Input {...props} type="number" inputMode="numeric" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} />}
        </Field>
        {editing.value ? <Toggle checked={isActive} onChange={setIsActive} label={t("common.active")} hint={t("settings.inactiveHint")} /> : null}
      </form>
    </Dialog>
  );
}

function LookupRow({ value, onEdit, children, indent }: { value: Lookup; onEdit: () => void; children?: React.ReactNode; indent?: boolean }) {
  const { t } = useI18n();
  return (
    <li className={cn("flex items-center gap-3 px-4 py-2", indent && "ps-10")}>
      {children}
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm", !value.isActive && "text-muted line-through")}>{value.name}</span>
        {value.nameAr ? (
          <span className="block truncate text-xs text-muted" lang="ar">
            {value.nameAr}
          </span>
        ) : null}
      </span>
      {value.isActive ? null : <Badge>{t("common.inactive")}</Badge>}
      <IconButton label={`${t("common.edit")}: ${value.name}`} icon={Pencil} onClick={onEdit} />
    </li>
  );
}

function nextOrder(values: Lookup[]): number {
  return values.reduce((highest, value) => Math.max(highest, value.sortOrder), 0) + 1;
}

function Lists() {
  const { t } = useI18n();
  const lookups = useLookups(true);
  const [list, setList] = useState<ListKey>("task-types");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);

  const titles: Record<ListKey, string> = {
    "task-types": t("settings.taskTypes"),
    locations: t("settings.locations"),
    "assignment-sources": t("settings.sources"),
  };
  const values: Lookup[] = list === "task-types" ? lookups.types : list === "locations" ? lookups.locations : lookups.sources;

  return (
    <Card className="mt-4 overflow-hidden">
      <CardHeader
        title={t("settings.lists")}
        hint={t("settings.inactiveHint")}
        action={
          <Button
            size="sm"
            variant="primary"
            icon={Plus}
            onClick={() => setEditing({ title: `${t("settings.addItem")} · ${titles[list]}`, createPath: `/lookups/${list}`, nextOrder: nextOrder(values) })}
          >
            {t("settings.addItem")}
          </Button>
        }
      />
      <div className="border-b border-line p-3">
        <Tabs
          value={list}
          onChange={setList}
          options={(Object.keys(titles) as ListKey[]).map((key) => ({ value: key, label: titles[key] }))}
        />
      </div>
      {lookups.isLoading ? (
        <LoadingRows rows={6} />
      ) : values.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="divide-y divide-line">
          {list !== "locations"
            ? values.map((value) => (
                <LookupRow
                  key={value.id}
                  value={value}
                  onEdit={() => setEditing({ title: `${t("common.edit")} · ${value.name}`, updatePath: `/lookups/${list}/${value.id}`, value, nextOrder: 0 })}
                />
              ))
            : lookups.locations.map((location) => {
                const open = expanded === location.id;
                return (
                  <li key={location.id}>
                    <ul>
                      <LookupRow
                        value={location}
                        onEdit={() =>
                          setEditing({ title: `${t("common.edit")} · ${location.name}`, updatePath: `/lookups/locations/${location.id}`, value: location, nextOrder: 0 })
                        }
                      >
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-label={`${t("settings.areas")}: ${location.name}`}
                          onClick={() => setExpanded(open ? null : location.id)}
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted hover:bg-neutral-soft hover:text-fg"
                        >
                          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
                          <span className="tabular-nums">{location.areas.length}</span>
                        </button>
                      </LookupRow>
                      {open ? (
                        <li className="border-t border-line bg-surface-2">
                          <div className="flex items-center justify-between gap-2 px-4 py-2 ps-10">
                            <p className="text-xs font-medium text-muted">{t("settings.areas")}</p>
                            <Button
                              size="sm"
                              icon={Plus}
                              onClick={() =>
                                setEditing({
                                  title: `${t("settings.addArea")} · ${location.name}`,
                                  createPath: `/lookups/locations/${location.id}/areas`,
                                  nextOrder: nextOrder(location.areas),
                                })
                              }
                            >
                              {t("settings.addArea")}
                            </Button>
                          </div>
                          {location.areas.length === 0 ? (
                            <p className="px-4 pb-3 ps-10 text-xs text-muted">{t("settings.noAreasYet")}</p>
                          ) : (
                            <ul className="divide-y divide-line border-t border-line">
                              {location.areas.map((area) => (
                                <LookupRow
                                  key={area.id}
                                  value={area}
                                  indent
                                  onEdit={() => setEditing({ title: `${t("common.edit")} · ${area.name}`, updatePath: `/lookups/areas/${area.id}`, value: area, nextOrder: 0 })}
                                />
                              ))}
                            </ul>
                          )}
                        </li>
                      ) : null}
                    </ul>
                  </li>
                );
              })}
        </ul>
      )}
      {editing ? <LookupDialog editing={editing} onClose={() => setEditing(null)} /> : null}
    </Card>
  );
}

function SettingsContent() {
  const { t } = useI18n();
  const { data } = useSystemSettings();
  return (
    <>
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <Card>
        <CardHeader title={t("settings.system")} />
        {data ? <SystemForm initial={data} /> : <LoadingRows rows={3} />}
      </Card>
      <Lists />
    </>
  );
}

export default function SettingsPage() {
  return (
    <RequirePermission permission={PERMISSIONS.settingsManage}>
      <SettingsContent />
    </RequirePermission>
  );
}
