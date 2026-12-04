"use client";

import {
  AtSign,
  Bell,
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

interface NotificationListProps {
  notifications: readonly SimulatedNotification[];
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  onOpenTarget: (notification: SimulatedNotification) => void;
}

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

export function NotificationList({
  notifications,
  profileMap,
  onOpenTarget,
}: NotificationListProps) {
  return (
    <section aria-labelledby="notifications-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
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
        <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-300">
          {notifications.length} total
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <Bell className="mx-auto h-6 w-6 text-slate-500" />
          <p className="mt-2 text-sm font-medium text-slate-200">
            No notifications in this scenario.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {notifications.map((notification) => {
            const Icon = NOTIFICATION_ICONS[notification.type];
            const actor = notification.actorId
              ? profileMap.get(notification.actorId)
              : undefined;
            const isAlert = notification.type === "security_alert";

            return (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={() => onOpenTarget(notification)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    isAlert
                      ? "border-amber-500/35 bg-amber-500/10 hover:border-amber-400/50"
                      : "border-slate-800/90 bg-slate-900/75 hover:border-slate-700"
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
                      <time
                        dateTime={notification.timestamp}
                        className="text-[11px] text-slate-400"
                      >
                        {formatEchoTimestamp(notification.timestamp)}
                      </time>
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
