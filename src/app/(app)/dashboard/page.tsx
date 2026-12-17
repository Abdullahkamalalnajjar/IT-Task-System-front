"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CalendarCheck, CalendarPlus, CheckCircle2, Clock, Flame, ListChecks, Loader, UserX } from "lucide-react";
import { withQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatWeekday, localName, todayIso } from "@/lib/format";
import { useApi, useAssignees, useLookups } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { DashboardSummary, Paged, TeamMember, WorkItem, WorkKind } from "@/lib/types";
import { chartColors, Donut, InlineLegend, StackedBar } from "@/components/charts/status-charts";
import { Avatar, Button, Card, CardHeader, EmptyState, ErrorState, LoadingRows, PageHeader, StatCard } from "@/components/ui/core";
import { Input, Select, Tabs } from "@/components/ui/form";
import { AvailabilityBadge, PriorityBadge, StatusBadge } from "@/components/work/badges";
import { workItemHref } from "@/components/work/work-table";

function ItemList({ path, empty }: { path: string; empty: string }) {
  const { data, error, isLoading, mutate } = useApi<Paged<WorkItem>>(path);
  if (error) return <ErrorState error={error} onRetry={() => void mutate()} />;
  if (isLoading || !data) return <LoadingRows rows={4} />;
  if (data.items.length === 0) return <EmptyState title={empty} icon={CheckCircle2} />;
  return (
    <ul className="divide-y divide-line">
      {data.items.map((item) => (
        <li key={item.id}>
          <Link href={workItemHref(item)} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2">
            <span className="min-w-0">
              <span className="block font-mono text-[11px] text-muted" dir="ltr">
                {item.reference}
              </span>
              <span className="block truncate text-sm font-medium">{item.name}</span>
              <span className="block truncate text-xs text-muted">{item.assignedToName ?? "—"}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <PriorityBadge priority={item.priority} />
              <StatusBadge status={item.status} overdue={item.isOverdue} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Workload({ team }: { team: TeamMember[] }) {
  const { t } = useI18n();
  const [asTable, setAsTable] = useState(false);
  const labels = { completed: t("status.Completed"), inProgress: t("status.InProgress"), pending: t("status.Pending") };

  if (team.length === 0) return <EmptyState title={t("dashboard.noTeam")} />;

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <InlineLegend
          items={[
            { label: labels.completed, color: chartColors.completed },
            { label: labels.inProgress, color: chartColors.inProgress },
            { label: labels.pending, color: chartColors.pending },
          ]}
        />
        <label className="no-print flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={asTable} onChange={(event) => setAsTable(event.target.checked)} className="accent-[var(--primary)]" />
          {t("dashboard.chartTable")}
        </label>
      </div>

      {asTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="py-2 text-start font-medium">{t("common.name")}</th>
                <th className="px-2 py-2 text-end font-medium">{t("dashboard.assigned")}</th>
                <th className="px-2 py-2 text-end font-medium">{labels.completed}</th>
                <th className="px-2 py-2 text-end font-medium">{labels.inProgress}</th>
                <th className="px-2 py-2 text-end font-medium">{labels.pending}</th>
                <th className="py-2 text-end font-medium">{t("status.Overdue")}</th>
              </tr>
            </thead>
            <tbody>
              {team.map((member) => (
                <tr key={member.userId} className="border-b border-line last:border-b-0">
                  <td className="py-2">{member.fullName}</td>
                  <td className="px-2 py-2 text-end tabular-nums">{member.assigned}</td>
                  <td className="px-2 py-2 text-end tabular-nums">{member.completed}</td>
                  <td className="px-2 py-2 text-end tabular-nums">{member.inProgress}</td>
                  <td className="px-2 py-2 text-end tabular-nums">{member.pending}</td>
                  <td className="py-2 text-end tabular-nums">{member.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="space-y-3.5">
          {team.map((member) => (
            <li key={member.userId}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <Link href={`/employees/${member.userId}`} className="flex min-w-0 items-center gap-2 hover:underline">
                  <Avatar name={member.fullName} size="sm" />
                  <span className="truncate text-sm font-medium">{member.fullName}</span>
                </Link>
                <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                  {member.overdue > 0 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-danger">
                      <AlertTriangle className="size-3" aria-hidden />
                      {member.overdue} {t("status.Overdue")}
                    </span>
                  ) : null}
                  <span className="tabular-nums">
                    {member.assigned} {t("dashboard.assigned")}
                  </span>
                  <AvailabilityBadge availability={member.availability} />
                </span>
              </div>
              <StackedBar
                segments={[
                  { key: "completed", label: labels.completed, value: member.completed, color: chartColors.completed },
                  { key: "inProgress", label: labels.inProgress, value: member.inProgress, color: chartColors.inProgress },
                  { key: "pending", label: labels.pending, value: member.pending, color: chartColors.pending },
                ]}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { t, lang } = useI18n();
  const { isManager } = useAuth();
  const router = useRouter();
  const lookups = useLookups();
  const { data: assignees } = useAssignees(isManager);

  const [kind, setKind] = useState<WorkKind>("Task");
  const [date, setDate] = useState(todayIso);
  const [assignedToId, setAssignedToId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [priority, setPriority] = useState("");

  const summary = useApi<DashboardSummary>(withQuery("/dashboard/summary", { date, assignedToId, locationId, typeId, priority }), {
    refreshInterval: 60_000,
  });
  const team = useApi<TeamMember[]>(isManager ? withQuery("/dashboard/team", { date }) : null, { refreshInterval: 60_000 });

  const day = kind === "Ticket" ? summary.data?.tickets : summary.data?.tasks;
  const plural = kind === "Ticket" ? "tickets" : "tasks";
  const isToday = date === todayIso();

  return (
    <>
      <PageHeader
        title={t("dashboard.title")}
        subtitle={`${formatWeekday(date, lang)}, ${formatDate(date, lang)}`}
        actions={
          <>
            {isToday ? null : (
              <Button onClick={() => setDate(todayIso())}>{t("common.today")}</Button>
            )}
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value || todayIso())} aria-label={t("common.date")} className="w-auto" />
          </>
        }
      />

      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Tabs
          value={kind}
          onChange={setKind}
          options={[
            { value: "Task", label: t("nav.tasks") },
            { value: "Ticket", label: t("nav.tickets") },
          ]}
        />
        <div className="flex-1" />
        {isManager ? (
          <Select value={assignedToId} onChange={(event) => setAssignedToId(event.target.value)} aria-label={t("work.assignedTo")} className="w-auto max-w-48">
            <option value="">{t("dashboard.allEmployees")}</option>
            {assignees?.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.fullName}
              </option>
            ))}
          </Select>
        ) : null}
        <Select value={locationId} onChange={(event) => setLocationId(event.target.value)} aria-label={t("work.location")} className="w-auto max-w-48">
          <option value="">{t("dashboard.allLocations")}</option>
          {lookups.locations.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {localName(lang, entry.name, entry.nameAr)}
            </option>
          ))}
        </Select>
        <Select value={typeId} onChange={(event) => setTypeId(event.target.value)} aria-label={t("work.type")} className="w-auto max-w-48">
          <option value="">{t("dashboard.allTypes")}</option>
          {lookups.types.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {localName(lang, entry.name, entry.nameAr)}
            </option>
          ))}
        </Select>
        <Select value={priority} onChange={(event) => setPriority(event.target.value)} aria-label={t("work.priority")} className="w-auto">
          <option value="">{t("dashboard.allPriorities")}</option>
          {(["Urgent", "High", "Normal"] as const).map((value) => (
            <option key={value} value={value}>
              {t(`priority.${value}`)}
            </option>
          ))}
        </Select>
      </div>

      {summary.error ? (
        <Card>
          <ErrorState error={summary.error} onRetry={() => void summary.mutate()} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label={t("dashboard.totalToday")} value={day?.totalToday} hint={t("dashboard.totalTodayHint")} icon={ListChecks} tone="info" />
            <StatCard label={t("status.Completed")} value={day?.completed} hint={t("dashboard.completedHint")} icon={CheckCircle2} tone="success" />
            <StatCard label={t("status.InProgress")} value={day?.inProgress} hint={t("dashboard.inProgressHint")} icon={Loader} tone="info" />
            <StatCard label={t("status.Pending")} value={day?.pending} hint={t("dashboard.pendingHint")} icon={Clock} />
            <StatCard
              label={t("status.Overdue")}
              value={day?.overdue}
              hint={t("dashboard.overdueHint")}
              icon={AlertTriangle}
              tone="danger"
              emphasis={(day?.overdue ?? 0) > 0}
              href={`/${plural}?overdue=true`}
            />
            <StatCard
              label={t("dashboard.urgent")}
              value={day?.urgent}
              hint={t("dashboard.urgentHint")}
              icon={Flame}
              tone="warning"
              href={`/${plural}?priority=Urgent&openOnly=true`}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label={t("dashboard.dueToday")} value={day?.dueToday} icon={CalendarCheck} />
            <StatCard label={t("dashboard.createdToday")} value={day?.createdToday} icon={CalendarPlus} />
            <StatCard label={t("dashboard.completedToday")} value={day?.completedToday} icon={CheckCircle2} />
            {isManager ? (
              <StatCard
                label={t("dashboard.unassigned")}
                value={day?.unassigned}
                hint={t("dashboard.showUnassigned")}
                icon={UserX}
                tone={(day?.unassigned ?? 0) > 0 ? "warning" : "neutral"}
                href={`/${plural}?unassigned=true`}
              />
            ) : null}
          </div>
        </>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title={t("dashboard.statusChart")} hint={formatDate(date, lang)} />
          <div className="p-4">
            {!day ? (
              <LoadingRows rows={3} />
            ) : day.totalToday === 0 ? (
              <EmptyState title={t("dashboard.noItemsToday")} />
            ) : (
              <Donut
                totalLabel={t("dashboard.totalToday")}
                segments={[
                  { key: "completed", label: t("status.Completed"), value: day.completed, color: chartColors.completed },
                  { key: "inProgress", label: t("status.InProgress"), value: day.inProgress, color: chartColors.inProgress },
                  { key: "pending", label: t("status.Pending"), value: day.pending, color: chartColors.pending },
                ]}
              />
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title={t("dashboard.attention")}
            action={
              <Button size="sm" variant="ghost" onClick={() => router.push(`/${plural}?overdue=true`)}>
                {t("topbar.viewAll")}
              </Button>
            }
          />
          <ItemList path={`/${plural}?attention=true&sort=priority&pageSize=6`} empty={t("dashboard.nothingUrgent")} />
        </Card>

        {isManager ? (
          <Card className="xl:col-span-2">
            <CardHeader title={t("dashboard.workloadChart")} hint={formatDate(date, lang)} />
            {team.error ? (
              <ErrorState error={team.error} onRetry={() => void team.mutate()} />
            ) : !team.data ? (
              <LoadingRows rows={4} />
            ) : (
              <Workload team={team.data} />
            )}
          </Card>
        ) : (
          <Card className="overflow-hidden xl:col-span-2">
            <CardHeader title={t("dashboard.myWork")} />
            <ItemList path={`/${plural}?open=true&sort=due&pageSize=8`} empty={t("dashboard.nothingOpen")} />
          </Card>
        )}
      </div>
    </>
  );
}
