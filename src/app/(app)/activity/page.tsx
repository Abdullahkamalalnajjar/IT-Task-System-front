"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { withQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { PERMISSIONS, type AuditLog, type Paged } from "@/lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/core";
import { Input } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";

export default function ActivityPage() {
  const { t, lang } = useI18n();
  const { can } = useAuth();
  const seesEveryone = can(PERMISSIONS.auditReadAll);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const { data, error, isLoading, mutate } = useApi<Paged<AuditLog>>(
    withQuery("/audit-logs", { search: debouncedSearch.trim(), from, to, page, pageSize: 25 }),
  );
  const heading = "px-4 py-2.5 text-start text-xs font-medium text-muted";
  const filtered = Boolean(search || from || to);

  return (
    <>
      <PageHeader title={t("activity.title")} subtitle={seesEveryone ? t("activity.subtitle") : t("activity.subtitleOwn")} />

      <Card className="mb-4 flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t("activity.searchPlaceholder")}
            aria-label={t("common.search")}
            className="ps-9"
          />
        </div>
        <Input
          type="date"
          value={from}
          max={to || undefined}
          onChange={(event) => {
            setFrom(event.target.value);
            setPage(1);
          }}
          aria-label={t("common.from")}
          className="w-auto"
        />
        <Input
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => {
            setTo(event.target.value);
            setPage(1);
          }}
          aria-label={t("common.to")}
          className="w-auto"
        />
        {filtered ? (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setFrom("");
              setTo("");
              setPage(1);
            }}
          >
            {t("common.reset")}
          </Button>
        ) : null}
      </Card>

      <Card className="overflow-hidden">
        {error ? (
          <ErrorState error={error} onRetry={() => void mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={8} />
        ) : data.items.length === 0 ? (
          <EmptyState hint={filtered ? t("common.noResultsHint") : undefined} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-surface-2">
                  <tr>
                    <th className={heading}>{t("activity.when")}</th>
                    <th className={heading}>{t("activity.user")}</th>
                    <th className={heading}>{t("activity.action")}</th>
                    <th className={heading}>{t("activity.details")}</th>
                    <th className={heading}>{t("activity.ip")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((entry) => (
                    <tr key={entry.id} className="border-b border-line align-top last:border-b-0">
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted">{formatDateTime(entry.createdUtc, lang)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{entry.userName ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs" dir="ltr">
                        {entry.action}
                      </td>
                      <td className="min-w-64 break-words px-4 py-2.5 text-muted">{entry.summary ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted" dir="ltr">
                        {entry.ipAddress ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
