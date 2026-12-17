"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Notice } from "@/components/shell/auth-shell";
import { Button } from "@/components/ui/core";
import { Field, PasswordInput } from "@/components/ui/form";
import { PasswordRules, passwordMeetsRules } from "@/components/ui/password-rules";

export default function ResetPasswordPage() {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const userId = params.get("uid");
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/reset-password", { userId, token, newPassword: password });
      setPassword("");
      setConfirm("");
      router.replace("/login?reset=1");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  const backLink = (
    <p className="mt-5 text-center text-sm">
      <Link href="/login" className="font-medium text-primary hover:underline">
        {t("auth.backToLogin")}
      </Link>
    </p>
  );

  if (!userId || !token) {
    return (
      <div>
        <h1 className="mb-4 text-xl font-semibold tracking-tight">{t("auth.resetTitle")}</h1>
        <Notice tone="danger">{t("auth.resetInvalid")}</Notice>
        {backLink}
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">{t("auth.resetTitle")}</h1>
      <p className="mb-5 mt-1 text-sm text-muted">{t("auth.resetHint")}</p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <Field label={t("auth.newPassword")}>
          {(props) => (
            <PasswordInput {...props} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" autoFocus />
          )}
        </Field>
        <Field label={t("auth.confirmPassword")}>
          {(props) => (
            <PasswordInput {...props} value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" />
          )}
        </Field>
        <PasswordRules password={password} confirm={confirm} />
        <Button type="submit" variant="primary" loading={busy} disabled={!passwordMeetsRules(password) || password !== confirm} className="w-full">
          {t("auth.changeSubmit")}
        </Button>
      </form>
      {backLink}
    </div>
  );
}
