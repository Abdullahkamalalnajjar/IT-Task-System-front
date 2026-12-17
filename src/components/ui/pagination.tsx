"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button } from "./core";

export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const { t, dir } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  // "Previous" points against the reading direction.
  const Previous = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Next = dir === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
      <span>{t("common.showing", { from, to, total })}</span>
      <div className="flex items-center gap-2">
        <Button size="sm" icon={Previous} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          {t("common.previous")}
        </Button>
        <span>{t("common.page", { page, pages })}</span>
        <Button size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          {t("common.next")}
          <Next className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
