"use client";

import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useSWRConfig } from "swr";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { AppNotification, Paged } from "@/lib/types";
import { EmptyState } from "@/components/ui/core";
import { Menu } from "@/components/ui/menu";
import { NotificationRow, notificationHref } from "./notification-row";

const latestKey = "/notifications?pageSize=6";
const countKey = "/notifications/unread-count";

/** Refreshes every notification view after something was marked as read. */
export function useRefreshNotifications() {
  const { mutate } = useSWRConfig();
  return () => mutate((key) => typeof key === "string" && key.startsWith("/notifications"));
}

export function NotificationBell() {
  const { t } = useI18n();
  const router = useRouter();
  const refresh = useRefreshNotifications();
  // Polling is enough here: notifications are about work that changes a few times an hour.
  const { data: unread } = useApi<number>(countKey, { refreshInterval: 60_000 });
  const { data: latest } = useApi<Paged<AppNotification>>(latestKey, { refreshInterval: 60_000 });
  const count = unread ?? 0;

  const open = async (note: AppNotification, close: () => void) => {
    close();
    if (!note.isRead) {
      await api.post(`/notifications/${note.id}/read`).catch(() => {});
      void refresh();
    }
    const href = notificationHref(note);
    if (href) router.push(href);
  };

  const markAll = async () => {
    await api.post("/notifications/read-all").catch(() => {});
    void refresh();
  };

  return (
    <Menu
      className="w-[min(22rem,calc(100vw-1.5rem))] p-0"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={count > 0 ? `${t("nav.notifications")} (${count})` : t("nav.notifications")}
          title={t("nav.notifications")}
          className="relative inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-neutral-soft hover:text-fg"
        >
          <Bell className="size-[18px]" aria-hidden />
          {count > 0 ? (
            <span className="absolute end-0.5 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-white dark:text-[#06101f]">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <p className="text-sm font-semibold">{t("nav.notifications")}</p>
            {count > 0 ? (
              <button type="button" onClick={markAll} className="text-xs font-medium text-primary hover:underline">
                {t("topbar.markAllRead")}
              </button>
            ) : null}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {latest && latest.items.length > 0 ? (
              latest.items.map((note) => <NotificationRow key={note.id} note={note} onOpen={() => void open(note, close)} />)
            ) : (
              <EmptyState icon={Bell} title={t("topbar.noNotifications")} />
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              close();
              router.push("/notifications");
            }}
            className="block w-full border-t border-line px-3.5 py-2.5 text-center text-xs font-medium text-primary hover:bg-neutral-soft"
          >
            {t("topbar.viewAll")}
          </button>
        </>
      )}
    </Menu>
  );
}
