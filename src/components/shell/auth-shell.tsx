"use client";

import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { PreferenceToggles } from "./preferences";

/** The frame around the sign-in and password pages: a slow-moving backdrop and one centred card. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-bg">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -start-32 -top-40 size-[34rem] animate-drift rounded-full bg-primary/25 blur-3xl" />
        <div
          className="absolute -bottom-48 -end-24 size-[38rem] animate-drift rounded-full bg-info/15 blur-3xl"
          style={{ animationDelay: "-9s", animationDirection: "alternate-reverse" }}
        />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: "radial-gradient(var(--line) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
          }}
        />
      </div>

      <header className="relative flex items-center justify-end gap-1 p-3">
        <PreferenceToggles />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pb-12">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-fg shadow-card">
              <ShieldCheck className="size-6" aria-hidden />
            </span>
            <p className="mt-3 text-lg font-semibold tracking-tight">{t("app.name")}</p>
            <p className="text-sm text-muted">{t("app.tagline")}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface/95 p-6 shadow-card backdrop-blur sm:p-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function Notice({ tone, children }: { tone: "info" | "success" | "danger"; children: React.ReactNode }) {
  const tones = {
    info: "bg-info-soft text-info",
    success: "bg-success-soft text-success",
    danger: "bg-danger-soft text-danger",
  };
  return (
    <p role={tone === "danger" ? "alert" : "status"} className={`mb-4 rounded-lg px-3 py-2.5 text-sm ${tones[tone]}`}>
      {children}
    </p>
  );
}
