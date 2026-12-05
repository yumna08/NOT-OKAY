"use client";

import Link from "next/link";
import {
  Bell,
  Compass,
  Home,
  LogOut,
  MessageSquare,
  Radar,
  Search,
  User,
  X,
} from "lucide-react";
import type { EchoSection } from "./types";

interface EchoSidebarProps {
  activeSection: EchoSection;
  unreadNotifications: number;
  conversationCount: number;
  discoveredCluesCount: number;
  totalCluesCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: EchoSection) => void;
  onOpenMyProfile: () => void;
}

interface NavItem {
  id: EchoSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  complete?: boolean;
}

export function EchoSidebar({
  activeSection,
  unreadNotifications,
  conversationCount,
  discoveredCluesCount,
  totalCluesCount,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onOpenMyProfile,
}: EchoSidebarProps) {
  const investigationComplete =
    totalCluesCount > 0 && discoveredCluesCount >= totalCluesCount;

  const navItems: NavItem[] = [
    { id: "feed", label: "Home / Feed", icon: Home },
    { id: "explore", label: "Explore", icon: Compass },
    {
      id: "messages",
      label: "Messages",
      icon: MessageSquare,
      badge: conversationCount > 0 ? conversationCount : undefined,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
    { id: "profile", label: "My Profile", icon: User },
    {
      id: "investigation",
      label: "Investigation",
      icon: Search,
      badge: `${discoveredCluesCount}/${totalCluesCount}`,
      complete: investigationComplete,
    },
  ];

  const handleClick = (item: NavItem) => {
    if (item.id === "profile") {
      onOpenMyProfile();
    } else {
      onSelectSection(item.id);
    }
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#9E6899] to-[#5B3765] text-white shadow-sm shadow-[#5B3765]/40">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight text-slate-50">
                Not Okay
              </p>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#F3CCDE]/85">
                Simulation Sandbox
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Not Okay simulation navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeSection === item.id ||
              (activeSection === "post" && item.id === "feed");

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleClick(item)}
                aria-current={isActive ? "page" : undefined}
                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] ${
                  isActive
                    ? "bg-gradient-to-r from-[#5B3765]/75 to-[#9E6899]/35 text-white ring-1 ring-[#D6A8C4]/45"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4.5 w-4.5 ${
                      isActive
                        ? "text-[#F3CCDE]"
                        : "text-slate-400 group-hover:text-slate-200"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${
                      item.complete
                        ? "bg-emerald-500/20 text-emerald-200 ring-emerald-500/35"
                        : "bg-violet-500/20 text-violet-200 ring-violet-500/30"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-800/90 pt-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-400">
          <p className="font-medium text-slate-200">Fictional Sandbox</p>
          <p className="mt-1 leading-relaxed">
            All profiles, posts, and messages are simulated for digital safety
            learning.
          </p>
        </div>

        <Link
          href="/cases"
          className="flex w-full items-center gap-3 rounded-xl border border-slate-800 px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          <LogOut className="h-4 w-4 text-slate-400" />
          <span>Exit to Missions</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-slate-950/90 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {navContent}
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Not Okay navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-800 bg-slate-950 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
