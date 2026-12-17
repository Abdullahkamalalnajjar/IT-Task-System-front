"use client";

import { Check, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "./core";

// Mirrors the server's password policy. The server still decides; this only saves a round trip.
const rules: { key: string; test: (password: string) => boolean }[] = [
  { key: "length", test: (password) => password.length >= 13 },
  { key: "upper", test: (password) => /[A-Z]/.test(password) },
  { key: "lower", test: (password) => /[a-z]/.test(password) },
  { key: "digit", test: (password) => /[0-9]/.test(password) },
  { key: "symbol", test: (password) => /[^A-Za-z0-9\s]/.test(password) },
];

export function passwordMeetsRules(password: string): boolean {
  return rules.every((rule) => rule.test(password));
}

export function PasswordRules({ password, confirm }: { password: string; confirm: string }) {
  const { t } = useI18n();
  const rows = [
    ...rules.map((rule) => ({ key: rule.key, met: rule.test(password) })),
    { key: "match", met: password.length > 0 && password === confirm },
  ];

  return (
    <div className="rounded-lg border border-line bg-surface-2 p-3">
      <p className="text-xs font-medium">{t("auth.rules.title")}</p>
      <ul className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
        {rows.map((row) => (
          <li key={row.key} className={cn("flex items-center gap-1.5", row.met ? "text-success" : "text-muted")}>
            {row.met ? <Check className="size-3.5 shrink-0" aria-hidden /> : <Circle className="size-3.5 shrink-0" aria-hidden />}
            <span>{t(`auth.rules.${row.key}`)}</span>
            <span className="sr-only">{row.met ? "✓" : "✗"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
