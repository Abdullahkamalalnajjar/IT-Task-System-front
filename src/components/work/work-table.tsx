"use client";

import { CalendarClock, MapPin, UserRound } from "lucide-react";
import { formatDate, localName } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { WorkItem } from "@/lib/types";
import { cn } from "@/components/ui/core";
import { PriorityBadge, StatusBadge } from "./badges";

export function locationText(item: WorkItem, lang: "en" | "ar"): string {
  const location = localName(lang, item.locationName, item.locationNameAr);
  const area = localName(lang, item.areaName, item.areaNameAr);
  return area ? `${location} · ${area}` : location;
}

/** Tasks and tickets as a table on wide screens and as cards on narrow ones. */
export function WorkTable({ items, onOpen, showKind }: { items: WorkItem[]; onOpen: (item: WorkItem) => void; showKind?: boolean }) {
  const { t, lang } = useI18n();
  const heading = "px-4 py-2.5 text-start text-xs font-medium text-muted";

  return (
    <>
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-surface-2">
            <tr>
              <th className={heading}>{t("work.reference")}</th>
              <th className={heading}>{t("common.name")}</th>
              <th className={heading}>{t("work.location")}</th>
              <th className={heading}>{t("work.date")}</th>
              <th className={heading}>{t("work.dueDate")}</th>
              <th className={heading}>{t("work.priority")}</th>
              <th className={heading}>{t("common.status")}</th>
              <th className={heading}>{t("work.assignedTo")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                tabIndex={0}
                onClick={() => onOpen(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") onOpen(item);
                }}
                className="cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-surface-2"
              >
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted" dir="ltr">
                  {item.reference}
                </td>
                <td className="max-w-72 px-4 py-3">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="truncate text-xs text-muted">
                    {showKind ? `${t(`kind.${item.kind}`)} · ` : ""}
                    {localName(lang, item.typeName, item.typeNameAr)}
                  </p>
                </td>
                <td className="max-w-52 truncate px-4 py-3 text-muted">{locationText(item, lang)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(item.date, lang)}</td>
                <td className={cn("whitespace-nowrap px-4 py-3", item.isOverdue ? "font-medium text-danger" : "text-muted")}>
                  {formatDate(item.dueDate, lang)}
                </td>
                <td className="px-4 py-3">
                  <PriorityBadge priority={item.priority} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={item.status} overdue={item.isOverdue} />
                </td>
                <td className="max-w-44 truncate px-4 py-3">
                  {item.assignedToName ?? <span className="text-muted">{t("common.unassigned")}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden print:hidden">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onOpen(item)} className="block w-full px-4 py-3 text-start">
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block font-mono text-[11px] text-muted" dir="ltr">
                    {item.reference}
                  </span>
                  <span className="block font-medium">{item.name}</span>
                </span>
                <PriorityBadge priority={item.priority} />
              </span>
              <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                <StatusBadge status={item.status} overdue={item.isOverdue} />
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden />
                  {locationText(item, lang)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="size-3" aria-hidden />
                  {formatDate(item.dueDate ?? item.date, lang)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <UserRound className="size-3" aria-hidden />
                  {item.assignedToName ?? t("common.unassigned")}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The link that opens an item in its own list page. */
export function workItemHref(item: Pick<WorkItem, "id" | "kind">): string {
  return `${item.kind === "Ticket" ? "/tickets" : "/tasks"}?open=${item.id}`;
}
