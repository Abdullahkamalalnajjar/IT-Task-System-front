"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileSpreadsheet, FileText, ListChecks, Loader, Printer, X } from "lucide-react";
import { api, withQuery, type QueryValue } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addDays, formatDate, localName, todayIso } from "@/lib/format";
import { useApi, useAssignees, useLookups } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { DateBasis, Paged, Report, ReportGroup, WorkItem } from "@/lib/types";
import { chartColors, InlineLegend, StackedBar } from "@/components/charts/status-charts";
import { Badge, Button, Card, CardHeader, cn, EmptyState, ErrorState, LoadingRows, PageHeader, StatCard } from "@/components/ui/core";
import { Field, Input, Select, Tabs } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { WorkTable, workItemHref } from "@/components/work/work-table";

type Tab = "daily" | "employee" | "location";
const bases: DateBasis[] = ["Scheduled", "Created", "Due", "Completed", "Worked"];

function GroupTable({
  title,
  groups,
  selected,
  onSelect,
  compact,
}: {
  title: string;
  groups: ReportGroup[];
  selected?: string;
  onSelect?: (group: ReportGroup) => void;
  /** For half-width cards: the bar (with its tooltips) stands in for the in-progress and pending columns. */
  compact?: boolean;
}) {
  const { t, lang } = useI18n();
  const labels = { completed: t("status.Completed"), inProgress: t("status.InProgress"), pending: t("status.Pending") };
  const cell = "px-3 py-2.5 text-end tabular-nums";

  return (
    <Card className="overflow-hidden">
      <CardHeader title={title} hint={onSelect ? t("reports.clickToFilter") : undefined} />
      {groups.length === 0 ? (
        <EmptyState title={t("reports.noData")} />
      ) : (
        <div className="overflow-x-auto">
          <div className="px-4 pt-3">
            <InlineLegend
              items={[
                { label: labels.completed, color: chartColors.completed },
                { label: labels.inProgress, color: chartColors.inProgress },
                { label: labels.pending, color: chartColors.pending },
              ]}
            />
          </div>
          <table className="mt-1 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-4 py-2 text-start font-medium">{t("reports.group")}</th>
                <th className="w-[28%] min-w-32 px-3 py-2 text-start font-medium">{t("common.status")}</th>
                <th className="px-3 py-2 text-end font-medium">{t("common.total")}</th>
                <th className="px-3 py-2 text-end font-medium">{labels.completed}</th>
                {compact ? null : (
                  <>
                    <th className="px-3 py-2 text-end font-medium">{labels.inProgress}</th>
                    <th className="px-3 py-2 text-end font-medium">{labels.pending}</th>
                  </>
                )}
                <th className="px-3 py-2 text-end font-medium">{t("status.Overdue")}</th>
                <th className="px-4 py-2 text-end font-medium">{t("reports.completionRate")}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => {
                const active = selected === group.key;
                return (
                  <tr
                    key={group.key}
                    tabIndex={onSelect ? 0 : undefined}
                    aria-selected={onSelect ? active : undefined}
                    onClick={onSelect ? () => onSelect(group) : undefined}
                    onKeyDown={onSelect ? (event) => event.key === "Enter" && onSelect(group) : undefined}
                    className={cn("border-b border-line last:border-b-0", onSelect && "cursor-pointer hover:bg-surface-2", active && "bg-primary-soft")}
                  >
                    <td className="max-w-56 truncate px-4 py-2.5 font-medium">{localName(lang, group.name, group.nameAr)}</td>
                    <td className="px-3 py-2.5">
                      <StackedBar
                        segments={[
                          { key: "completed", label: labels.completed, value: group.completed, color: chartColors.completed },
                          { key: "inProgress", label: labels.inProgress, value: group.inProgress, color: chartColors.inProgress },
                          { key: "pending", label: labels.pending, value: group.pending, color: chartColors.pending },
                        ]}
                      />
                    </td>
                    <td className={cn(cell, "font-semibold")}>{group.total}</td>
                    <td className={cell}>{group.completed}</td>
                    {compact ? null : (
                      <>
                        <td className={cell}>{group.inProgress}</td>
                        <td className={cell}>{group.pending}</td>
                      </>
                    )}
                    <td className={cn(cell, group.overdue > 0 && "font-medium text-danger")}>{group.overdue}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums">{group.total > 0 ? `${Math.round((group.completed / group.total) * 100)}%` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function ReportsPage() {
  const { t, lang } = useI18n();
  const { isManager } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const lookups = useLookups();
  const { data: assignees } = useAssignees(isManager);

  const [tab, setTab] = useState<Tab>("daily");
  const [date, setDate] = useState(todayIso);
  const [from, setFrom] = useState(() => addDays(todayIso(), -6));
  const [to, setTo] = useState(todayIso);
  const [basis, setBasis] = useState<DateBasis>("Scheduled");
  const [kind, setKind] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);

  /** Wraps a filter setter so any change returns the item list to its first page. */
  const filter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const range = tab === "daily" ? { from: date, to: date } : { from, to };
  const query: Record<string, QueryValue> = { ...range, basis, kind, assignedToId, locationId, typeId, status, priority };
  const reportPath = tab === "daily" ? "/reports/daily" : tab === "employee" ? "/reports/by-employee" : "/reports/by-location";

  const report = useApi<Report>(withQuery(reportPath, tab === "daily" ? { ...query, date } : query));
  const items = useApi<Paged<WorkItem>>(withQuery("/reports/items", { ...query, sort: "date", page, pageSize: 20 }));

  const download = async (format: "xlsx" | "pdf") => {
    if (exporting) return;
    setExporting(format);
    try {
      await api.download(withQuery("/reports/export", { ...query, format, lang }), `report.${format}`);
    } catch {
      toast.error(t("reports.exportFailed"));
    } finally {
      setExporting(null);
    }
  };

  const totals = report.data?.totals;
  const selectedEmployee = assignees?.find((entry) => entry.id === assignedToId);
  const selectedLocation = lookups.locations.find((entry) => String(entry.id) === locationId);
  const rangeInvalid = tab !== "daily" && from > to;

  return (
    <>
      <PageHeader
        title={t("reports.title")}
        subtitle={
          tab === "daily" ? formatDate(date, lang) : `${formatDate(from, lang)} – ${formatDate(to, lang)}`
        }
        actions={
          <>
            <Button icon={FileSpreadsheet} loading={exporting === "xlsx"} disabled={exporting !== null} onClick={() => void download("xlsx")}>
              {t("common.exportExcel")}
            </Button>
            <Button icon={FileText} loading={exporting === "pdf"} disabled={exporting !== null} onClick={() => void download("pdf")}>
              {t("common.exportPdf")}
            </Button>
            <Button icon={Printer} onClick={() => window.print()}>
              {t("common.print")}
            </Button>
          </>
        }
      />

      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={filter(setTab)}
          options={[
            { value: "daily", label: t("reports.tabDaily") },
            { value: "employee", label: t("reports.tabEmployee") },
            { value: "location", label: t("reports.tabLocation") },
          ]}
        />
      </div>

      {isManager ? null : (
        <p className="mb-4 rounded-lg bg-info-soft px-3 py-2.5 text-sm text-info">{t("reports.ownOnly")}</p>
      )}

      <Card className="no-print mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
        {tab === "daily" ? (
          <Field label={t("common.date")}>
            {(props) => <Input {...props} type="date" value={date} onChange={(event) => filter(setDate)(event.target.value || todayIso())} />}
          </Field>
        ) : (
          <>
            <Field label={t("common.from")}>
              {(props) => <Input {...props} type="date" value={from} max={to} onChange={(event) => filter(setFrom)(event.target.value || from)} />}
            </Field>
            <Field label={t("common.to")}>
              {(props) => <Input {...props} type="date" value={to} min={from} onChange={(event) => filter(setTo)(event.target.value || to)} />}
            </Field>
          </>
        )}
        <Field label={t("basis.label")}>
          {(props) => (
            <Select {...props} value={basis} onChange={(event) => filter(setBasis)(event.target.value as DateBasis)}>
              {bases.map((value) => (
                <option key={value} value={value}>
                  {t(`basis.${value}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("reports.kind")}>
          {(props) => (
            <Select {...props} value={kind} onChange={(event) => filter(setKind)(event.target.value)}>
              <option value="">{t("reports.everything")}</option>
              <option value="Task">{t("nav.tasks")}</option>
              <option value="Ticket">{t("nav.tickets")}</option>
            </Select>
          )}
        </Field>
        {isManager ? (
          <Field label={t("work.assignedTo")}>
            {(props) => (
              <Select {...props} value={assignedToId} onChange={(event) => filter(setAssignedToId)(event.target.value)}>
                <option value="">{t("dashboard.allEmployees")}</option>
                {assignees?.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.fullName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        <Field label={t("work.location")}>
          {(props) => (
            <Select {...props} value={locationId} onChange={(event) => filter(setLocationId)(event.target.value)}>
              <option value="">{t("dashboard.allLocations")}</option>
              {lookups.locations.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {localName(lang, entry.name, entry.nameAr)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("work.type")}>
          {(props) => (
            <Select {...props} value={typeId} onChange={(event) => filter(setTypeId)(event.target.value)}>
              <option value="">{t("dashboard.allTypes")}</option>
              {lookups.types.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {localName(lang, entry.name, entry.nameAr)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("common.status")}>
          {(props) => (
            <Select {...props} value={status} onChange={(event) => filter(setStatus)(event.target.value)}>
              <option value="">{t("work.anyStatus")}</option>
              {(["Pending", "InProgress", "Completed"] as const).map((value) => (
                <option key={value} value={value}>
                  {t(`status.${value}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("work.priority")}>
          {(props) => (
            <Select {...props} value={priority} onChange={(event) => filter(setPriority)(event.target.value)}>
              <option value="">{t("dashboard.allPriorities")}</option>
              {(["Urgent", "High", "Normal"] as const).map((value) => (
                <option key={value} value={value}>
                  {t(`priority.${value}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </Card>

      {rangeInvalid ? null : report.error ? (
        <Card>
          <ErrorState error={report.error} onRetry={() => void report.mutate()} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <StatCard label={t("common.total")} value={totals?.total} icon={ListChecks} tone="info" />
            <StatCard label={t("status.Completed")} value={totals?.completed} icon={CheckCircle2} tone="success" />
            <StatCard label={t("status.InProgress")} value={totals?.inProgress} icon={Loader} tone="info" />
            <StatCard label={t("status.Pending")} value={totals?.pending} icon={Clock} />
            <StatCard label={t("status.Overdue")} value={totals?.overdue} icon={AlertTriangle} tone="danger" />
          </div>

          {!report.data ? (
            <Card className="mt-4">
              <LoadingRows rows={5} />
            </Card>
          ) : (
            <div className="mt-4 grid gap-4">
              {tab !== "location" && isManager ? (
                <GroupTable
                  title={t("reports.byEmployee")}
                  groups={report.data.byEmployee}
                  selected={assignedToId}
                  // The "unassigned" group has no user behind it, so it cannot become a filter.
                  onSelect={(group) => assignees?.some((entry) => entry.id === group.key) && filter(setAssignedToId)(assignedToId === group.key ? "" : group.key)}
                />
              ) : null}
              {tab !== "employee" ? (
                <GroupTable
                  title={t("reports.byLocation")}
                  groups={report.data.byLocation}
                  selected={locationId}
                  onSelect={(group) => filter(setLocationId)(locationId === group.key ? "" : group.key)}
                />
              ) : null}
              <div className="grid gap-4 lg:grid-cols-2">
                <GroupTable compact title={t("reports.byType")} groups={report.data.byType} />
                <GroupTable
                  compact
                  title={t("reports.byPriority")}
                  groups={report.data.byPriority.map((group) => ({ ...group, name: t(`priority.${group.name}`), nameAr: null }))}
                />
              </div>
            </div>
          )}
        </>
      )}

      <Card className="mt-4 overflow-hidden">
        <CardHeader
          title={t("reports.items")}
          hint={items.data ? t("work.count", { count: items.data.total }) : undefined}
          action={
            selectedEmployee || selectedLocation ? (
              <span className="no-print flex flex-wrap items-center gap-1.5">
                {selectedEmployee ? (
                  <button type="button" onClick={() => filter(setAssignedToId)("")} title={t("reports.clearFilter")}>
                    <Badge tone="info" icon={X}>
                      {t("reports.filteredBy", { name: selectedEmployee.fullName })}
                    </Badge>
                  </button>
                ) : null}
                {selectedLocation ? (
                  <button type="button" onClick={() => filter(setLocationId)("")} title={t("reports.clearFilter")}>
                    <Badge tone="info" icon={X}>
                      {t("reports.filteredBy", { name: localName(lang, selectedLocation.name, selectedLocation.nameAr) })}
                    </Badge>
                  </button>
                ) : null}
              </span>
            ) : null
          }
        />
        {items.error ? (
          <ErrorState error={items.error} onRetry={() => void items.mutate()} />
        ) : !items.data ? (
          <LoadingRows rows={6} />
        ) : items.data.items.length === 0 ? (
          <EmptyState title={t("reports.noData")} />
        ) : (
          <>
            <WorkTable items={items.data.items} showKind onOpen={(item) => router.push(workItemHref(item))} />
            <Pagination page={items.data.page} pageSize={items.data.pageSize} total={items.data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
