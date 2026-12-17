"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Notice } from "@/components/shell/auth-shell";
import { Button } from "@/components/ui/core";
import { Field, Input } from "@/components/ui/form";

export default function ForgotPasswordPage() {
  const { t, errorText } = useI18n();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      setEmail("");
      setSent(true);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">{t("auth.forgotTitle")}</h1>
      <p className="mb-5 mt-1 text-sm text-muted">{t("auth.forgotHint")}</p>

      {sent ? (
        // The same message whether or not the address is registered, so the form cannot be used to probe for accounts.
        <Notice tone="success">{t("auth.forgotSent")}</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Field label={t("auth.email")}>
            {(props) => (
              <Input
                {...props}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                dir="ltr"
                autoFocus
                required
              />
            )}
          </Field>
          <Button type="submit" variant="primary" icon={Mail} loading={busy} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} className="w-full">
            {t("auth.sendLink")}
          </Button>
        </form>
      )}

      <p className="mt-5 text-center text-sm">
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t("auth.backToLogin")}
        </Link>
      </p>
    </div>
  );
}
