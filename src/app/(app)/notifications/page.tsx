"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { api, withQuery } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { AppNotification, Paged } from "@/lib/types";
import { useRefreshNotifications } from "@/components/shell/notification-bell";
import { NotificationRow, notificationHref } from "@/components/shell/notification-row";
import { Button, Card, EmptyState, ErrorState, IconButton, LoadingRows, PageHeader } from "@/components/ui/core";
import { Chip } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";

export default function NotificationsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const refresh = useRefreshNotifications();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const { data, error, isLoading, mutate } = useApi<Paged<AppNotification>>(
    withQuery("/notifications", { unreadOnly: unreadOnly || undefined, page, pageSize: 20 }),
  );

  const markRead = async (id?: number) => {
    await api.post(id ? `/notifications/${id}/read` : "/notifications/read-all").catch(() => {});
    await refresh();
  };

  const open = async (note: AppNotification) => {
    if (!note.isRead) await markRead(note.id);
    const href = notificationHref(note);
    if (href) router.push(href);
  };

  return (
    <>
      <PageHeader
        title={t("notifications.title")}
        subtitle={t("notifications.subtitle")}
        actions={
          <Button icon={CheckCheck} onClick={() => void markRead()}>
            {t("topbar.markAllRead")}
          </Button>
        }
      />
      <div className="mb-3">
        <Chip
          active={unreadOnly}
          onClick={() => {
            setUnreadOnly(!unreadOnly);
            setPage(1);
          }}
        >
          {t("notifications.unreadOnly")}
        </Chip>
      </div>
      <Card className="overflow-hidden">
        {error ? (
          <ErrorState error={error} onRetry={() => void mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={6} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={Bell} title={t("notifications.empty")} />
        ) : (
          <>
            {data.items.map((note) => (
              <NotificationRow
                key={note.id}
                note={note}
                onOpen={() => void open(note)}
                action={note.isRead ? null : <IconButton label={t("notifications.markRead")} icon={Check} onClick={() => void markRead(note.id)} />}
              />
            ))}
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
