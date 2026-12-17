"use client";

import Link from "next/link";
import { useState } from "react";
import { Activity, BarChart3, KeyRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import type { Lang, Theme } from "@/lib/types";
import { Avatar, Badge, Card, CardHeader, PageHeader } from "@/components/ui/core";
import { Field, Select, Toggle } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useRefreshWork } from "@/components/work/use-refresh-work";

export default function ProfilePage() {
  const { t, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const { user, savePreferences } = useAuth();
  const toast = useToast();
  const refresh = useRefreshWork();
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const save = async (preferences: Parameters<typeof savePreferences>[0]) => {
    setSaving(true);
    try {
      await savePreferences(preferences);
      toast.success(t("common.saved"));
    } catch (failure) {
      toast.failure(failure);
    } finally {
      setSaving(false);
    }
  };

  const linkClass = "flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm font-medium transition-colors hover:bg-surface-2";

  return (
    <>
      <PageHeader title={t("profile.title")} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("profile.account")} />
          <div className="p-4">
            <div className="flex items-center gap-4">
              <Avatar name={user.fullName} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{user.fullName}</p>
                <Badge tone="info">{t(`roles.${user.role}`)}</Badge>
              </div>
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-muted">{t("users.username")}</dt>
                <dd className="truncate text-sm" dir="ltr">{user.userName}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">{t("users.email")}</dt>
                <dd className="truncate text-sm" dir="ltr">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("profile.memberSince")}</dt>
                <dd className="text-sm">{formatDate(user.createdUtc, lang)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("users.lastLogin")}</dt>
                <dd className="text-sm">{formatDateTime(user.lastLoginUtc, lang)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted">{t(`roles.${user.role}Hint`)}</p>
          </div>
        </Card>

        <Card>
          <CardHeader title={t("profile.preferences")} />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label={t("profile.language")}>
              {(props) => (
                <Select
                  {...props}
                  value={lang}
                  disabled={saving}
                  onChange={(event) => {
                    const next = event.target.value as Lang;
                    setLang(next);
                    void save({ language: next });
                  }}
                >
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                </Select>
              )}
            </Field>
            <Field label={t("profile.theme")}>
              {(props) => (
                <Select
                  {...props}
                  value={theme}
                  disabled={saving}
                  onChange={(event) => {
                    const next = event.target.value as Theme;
                    setTheme(next);
                    void save({ theme: next });
                  }}
                >
                  <option value="light">{t("profile.light")}</option>
                  <option value="dark">{t("profile.dark")}</option>
                </Select>
              )}
            </Field>
            <div className="sm:col-span-2">
              <p className="mb-2 text-xs font-medium">{t("profile.availability")}</p>
              <Toggle
                checked={user.isUnavailable}
                disabled={saving}
                label={t("profile.markUnavailable")}
                hint={t("profile.availabilityHint")}
                onChange={(checked) => void save({ isUnavailable: checked }).then(() => refresh())}
              />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title={t("common.more")} />
          <div className="grid gap-3 p-4 sm:grid-cols-3">
            <Link href={`/employees/${user.id}`} className={linkClass}>
              <BarChart3 className="size-4 text-muted" aria-hidden />
              {t("profile.myReport")}
            </Link>
            <Link href="/activity" className={linkClass}>
              <Activity className="size-4 text-muted" aria-hidden />
              {t("profile.myActivity")}
            </Link>
            <Link href="/change-password" className={linkClass}>
              <KeyRound className="size-4 text-muted" aria-hidden />
              {t("topbar.changePassword")}
            </Link>
          </div>
        </Card>
      </div>
    </>
  );
}
