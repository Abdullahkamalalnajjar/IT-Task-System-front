"use client";

import { Languages, Moon, Sun } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { IconButton } from "@/components/ui/core";

/** Language and theme switches. The choice applies at once and is saved to the account when signed in. */
export function PreferenceToggles() {
  const { t, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const { status, savePreferences } = useAuth();

  const persist = (preferences: Parameters<typeof savePreferences>[0]) => {
    // Saving is best effort: the browser already remembers the choice.
    if (status === "authenticated") void savePreferences(preferences).catch(() => {});
  };

  const toggleLanguage = () => {
    const next = lang === "ar" ? "en" : "ar";
    setLang(next);
    persist({ language: next });
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    persist({ theme: next });
  };

  return (
    <>
      <button
        type="button"
        onClick={toggleLanguage}
        title={t("topbar.switchLanguage")}
        aria-label={t("topbar.switchLanguage")}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted transition-colors hover:bg-neutral-soft hover:text-fg"
      >
        <Languages className="size-[18px]" aria-hidden />
        <span>{t("topbar.language")}</span>
      </button>
      <IconButton
        label={theme === "dark" ? t("topbar.lightMode") : t("topbar.darkMode")}
        icon={theme === "dark" ? Sun : Moon}
        onClick={toggleTheme}
      />
    </>
  );
}
