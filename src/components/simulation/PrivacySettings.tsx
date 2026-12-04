"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import type { SimulatedPrivacySetting } from "@/features/echo/types/echo.types";

interface PrivacySettingsProps {
  missionId: string;
  profileId: string;
  profileUsername: string;
  settings: readonly SimulatedPrivacySetting[];
}

const PRIVACY_STORAGE_PREFIX = "echo:privacy-practice:v1:";

const listeners = new Set<() => void>();
const snapshotCache = new Map<string, { raw: string | null; value: string[] }>();
const EMPTY_SELECTIONS: string[] = [];

function emitPrivacyChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(PRIVACY_STORAGE_PREFIX)) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getStorageKey(missionId: string, profileId: string): string {
  return `${PRIVACY_STORAGE_PREFIX}${missionId}:${profileId}`;
}

function getClientSecuredIds(
  missionId: string,
  profileId: string,
  validIds: ReadonlySet<string>
): string[] {
  const key = getStorageKey(missionId, profileId);
  let raw: string | null = null;
  if (typeof window !== "undefined") {
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = null;
    }
  }

  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) {
    return cached.value;
  }

  let parsedList: string[] = [];
  if (raw) {
    try {
      const data = JSON.parse(raw) as unknown;
      if (Array.isArray(data)) {
        parsedList = data.filter(
          (id): id is string => typeof id === "string" && validIds.has(id)
        );
      }
    } catch {
      parsedList = [];
    }
  }

  snapshotCache.set(key, { raw, value: parsedList });
  return parsedList;
}

const CATEGORY_EXPLANATIONS: Record<
  SimulatedPrivacySetting["category"],
  { riskyConsequence: string; saferOutcome: string }
> = {
  visibility: {
    riskyConsequence:
      "Anyone on the open web can view posts, daily patterns, and personal details to build a profile.",
    saferOutcome:
      "Limiting visibility to approved contacts drastically reduces unwanted scraping and stranger tracking.",
  },
  location: {
    riskyConsequence:
      "Automatic GPS tags reveal exact hangouts, commute routes, and when a residence is empty.",
    saferOutcome:
      "Turning off default location tagging prevents real-time whereabouts from leaking on every upload.",
  },
  contact: {
    riskyConsequence:
      "Publicly exposed email addresses or recovery hints make phishing and account takeover attempts much easier.",
    saferOutcome:
      "Hiding personal contact details from your profile card cuts off unsolicited contact and social engineering.",
  },
  tagging: {
    riskyConsequence:
      "Auto-approved tags let others link your handle to photos or locations you didn't review first.",
    saferOutcome:
      "Requiring manual approval gives you control over what appears alongside your profile.",
  },
  security: {
    riskyConsequence:
      "Weak security controls increase the chance of unauthorized account access.",
    saferOutcome:
      "Stronger verification controls help protect your account from unauthorized sign-ins.",
  },
};

const RISK_BADGE_STYLES = {
  safe: "border-emerald-500/35 bg-emerald-500/15 text-emerald-200",
  warning: "border-amber-500/35 bg-amber-500/15 text-amber-200",
  exposed: "border-rose-500/40 bg-rose-500/15 text-rose-200",
} as const;

export function PrivacySettings({
  missionId,
  profileId,
  profileUsername,
  settings,
}: PrivacySettingsProps) {
  const validIds = useMemo(
    () => new Set(settings.map((s) => s.id)),
    [settings]
  );

  const securedIds = useSyncExternalStore(
    subscribe,
    () => getClientSecuredIds(missionId, profileId, validIds),
    () => EMPTY_SELECTIONS
  );

  const securedSet = new Set(securedIds);

  const toggleSetting = (settingId: string) => {
    if (typeof window === "undefined") return;
    const key = getStorageKey(missionId, profileId);
    const next = new Set(getClientSecuredIds(missionId, profileId, validIds));
    if (next.has(settingId)) {
      next.delete(settingId);
    } else {
      next.add(settingId);
    }
    try {
      window.localStorage.setItem(key, JSON.stringify([...next]));
    } catch {
      // Ignore storage errors safely
    }
    emitPrivacyChange();
  };

  const resetAll = () => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(getStorageKey(missionId, profileId));
    } catch {
      // Ignore storage errors safely
    }
    emitPrivacyChange();
  };

  const securedCount = settings.filter(
    (s) => s.riskLevel === "safe" || securedSet.has(s.id)
  ).length;
  const totalCount = settings.length;
  const protectionPct =
    totalCount === 0 ? 100 : Math.round((securedCount / totalCount) * 100);
  const allProtected = totalCount > 0 && securedCount === totalCount;

  return (
    <section
      aria-labelledby="privacy-settings-heading"
      data-echo-privacy-panel={profileId}
      className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="privacy-settings-heading"
            className="flex items-center gap-2 text-sm font-semibold text-white"
          >
            <Lock className="h-4 w-4 text-violet-400" />
            Interactive Privacy Simulator (@{profileUsername})
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Test switching exposed settings to safer configurations and observe
            the security impact.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
              allProtected
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                : "border-blue-500/35 bg-blue-500/15 text-blue-200"
            }`}
          >
            {securedCount}/{totalCount} Safer ({protectionPct}%)
          </span>

          {securedIds.length > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={protectionPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Simulated account privacy protection"
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            allProtected
              ? "bg-gradient-to-r from-emerald-500 to-teal-400"
              : "bg-gradient-to-r from-violet-500 to-blue-500"
          }`}
          style={{ width: `${protectionPct}%` }}
        />
      </div>

      <ul className="mt-4 space-y-3">
        {settings.map((setting) => {
          const isHardened =
            setting.riskLevel === "safe" || securedSet.has(setting.id);
          const effectiveRisk = isHardened ? "safe" : setting.riskLevel;
          const guidance = CATEGORY_EXPLANATIONS[setting.category];

          return (
            <li
              key={setting.id}
              data-echo-privacy-id={setting.id}
              data-echo-investigatable={String(setting.investigatable)}
              className={`rounded-xl border p-4 transition-colors ${
                isHardened
                  ? "border-emerald-500/30 bg-emerald-500/5"
                  : "border-slate-800 bg-slate-950/60"
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-white">
                      {setting.label}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${RISK_BADGE_STYLES[effectiveRisk]}`}
                    >
                      {isHardened ? (
                        <ShieldCheck className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {isHardened ? "Protected" : setting.riskLevel}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-slate-300">
                    <span className="font-medium text-slate-400">
                      Active setting:
                    </span>{" "}
                    <span
                      className={
                        isHardened
                          ? "font-medium text-emerald-200"
                          : "font-medium text-rose-200"
                      }
                    >
                      {isHardened
                        ? setting.recommendedValue
                        : setting.currentValue}
                    </span>
                  </p>
                </div>

                {setting.riskLevel !== "safe" && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isHardened}
                    onClick={() => toggleSetting(setting.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                      isHardened
                        ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        : "bg-violet-600 text-white hover:bg-violet-500"
                    }`}
                  >
                    {isHardened ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Safer Applied (Revert)</span>
                      </>
                    ) : (
                      <span>Apply Safer Setting</span>
                    )}
                  </button>
                )}
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-800/80 bg-slate-900/75 p-2.5 text-xs">
                <Info
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    isHardened ? "text-emerald-400" : "text-amber-400"
                  }`}
                />
                <p className="leading-relaxed text-slate-300">
                  {isHardened
                    ? guidance.saferOutcome
                    : guidance.riskyConsequence}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
