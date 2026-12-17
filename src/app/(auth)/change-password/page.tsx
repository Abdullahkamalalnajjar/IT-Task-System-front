"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Notice } from "@/components/shell/auth-shell";
import { Button } from "@/components/ui/core";
import { Field, PasswordInput } from "@/components/ui/form";
import { PasswordRules, passwordMeetsRules } from "@/components/ui/password-rules";
import { Splash } from "@/components/ui/splash";
import { useToast } from "@/components/ui/toast";

export default function ChangePasswordPage() {
  const { t, errorText } = useI18n();
  const { status, user, reload, logout } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated" || !user) return <Splash />;

  // Someone who signed in with a temporary password cannot go anywhere else until it is replaced.
  const forced = user.mustChangePassword;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/change-password", { currentPassword: current, newPassword: password });
      await reload();
      // The router keeps this page's state alive after leaving it: do not leave passwords behind.
      setCurrent("");
      setPassword("");
      setConfirm("");
      toast.success(t("auth.changeDone"));
      router.replace("/dashboard");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">{forced ? t("auth.forcedTitle") : t("auth.changeTitle")}</h1>
      <p className="mb-5 mt-1 text-sm text-muted">{forced ? t("auth.forcedHint") : t("auth.changeHint")}</p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <Notice tone="danger">{error}</Notice> : null}
        {/* Hidden username keeps password managers attaching the new password to the right account. */}
        <input type="text" name="username" autoComplete="username" value={user.userName} readOnly hidden />
        <Field label={t("auth.currentPassword")}>
          {(props) => (
            <PasswordInput {...props} value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" autoFocus />
          )}
        </Field>
        <Field label={t("auth.newPassword")}>
          {(props) => (
            <PasswordInput {...props} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
          )}
        </Field>
        <Field label={t("auth.confirmPassword")}>
          {(props) => (
            <PasswordInput {...props} value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" />
          )}
        </Field>
        <PasswordRules password={password} confirm={confirm} />
        <Button
          type="submit"
          variant="primary"
          loading={busy}
          disabled={!current || !passwordMeetsRules(password) || password !== confirm}
          className="w-full"
        >
          {t("auth.changeSubmit")}
        </Button>
        {forced ? (
          <Button className="w-full" disabled={busy} onClick={() => void logout()}>
            {t("topbar.logout")}
          </Button>
        ) : (
          <Button className="w-full" disabled={busy} onClick={() => router.back()}>
            {t("common.cancel")}
          </Button>
        )}
      </form>
    </div>
  );
}
