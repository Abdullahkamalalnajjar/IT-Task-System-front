"use client";

import { useState } from "react";
import { KeyRound, Pencil, Power, PowerOff, Search, Send, ShieldCheck, Trash2, UserCog, UserPlus, UserRound, Users } from "lucide-react";
import { useSWRConfig } from "swr";
import { api, withQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { useApi, useDebounced, useSystemSettings } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { PERMISSIONS, type Paged, type Role, type User, type UserStats } from "@/lib/types";
import { RequirePermission } from "@/components/shell/guards";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, IconButton, LoadingRows, PageHeader, StatCard } from "@/components/ui/core";
import { Field, Input, Select, Toggle } from "@/components/ui/form";
import { ConfirmDialog, Dialog } from "@/components/ui/overlay";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";

const roles: Role[] = ["Administrator", "Manager", "Employee"];
const roleTone = { Administrator: "danger", Manager: "info", Employee: "neutral" } as const;

/** Refetches every list that shows users or depends on who can be assigned work. */
function useRefreshUsers() {
  const { mutate } = useSWRConfig();
  return () =>
    mutate((key) => typeof key === "string" && ["/users", "/employees", "/dashboard/team", "/lookups/assignees"].some((prefix) => key.startsWith(prefix)));
}

function UserForm({ user, isSelf, onClose }: { user?: User; isSelf: boolean; onClose: () => void }) {
  const { t, errorText } = useI18n();
  const toast = useToast();
  const refresh = useRefreshUsers();
  const { data: settings } = useSystemSettings();

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [userName, setUserName] = useState(user?.userName ?? "");
  const [role, setRole] = useState<Role>(user?.role ?? "Employee");
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [isUnavailable, setIsUnavailable] = useState(user?.isUnavailable ?? false);
  const [maxActive, setMaxActive] = useState(user?.maxActiveTasks ? String(user.maxActiveTasks) : "");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());
  const limit = maxActive === "" ? null : Number(maxActive);
  const limitValid = limit === null || (Number.isInteger(limit) && limit >= 1 && limit <= 100);
  const invalid = !fullName.trim() || !emailValid || !limitValid || (Boolean(user) && !userName.trim());

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (invalid || busy) return;
    setBusy(true);
    setError(null);
    const body = {
      fullName: fullName.trim(),
      email: email.trim(),
      userName: userName.trim() || null,
      role,
      isActive,
      isUnavailable,
      maxActiveTasks: limit,
    };
    try {
      if (user) {
        await api.put(`/users/${user.id}`, body);
        toast.success(t("users.updated"));
      } else {
        const saved = await api.post<{ user: User; emailSent: boolean }>("/users", body);
        if (saved.emailSent) toast.success(t("users.created"));
        else toast.error(t("users.createdNoEmail"));
      }
      await refresh();
      onClose();
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={busy ? () => {} : onClose}
      title={user ? t("users.edit") : t("users.add")}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="user-form" variant="primary" loading={busy}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger sm:col-span-2">
            {error}
          </p>
        ) : null}
        <Field label={t("users.fullName")} required error={submitted && !fullName.trim() ? t("common.required") : null} className="sm:col-span-2">
          {(props) => <Input {...props} value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={150} autoFocus />}
        </Field>
        <Field label={t("users.email")} required error={submitted && !emailValid ? t("common.required") : null}>
          {(props) => <Input {...props} type="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={256} />}
        </Field>
        <Field
          label={t("users.username")}
          required={Boolean(user)}
          hint={user ? undefined : t("users.usernameHint")}
          error={submitted && user && !userName.trim() ? t("common.required") : null}
        >
          {(props) => <Input {...props} dir="ltr" value={userName} onChange={(event) => setUserName(event.target.value)} maxLength={64} autoCapitalize="none" spellCheck={false} />}
        </Field>
        <Field label={t("users.role")} hint={t(`roles.${role}Hint`)} className="sm:col-span-2">
          {(props) => (
            // Nobody changes their own role: it would let the last manager lock everyone out.
            <Select {...props} value={role} onChange={(event) => setRole(event.target.value as Role)} disabled={isSelf}>
              {roles.map((value) => (
                <option key={value} value={value}>
                  {t(`roles.${value}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label={t("users.maxActive")}
          hint={`${t("users.maxActiveHint")}${settings ? ` (${settings.maxActiveTasks})` : ""}`}
          error={submitted && !limitValid ? "1–100" : null}
        >
          {(props) => <Input {...props} type="number" min={1} max={100} inputMode="numeric" value={maxActive} onChange={(event) => setMaxActive(event.target.value)} />}
        </Field>
        <div className="space-y-3 self-end pb-1">
          <Toggle checked={isUnavailable} onChange={setIsUnavailable} label={t("users.unavailable")} />
          {user && !isSelf ? <Toggle checked={isActive} onChange={setIsActive} label={t("common.active")} /> : null}
        </div>
        {user ? null : (
          <p className="flex items-start gap-2 rounded-lg bg-info-soft px-3 py-2.5 text-xs text-info sm:col-span-2">
            <KeyRound className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t("users.credentialsNote")}
          </p>
        )}
      </form>
    </Dialog>
  );
}

type Pending = { type: "resend" | "toggle" | "delete"; user: User };

function UsersList() {
  const { t, lang } = useI18n();
  const { user: me } = useAuth();
  const toast = useToast();
  const refresh = useRefreshUsers();

  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ user?: User } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const debouncedSearch = useDebounced(search);

  const stats = useApi<UserStats>("/users/stats");
  const { data, error, isLoading, mutate } = useApi<Paged<User>>(
    withQuery("/users", { search: debouncedSearch.trim(), role, isActive: active, page, pageSize: 20 }),
  );

  const run = async () => {
    if (!pending) return;
    const { type, user } = pending;
    try {
      if (type === "resend") {
        const result = await api.post<{ emailSent: boolean }>(`/users/${user.id}/resend-credentials`);
        if (result.emailSent) toast.success(t("users.resent"));
        else toast.error(t("users.resentNoEmail"));
      } else if (type === "toggle") {
        await api.patch(`/users/${user.id}/status`, { isActive: !user.isActive });
        toast.success(user.isActive ? t("users.deactivated") : t("users.activated"));
      } else {
        await api.delete(`/users/${user.id}`);
        toast.success(t("users.deletedToast"));
      }
      await refresh();
    } catch (failure) {
      toast.failure(failure);
    }
  };

  const confirmText: Record<Pending["type"], (user: User) => { title: string; message?: string; label: string; danger: boolean }> = {
    resend: (user) => ({ title: t("users.resendTitle", { name: user.fullName }), message: t("users.resendHint"), label: t("users.resend"), danger: false }),
    toggle: (user) =>
      user.isActive
        ? { title: t("users.deactivateTitle", { name: user.fullName }), message: t("users.deactivateHint"), label: t("users.deactivate"), danger: true }
        : { title: `${t("users.activate")}: ${user.fullName}`, label: t("users.activate"), danger: false },
    delete: (user) => ({ title: t("users.deleteTitle", { name: user.fullName }), message: t("users.deleteHint"), label: t("common.delete"), danger: true }),
  };
  const confirm = pending ? confirmText[pending.type](pending.user) : null;
  const heading = "px-4 py-2.5 text-start text-xs font-medium text-muted";
  const filtered = Boolean(search || role || active);

  return (
    <>
      <PageHeader
        title={t("users.title")}
        subtitle={t("users.subtitle")}
        actions={
          <Button variant="primary" icon={UserPlus} onClick={() => setForm({})}>
            {t("users.add")}
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("users.total")} value={stats.data?.total} hint={stats.data ? `${stats.data.active} ${t("common.active")} · ${stats.data.inactive} ${t("common.inactive")}` : undefined} icon={Users} tone="info" />
        <StatCard label={t("users.administrators")} value={stats.data?.administrators} icon={ShieldCheck} tone="danger" />
        <StatCard label={t("users.managers")} value={stats.data?.managers} icon={UserCog} tone="info" />
        <StatCard label={t("users.employees")} value={stats.data?.employees} icon={UserRound} />
      </div>

      <Card className="mb-4 flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t("users.searchPlaceholder")}
            aria-label={t("common.search")}
            className="ps-9"
          />
        </div>
        <Select
          value={role}
          onChange={(event) => {
            setRole(event.target.value);
            setPage(1);
          }}
          aria-label={t("users.role")}
          className="w-auto"
        >
          <option value="">{t("users.anyRole")}</option>
          {roles.map((value) => (
            <option key={value} value={value}>
              {t(`roles.${value}`)}
            </option>
          ))}
        </Select>
        <Select
          value={active}
          onChange={(event) => {
            setActive(event.target.value);
            setPage(1);
          }}
          aria-label={t("common.status")}
          className="w-auto"
        >
          <option value="">{t("users.anyStatus")}</option>
          <option value="true">{t("common.active")}</option>
          <option value="false">{t("common.inactive")}</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        {error ? (
          <ErrorState error={error} onRetry={() => void mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={6} />
        ) : data.items.length === 0 ? (
          <EmptyState hint={filtered ? t("common.noResultsHint") : undefined} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-surface-2">
                  <tr>
                    <th className={heading}>{t("common.name")}</th>
                    <th className={heading}>{t("users.username")}</th>
                    <th className={heading}>{t("users.role")}</th>
                    <th className={heading}>{t("common.status")}</th>
                    <th className={heading}>{t("users.lastLogin")}</th>
                    <th className={heading}>{t("users.createdAt")}</th>
                    <th className="px-4 py-2.5 text-end text-xs font-medium text-muted">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((user) => {
                    const isSelf = user.id === me?.id;
                    return (
                      <tr key={user.id} className="border-b border-line last:border-b-0">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={user.fullName} size="sm" />
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 font-medium">
                                <span className="truncate">{user.fullName}</span>
                                {isSelf ? <Badge tone="info">{t("common.you")}</Badge> : null}
                              </p>
                              <p className="truncate text-xs text-muted" dir="ltr">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs" dir="ltr">
                          {user.userName}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge tone={roleTone[user.role]}>{t(`roles.${user.role}`)}</Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="flex flex-wrap gap-1">
                            <Badge tone={user.isActive ? "success" : "neutral"} icon={user.isActive ? Power : PowerOff}>
                              {user.isActive ? t("common.active") : t("common.inactive")}
                            </Badge>
                            {user.mustChangePassword ? (
                              <Badge tone="warning" icon={KeyRound}>
                                {t("users.mustChange")}
                              </Badge>
                            ) : null}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-muted">{user.lastLoginUtc ? formatDateTime(user.lastLoginUtc, lang) : t("users.never")}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-muted">{formatDate(user.createdUtc, lang)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end">
                            <IconButton label={`${t("common.edit")}: ${user.fullName}`} icon={Pencil} onClick={() => setForm({ user })} />
                            {/* Acting on your own access is blocked here and refused by the API. */}
                            {isSelf ? null : (
                              <>
                                <IconButton label={`${t("users.resend")}: ${user.fullName}`} icon={Send} disabled={!user.isActive} onClick={() => setPending({ type: "resend", user })} />
                                <IconButton
                                  label={`${user.isActive ? t("users.deactivate") : t("users.activate")}: ${user.fullName}`}
                                  icon={user.isActive ? PowerOff : Power}
                                  onClick={() => setPending({ type: "toggle", user })}
                                />
                                <IconButton
                                  label={`${t("common.delete")}: ${user.fullName}`}
                                  icon={Trash2}
                                  className="hover:text-danger!"
                                  onClick={() => setPending({ type: "delete", user })}
                                />
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>

      {form ? <UserForm user={form.user} isSelf={form.user?.id === me?.id} onClose={() => setForm(null)} /> : null}
      <ConfirmDialog
        open={pending !== null}
        title={confirm?.title ?? ""}
        message={confirm?.message}
        confirmLabel={confirm?.label}
        danger={confirm?.danger}
        onConfirm={run}
        onClose={() => setPending(null)}
      />
    </>
  );
}

export default function UsersPage() {
  return (
    <RequirePermission permission={PERMISSIONS.usersManage}>
      <UsersList />
    </RequirePermission>
  );
}
