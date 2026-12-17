"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 text-center">
      <Compass className="size-12 text-muted" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold">{t("errors.notFoundTitle")}</h1>
      <p className="mt-1 text-sm text-muted">{t("errors.notFoundHint")}</p>
      <Link href="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover">
        {t("errors.goHome")}
      </Link>
    </div>
  );
}
