"use client";

import { AlertTriangle, ArrowUp, CheckCircle2, CircleDashed, CircleSlash, Clock, Flame, Loader, Minus, UserCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { Availability, WorkPriority, WorkStatus } from "@/lib/types";
import { Badge, type Tone } from "@/components/ui/core";

// Every state has its own icon and label, so it never depends on colour alone.
const statusStyle: Record<WorkStatus, { tone: Tone; icon: typeof Clock }> = {
  Pending: { tone: "neutral", icon: Clock },
  InProgress: { tone: "info", icon: Loader },
  Completed: { tone: "success", icon: CheckCircle2 },
};

export function StatusBadge({ status, overdue }: { status: WorkStatus; overdue?: boolean }) {
  const { t } = useI18n();
  const style = statusStyle[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge tone={style.tone} icon={style.icon}>
        {t(`status.${status}`)}
      </Badge>
      {overdue ? (
        <Badge tone="danger" icon={AlertTriangle}>
          {t("status.Overdue")}
        </Badge>
      ) : null}
    </span>
  );
}

const priorityStyle: Record<WorkPriority, { tone: Tone; icon: typeof Clock }> = {
  Urgent: { tone: "danger", icon: Flame },
  High: { tone: "warning", icon: ArrowUp },
  Normal: { tone: "neutral", icon: Minus },
};

export function PriorityBadge({ priority }: { priority: WorkPriority }) {
  const { t } = useI18n();
  const style = priorityStyle[priority];
  return (
    <Badge tone={style.tone} icon={style.icon}>
      {t(`priority.${priority}`)}
    </Badge>
  );
}

const availabilityStyle: Record<Availability, { tone: Tone; icon: typeof Clock }> = {
  Available: { tone: "success", icon: UserCheck },
  Busy: { tone: "info", icon: CircleDashed },
  AtCapacity: { tone: "warning", icon: AlertTriangle },
  Unavailable: { tone: "neutral", icon: CircleSlash },
};

export function AvailabilityBadge({ availability }: { availability: Availability }) {
  const { t } = useI18n();
  const style = availabilityStyle[availability];
  return (
    <Badge tone={style.tone} icon={style.icon}>
      {t(`availability.${availability}`)}
    </Badge>
  );
}
