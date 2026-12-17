"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { withQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localName } from "@/lib/format";
import { useApi, useAssignees, useCanCreate, useDebounced, useLookups } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { Paged, WorkItem, WorkKind } from "@/lib/types";
import { Button, Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/core";
import { Chip, Input, Select } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import { WorkItemDrawer } from "./work-item-drawer";
import { WorkItemForm } from "./work-item-form";
import { WorkTable } from "./work-table";

const pageSize = 20;

/** The Tasks and Tickets pages: one filterable list, a form to add, and a drawer for the selected item. */
export function WorkItemsPage({ kind }: { kind: WorkKind }) {
  const { t, lang } = useI18n();
  const { isManager } = useAuth();
  const canCreate = useCanCreate();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const lookups = useLookups();
  const { data: assignees } = useAssignees(isManager);
  const plural = kind === "Ticket" ? "tickets" : "tasks";

  // Links from the dashboard and reports arrive with a filter already chosen.
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [priority, setPriority] = useState(params.get("priority") ?? "");
  const [typeId, setTypeId] = useState("");
  const [locationId, setLocationId] = useState(params.get("locationId") ?? "");
  const [assignedToId, setAssignedToId] = useState(params.get("assignedToId") ?? "");
  const [openOnly, setOpenOnly] = useState(params.get("openOnly") === "true");
  const [overdue, setOverdue] = useState(params.get("overdue") === "true");
  const [unassigned, setUnassigned] = useState(params.get("unassigned") === "true");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const debouncedSearch = useDebounced(search);

  // The open item lives in the URL, so it can be linked to and the Back button closes it.
  const openId = Number(params.get("open")) || null;
  const openItem = (id: number | null) => router.replace(id ? `${pathname}?open=${id}` : pathname, { scroll: false });

  /** Wraps a filter setter so any change returns to the first page. */
  const filter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const { data, error, isLoading, mutate } = useApi<Paged<WorkItem>>(
    withQuery(`/${plural}`, {
      search: debouncedSearch.trim(),
      status,
      priority,
      typeId,
      locationId,
      assignedToId: unassigned ? "" : assignedToId,
      unassigned: unassigned || undefined,
      open: openOnly || undefined,
      overdue: overdue || undefined,
      sort,
      page,
      pageSize,
    }),
  );

  const filtered = Boolean(search || status || priority || typeId || locationId || assignedToId || openOnly || overdue || unassigned);
  const reset = () => {
    setSearch("");
    setStatus("");
    setPriority("");
    setTypeId("");
    setLocationId("");
    setAssignedToId("");
    setOpenOnly(false);
    setOverdue(false);
    setUnassigned(false);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title={kind === "Ticket" ? t("nav.tickets") : t("nav.tasks")}
        subtitle={kind === "Ticket" ? t("work.ticketsSubtitle") : t("work.tasksSubtitle")}
        actions={
          canCreate ? (
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
              {kind === "Ticket" ? t("work.openTicket") : t("work.addTask")}
            </Button>
          ) : null
        }
      />

      <Card className="mb-4 p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              type="search"
              value={search}
              onChange={(event) => filter(setSearch)(event.target.value)}
              placeholder={t("work.searchPlaceholder")}
              aria-label={t("common.search")}
              className="ps-9"
            />
          </div>
          <Select value={status} onChange={(event) => filter(setStatus)(event.target.value)} aria-label={t("common.status")}>
            <option value="">{t("work.anyStatus")}</option>
            {(["Pending", "InProgress", "Completed"] as const).map((value) => (
              <option key={value} value={value}>
                {t(`status.${value}`)}
              </option>
            ))}
          </Select>
          <Select value={priority} onChange={(event) => filter(setPriority)(event.target.value)} aria-label={t("work.priority")}>
            <option value="">{t("work.anyPriority")}</option>
            {(["Urgent", "High", "Normal"] as const).map((value) => (
              <option key={value} value={value}>
                {t(`priority.${value}`)}
              </option>
            ))}
          </Select>
          <Select value={typeId} onChange={(event) => filter(setTypeId)(event.target.value)} aria-label={t("work.type")}>
            <option value="">{t("work.anyType")}</option>
            {lookups.types.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {localName(lang, entry.name, entry.nameAr)}
              </option>
            ))}
          </Select>
          <Select value={locationId} onChange={(event) => filter(setLocationId)(event.target.value)} aria-label={t("work.location")}>
            <option value="">{t("work.anyLocation")}</option>
            {lookups.locations.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {localName(lang, entry.name, entry.nameAr)}
              </option>
            ))}
          </Select>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Chip active={openOnly} onClick={() => filter(setOpenOnly)(!openOnly)}>
            {t("work.openOnly")}
          </Chip>
          <Chip active={overdue} onClick={() => filter(setOverdue)(!overdue)}>
            {t("work.overdueOnly")}
          </Chip>
          {isManager ? (
            <>
              <Chip active={unassigned} onClick={() => filter(setUnassigned)(!unassigned)}>
                {t("work.unassignedOnly")}
              </Chip>
              <Select
                value={unassigned ? "" : assignedToId}
                onChange={(event) => filter(setAssignedToId)(event.target.value)}
                disabled={unassigned}
                aria-label={t("work.assignedTo")}
                className="h-8 w-auto max-w-52 text-xs"
              >
                <option value="">{t("work.anyone")}</option>
                {assignees?.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.fullName}
                  </option>
                ))}
              </Select>
            </>
          ) : null}
          <div className="flex-1" />
          {filtered ? (
            <Button size="sm" variant="ghost" onClick={reset}>
              {t("common.reset")}
            </Button>
          ) : null}
          <Select value={sort} onChange={(event) => filter(setSort)(event.target.value)} aria-label={t("common.sort")} className="h-8 w-auto text-xs">
            <option value="">{t("work.sortNewest")}</option>
            <option value="oldest">{t("work.sortOldest")}</option>
            <option value="date">{t("work.sortDate")}</option>
            <option value="due">{t("work.sortDue")}</option>
            <option value="priority">{t("work.sortPriority")}</option>
          </Select>
        </div>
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
            <WorkTable items={data.items} onOpen={(item) => openItem(item.id)} />
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>

      {creating ? (
        <WorkItemForm
          kind={kind}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false);
            openItem(saved.id);
          }}
        />
      ) : null}
      {openId ? <WorkItemDrawer key={openId} kind={kind} id={openId} onClose={() => openItem(null)} /> : null}
    </>
  );
}
