"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import { forgetSession, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Notice } from "@/components/shell/auth-shell";
import { Button, cn } from "@/components/ui/core";
import { Field, Input, PasswordInput } from "@/components/ui/form";
import { Splash } from "@/components/ui/splash";

export default function LoginPage() {
  const { t, errorText } = useI18n();
  const { status, user, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const switching = params.get("switch") === "1";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Changing the key replays the shake animation on every failed attempt.
  const [attempt, setAttempt] = useState(0);

  const alreadyIn = status === "authenticated" && !switching;

  useEffect(() => {
    if (alreadyIn) router.replace(user?.mustChangePassword ? "/change-password" : "/dashboard");
  }, [alreadyIn, user, router]);

  useEffect(() => {
    if (status === "anonymous") forgetSession();
  }, [status]);

  if (status === "loading" || alreadyIn) return <Splash />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await login(identifier.trim(), password);
      // The router keeps this page's state alive after leaving it. Clear it, so coming back through
      // "Switch user" shows an empty, usable form and the password does not linger in memory.
      setIdentifier("");
      setPassword("");
      setAttempt(0);
      router.replace(next.mustChangePassword ? "/change-password" : "/dashboard");
    } catch (failure) {
      setPassword("");
      setError(errorText(failure));
      setAttempt((current) => current + 1);
    } finally {
      setBusy(false);
    }
  };

  const signedInAs = switching && status === "authenticated" ? user : null;

  return (
    <div key={attempt} className={cn(attempt > 0 && "animate-shake")}>
      <h1 className="text-xl font-semibold tracking-tight">{signedInAs ? t("auth.switchTitle") : t("auth.signIn")}</h1>
      <p className="mb-5 mt-1 text-sm text-muted">
        {signedInAs ? t("auth.switchHint", { name: signedInAs.fullName }) : t("auth.signInHint")}
      </p>

      {error ? (
        <Notice tone="danger">{error}</Notice>
      ) : params.get("expired") === "1" ? (
        <Notice tone="info">{t("auth.sessionExpired")}</Notice>
      ) : params.get("signedout") === "1" ? (
        <Notice tone="success">{t("auth.signedOut")}</Notice>
      ) : params.get("reset") === "1" ? (
        <Notice tone="success">{t("auth.resetDone")}</Notice>
      ) : null}

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t("auth.identifier")}>
          {(props) => (
            <Input
              {...props}
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              dir="ltr"
              autoFocus
              required
            />
          )}
        </Field>
        <Field label={t("auth.password")}>
          {(props) => (
            <PasswordInput
              {...props}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          )}
        </Field>

        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
            {t("auth.forgot")}
          </Link>
        </div>

        <Button type="submit" variant="primary" icon={LogIn} loading={busy} disabled={!identifier.trim() || !password} className="w-full">
          {busy ? t("auth.signingIn") : t("auth.signIn")}
        </Button>
        {signedInAs ? (
          <Button className="w-full" disabled={busy} onClick={() => router.replace("/dashboard")}>
            {t("common.cancel")}
          </Button>
        ) : null}
      </form>
    </div>
  );
}
