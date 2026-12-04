"use client";

import { useState } from "react";
import {
  AtSign,
  Bell,
  Check,
  MessageCircle,
  MessageSquare,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import type {
  SimulatedNotification,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { EchoAvatar } from "./EchoAvatar";
import { formatEchoTimestamp } from "./format";

interface NotificationPanelProps {
  notifications: readonly SimulatedNotification[];
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  onOpenTarget: (notification: SimulatedNotification) => void;
}

type NotificationFilter = "all" | "alerts" | "interactions";

const NOTIFICATION_ICONS: Record<
  SimulatedNotification["type"],
  React.ComponentType<{ className?: string }>
> = {
  mention: AtSign,
  comment: MessageCircle,
  message: MessageSquare,
  follow: UserPlus,
  security_alert: ShieldAlert,
};

export function NotificationPanel({
  notifications,
  profileMap,
  onOpenTarget,
}: NotificationPanelProps) {
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>([]);

  const acknowledgedSet = new Set(acknowledgedIds);

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "alerts") return n.type === "security_alert";
    if (filter === "interactions") return n.type !== "security_alert";
    return true;
  });

  const handleOpen = (notification: SimulatedNotification) => {
    if (!acknowledgedSet.has(notification.id)) {
      setAcknowledgedIds((prev) => [...prev, notification.id]);
    }
    onOpenTarget(notification);
  };

  return (
    <section aria-labelledby="notifications-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="notifications-heading"
            className="text-lg font-semibold text-white"
          >
            Notifications
          </h2>
          <p className="text-xs text-slate-400">
            Recent simulated account alerts and interactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter notifications"
            className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs"
          >
            {(
              [
                ["all", "All"],
                ["alerts", "Alerts"],
                ["interactions", "Interactions"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  filter === key
                    ? "bg-violet-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-300">
            {filteredNotifications.length} shown
          </span>
        </div>
      </div>

      {filteredNotifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <Bell className="mx-auto h-6 w-6 text-slate-500" />
          <p className="mt-2 text-sm font-medium text-slate-200">
            No notifications match this view.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredNotifications.map((notification) => {
            const Icon = NOTIFICATION_ICONS[notification.type];
            const actor = notification.actorId
              ? profileMap.get(notification.actorId)
              : undefined;
            const isAlert = notification.type === "security_alert";
            const isRead = acknowledgedSet.has(notification.id);

            return (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={() => handleOpen(notification)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    isAlert
                      ? "border-amber-500/35 bg-amber-500/10 hover:border-amber-400/50"
                      : isRead
                        ? "border-slate-800/70 bg-slate-900/50 hover:border-slate-700"
                        : "border-violet-500/30 bg-slate-900/85 hover:border-violet-400/50"
                  }`}
                >
                  {actor ? (
                    <EchoAvatar
                      src={actor.avatar}
                      alt={actor.displayName}
                      size="md"
                      verificationStatus={actor.verificationStatus}
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30">
                      <Icon className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-300">
                        <Icon className="h-3.5 w-3.5" />
                        {notification.type.replace("_", " ")}
                      </span>
                      <div className="flex items-center gap-2">
                        {isRead && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <Check className="h-3 w-3" />
                            Reviewed
                          </span>
                        )}
                        <time
                          dateTime={notification.timestamp}
                          className="text-[11px] text-slate-400"
                        >
                          {formatEchoTimestamp(notification.timestamp)}
                        </time>
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-slate-100">
                      {notification.message}
                    </p>
                    {notification.targetType && (
                      <p className="mt-1.5 text-xs font-medium text-violet-300">
                        Inspect {notification.targetType} →
                      </p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
