"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Search } from "lucide-react";
import { useApi } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { PERMISSIONS, type TeamMember } from "@/lib/types";
import { chartColors, InlineLegend, StackedBar } from "@/components/charts/status-charts";
import { RequirePermission } from "@/components/shell/guards";
import { Avatar, Badge, Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/core";
import { Input } from "@/components/ui/form";
import { AvailabilityBadge } from "@/components/work/badges";

function EmployeesList() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const { data, error, isLoading, mutate } = useApi<TeamMember[]>("/employees");
  const labels = { completed: t("status.Completed"), inProgress: t("status.InProgress"), pending: t("status.Pending") };

  const needle = search.trim().toLowerCase();
  const members = (data ?? []).filter(
    (member) => !needle || member.fullName.toLowerCase().includes(needle) || member.userName.toLowerCase().includes(needle),
  );

  return (
    <>
      <PageHeader title={t("employees.title")} subtitle={t("employees.subtitle")} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("employees.searchPlaceholder")}
            aria-label={t("common.search")}
            className="ps-9"
          />
        </div>
        <InlineLegend
          items={[
            { label: labels.completed, color: chartColors.completed },
            { label: labels.inProgress, color: chartColors.inProgress },
            { label: labels.pending, color: chartColors.pending },
          ]}
        />
      </div>

      {error ? (
        <Card>
          <ErrorState error={error} onRetry={() => void mutate()} />
        </Card>
      ) : isLoading || !data ? (
        <Card>
          <LoadingRows rows={6} />
        </Card>
      ) : members.length === 0 ? (
        <Card>
          <EmptyState />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((member) => (
            <Link key={member.userId} href={`/employees/${member.userId}`} className="block rounded-xl">
              <Card className="h-full p-4 transition-transform hover:-translate-y-0.5">
                <div className="flex items-start gap-3">
                  <Avatar name={member.fullName} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{member.fullName}</p>
                    <p className="truncate text-xs text-muted">{t(`roles.${member.role}`)}</p>
                  </div>
                  {member.isActive ? <AvailabilityBadge availability={member.availability} /> : <Badge>{t("employees.inactiveBadge")}</Badge>}
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                    <span>{t("employees.workload")}</span>
                    <span className="tabular-nums">
                      {member.assigned} {t("dashboard.assigned")}
                    </span>
                  </div>
                  <StackedBar
                    segments={[
                      { key: "completed", label: labels.completed, value: member.completed, color: chartColors.completed },
                      { key: "inProgress", label: labels.inProgress, value: member.inProgress, color: chartColors.inProgress },
                      { key: "pending", label: labels.pending, value: member.pending, color: chartColors.pending },
                    ]}
                  />
                </div>
                <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                  {[
                    [labels.completed, member.completed],
                    [labels.inProgress, member.inProgress],
                    [labels.pending, member.pending],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-surface-2 px-1 py-1.5">
                      <dd className="text-sm font-semibold tabular-nums">{value}</dd>
                      <dt className="truncate text-[10px] text-muted">{label}</dt>
                    </div>
                  ))}
                  <div className="rounded-lg bg-surface-2 px-1 py-1.5">
                    <dd className={`flex items-center justify-center gap-1 text-sm font-semibold tabular-nums ${member.overdue > 0 ? "text-danger" : ""}`}>
                      {member.overdue > 0 ? <AlertTriangle className="size-3" aria-hidden /> : null}
                      {member.overdue}
                    </dd>
                    <dt className="truncate text-[10px] text-muted">{t("status.Overdue")}</dt>
                  </div>
                </dl>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function EmployeesPage() {
  return (
    <RequirePermission permission={PERMISSIONS.employeesReadAll}>
      <EmployeesList />
    </RequirePermission>
  );
}
