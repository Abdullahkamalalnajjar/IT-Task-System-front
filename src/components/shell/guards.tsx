"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export function AccessDenied() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center px-4 py-24 text-center">
      <ShieldAlert className="size-12 text-danger" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold">{t("errors.unauthorizedTitle")}</h1>
      <p className="mt-1 text-sm text-muted">{t("errors.unauthorizedHint")}</p>
      <Link href="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover">
        {t("errors.goHome")}
      </Link>
    </div>
  );
}

/**
 * Hides a manager-only page from everyone else. This is presentation only: the API enforces the same
 * permission on every request.
 */
export function RequirePermission({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { can } = useAuth();
  return can(permission) ? <>{children}</> : <AccessDenied />;
}
