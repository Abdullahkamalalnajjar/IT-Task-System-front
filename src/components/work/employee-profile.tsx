"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Clock, FileSpreadsheet, FileText, ListChecks, Loader, Percent, Timer } from "lucide-react";
import { api, ApiError, withQuery } from "@/lib/api";
import { addDays, formatDate, formatWeekday, todayIso } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { EmployeeProfile, Paged, WorkItem } from "@/lib/types";
import { chartColors, InlineLegend, StackedBar } from "@/components/charts/status-charts";
import { AccessDenied } from "@/components/shell/guards";
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, LoadingRows, StatCard } from "@/components/ui/core";
import { Chip, Input } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { AvailabilityBadge } from "./badges";
import { WorkTable, workItemHref } from "./work-table";

type Preset = "last7" | "last30" | "thisMonth" | "custom";

function presetRange(preset: Exclude<Preset, "custom">): { from: string; to: string } {
  const today = todayIso();
  if (preset === "last7") return { from: addDays(today, -6), to: today };
  if (preset === "last30") return { from: addDays(today, -29), to: today };
  return { from: `${today.slice(0, 8)}01`, to: today };
}

/** One person's work over a period: totals, a day-by-day log and the items behind them. */
export function EmployeeProfileView({ id, backHref }: { id: string; backHref?: string }) {
  const { t, lang, dir } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [preset, setPreset] = useState<Preset>("last7");
  const [range, setRange] = useState(() => presetRange("last7"));
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);

  const profile = useApi<EmployeeProfile>(withQuery(`/employees/${id}`, range));
  const activity = useApi<Paged<WorkItem>>(withQuery(`/employees/${id}/activity`, { ...range, page, pageSize: 15 }));
  const labels = { completed: t("status.Completed"), inProgress: t("status.InProgress"), pending: t("status.Pending") };

  const choose = (next: Exclude<Preset, "custom">) => {
    setPreset(next);
    setRange(presetRange(next));
    setPage(1);
  };
  const custom = (change: Partial<{ from: string; to: string }>) => {
    setPreset("custom");
    setRange((current) => ({ ...current, ...change }));
    setPage(1);
  };

  const download = async (format: "xlsx" | "pdf") => {
    if (exporting) return;
    setExporting(format);
    try {
      await api.download(withQuery("/reports/export", { ...range, assignedToId: id, format, lang }), `report.${format}`);
    } catch {
      toast.error(t("reports.exportFailed"));
    } finally {
      setExporting(null);
    }
  };

  if (profile.error instanceof ApiError && profile.error.status === 403) return <AccessDenied />;
  if (profile.error instanceof ApiError && profile.error.status === 404) {
    return (
      <Card>
        <EmptyState title={t("employees.notFound")} />
      </Card>
    );
  }
  if (profile.error) {
    return (
      <Card>
        <ErrorState error={profile.error} onRetry={() => void profile.mutate()} />
      </Card>
    );
  }

  const data = profile.data;
  const member = data?.member;
  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;

  return (
    <>
      {backHref ? (
        <Link href={backHref} className="no-print mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg">
          <Back className="size-4" aria-hidden />
          {t("employees.title")}
        </Link>
      ) : null}

      <Card className="mb-4 flex flex-wrap items-center gap-4 p-4">
        {member ? (
          <>
            <Avatar name={member.fullName} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-semibold tracking-tight">{member.fullName}</h1>
              <p className="truncate text-sm text-muted">
                {t(`roles.${member.role}`)} · <span dir="ltr">{member.email}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {member.isActive ? <AvailabilityBadge availability={member.availability} /> : <Badge>{t("employees.inactiveBadge")}</Badge>}
              </div>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <Button icon={FileSpreadsheet} loading={exporting === "xlsx"} disabled={exporting !== null} onClick={() => void download("xlsx")}>
                {t("common.exportExcel")}
              </Button>
              <Button icon={FileText} loading={exporting === "pdf"} disabled={exporting !== null} onClick={() => void download("pdf")}>
                {t("common.exportPdf")}
              </Button>
            </div>
          </>
        ) : (
          <div className="w-full">
            <LoadingRows rows={2} />
          </div>
        )}
      </Card>

      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted">{t("employees.period")}</span>
        {(["last7", "last30", "thisMonth"] as const).map((value) => (
          <Chip key={value} active={preset === value} onClick={() => choose(value)}>
            {t(`common.${value}`)}
          </Chip>
        ))}
        <Input type="date" value={range.from} max={range.to} onChange={(event) => event.target.value && custom({ from: event.target.value })} aria-label={t("common.from")} className="h-8 w-auto text-xs" />
        <Input type="date" value={range.to} min={range.from} onChange={(event) => event.target.value && custom({ to: event.target.value })} aria-label={t("common.to")} className="h-8 w-auto text-xs" />
      </div>

      <h2 className="mb-2 text-sm font-semibold">
        {t("employees.summary")} <span className="font-normal text-muted">· {formatDate(range.from, lang)} – {formatDate(range.to, lang)}</span>
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label={t("common.total")}
          value={data?.summary.total}
          hint={data ? `${data.tasks} ${t("common.tasks")} · ${data.tickets} ${t("common.tickets")}` : undefined}
          icon={ListChecks}
          tone="info"
        />
        <StatCard label={labels.completed} value={data?.summary.completed} icon={CheckCircle2} tone="success" />
        <StatCard label={labels.inProgress} value={data?.summary.inProgress} icon={Loader} tone="info" />
        <StatCard label={labels.pending} value={data?.summary.pending} icon={Clock} />
        <StatCard label={t("status.Overdue")} value={data?.summary.overdue} icon={AlertTriangle} tone="danger" />
        <StatCard label={t("employees.completionRate")} value={data ? `${data.completionRate}%` : undefined} icon={Percent} tone="success" />
        <StatCard
          label={t("employees.avgCompletion")}
          value={data ? (data.averageCompletionHours === null ? "—" : t("employees.hours", { hours: data.averageCompletionHours })) : undefined}
          icon={Timer}
        />
        <StatCard
          label={t("employees.openNow")}
          value={member ? member.inProgress + member.pending : undefined}
          hint={member ? t("availability.load", { active: member.inProgress + member.pending, max: member.maxActive }) : undefined}
          icon={ListChecks}
        />
      </div>

      <Card className="mt-4">
        <CardHeader
          title={t("employees.dailyLog")}
          action={
            <InlineLegend
              items={[
                { label: labels.completed, color: chartColors.completed },
                { label: labels.inProgress, color: chartColors.inProgress },
                { label: labels.pending, color: chartColors.pending },
              ]}
            />
          }
        />
        {!data ? (
          <LoadingRows rows={4} />
        ) : data.days.length === 0 ? (
          <EmptyState title={t("employees.noWork")} />
        ) : (
          <ul className="divide-y divide-line">
            {data.days.map((day) => (
              <li key={day.date} className="grid items-center gap-x-4 gap-y-1.5 px-4 py-2.5 sm:grid-cols-[11rem_1fr_13rem]">
                <span className="text-sm">
                  <span className="font-medium">{formatDate(day.date, lang)}</span> <span className="text-xs text-muted">{formatWeekday(day.date, lang)}</span>
                </span>
                <StackedBar
                  segments={[
                    { key: "completed", label: labels.completed, value: day.completed, color: chartColors.completed },
                    { key: "inProgress", label: labels.inProgress, value: day.inProgress, color: chartColors.inProgress },
                    { key: "pending", label: labels.pending, value: day.pending, color: chartColors.pending },
                  ]}
                />
                <span className="text-xs text-muted sm:text-end">{t("employees.dayTotal", { total: day.total, completed: day.completed })}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-4 overflow-hidden">
        <CardHeader title={t("reports.items")} hint={activity.data ? t("work.count", { count: activity.data.total }) : undefined} />
        {activity.error ? (
          <ErrorState error={activity.error} onRetry={() => void activity.mutate()} />
        ) : !activity.data ? (
          <LoadingRows rows={5} />
        ) : activity.data.items.length === 0 ? (
          <EmptyState title={t("employees.noWork")} />
        ) : (
          <>
            <WorkTable items={activity.data.items} showKind onOpen={(item) => router.push(workItemHref(item))} />
            <Pagination page={activity.data.page} pageSize={activity.data.pageSize} total={activity.data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
