"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Shield, X } from "lucide-react";
import { useInvestigation } from "@/features/echo/hooks/useInvestigation";
import type {
  MissionNavSummary,
  PublicEchoMission,
  SimulatedNotification,
} from "@/features/echo/types/echo.types";
import type { DiscoveredClue } from "@/types/investigation";
import { EchoLearningAssistant } from "../ai/EchoLearningAssistant";
import { EchoRightPanel } from "./EchoRightPanel";
import { EchoSidebar } from "./EchoSidebar";
import { EchoTopbar, type MissionAccessSummary } from "./EchoTopbar";
import { ExploreView } from "./ExploreView";
import { InvestigationPanel } from "./InvestigationPanel";
import { MessageConversation } from "./MessageConversation";
import { NotificationPanel } from "./NotificationPanel";
import { PostDetail } from "./PostDetail";
import { SocialFeed } from "./SocialFeed";
import { UserProfile } from "./UserProfile";
import { deriveMissionTrendingTopics } from "./format";
import type { EchoNavigationState, EchoSection } from "./types";

interface ApiMissionOverview {
  id: string;
  status: string;
  accessible: boolean;
  unlockRequirement: string | null;
  puzzleIds: string[];
}

interface MissionsOverviewResponse {
  data?: {
    authenticated?: boolean;
    missions?: ApiMissionOverview[];
  };
}

interface EchoSpaceShellProps {
  mission: PublicEchoMission;
  missionSummaries: readonly MissionNavSummary[];
  initialSection?: EchoSection;
  initialProfileId?: string | null;
  initialPostId?: string | null;
  initialConversationId?: string | null;
}

function syncUrlQuery(missionId: string, nav: EchoNavigationState) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams();
  if (nav.section !== "feed") params.set("section", nav.section);
  if (nav.section === "profile" && nav.profileId) {
    params.set("profileId", nav.profileId);
  }
  if (nav.section === "post" && nav.postId) {
    params.set("postId", nav.postId);
  }
  if (nav.section === "messages" && nav.conversationId) {
    params.set("conversationId", nav.conversationId);
  }
  const qs = params.toString();
  const nextUrl = `/play/${missionId}/simulation${qs ? `?${qs}` : ""}`;
  window.history.replaceState(null, "", nextUrl);
}

export function EchoSpaceShell({
  mission,
  missionSummaries,
  initialSection = "feed",
  initialProfileId = null,
  initialPostId = null,
  initialConversationId = null,
}: EchoSpaceShellProps) {
  const focalProfile = mission.profiles[0];
  const focalProfileId = focalProfile?.id ?? "";

  const profileMap = useMemo(
    () => new Map(mission.profiles.map((p) => [p.id, p])),
    [mission.profiles]
  );

  const postMap = useMemo(
    () => new Map(mission.posts.map((p) => [p.id, p])),
    [mission.posts]
  );

  const {
    progress,
    collectingClueId,
    lastFeedback,
    dismissFeedback,
    getSourceSummary,
    collectSourceClue,
    resetProgress,
  } = useInvestigation(mission.id, mission.clueLeads);

  const sourceLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of mission.profiles) {
      map.set(`profile:${p.id}`, `@${p.username} (${p.displayName})`);
    }
    for (const post of mission.posts) {
      const author = profileMap.get(post.authorId);
      map.set(
        `post:${post.id}`,
        `Post by @${author?.username ?? post.authorId}`
      );
    }
    for (const conv of mission.conversations) {
      for (const msg of conv.messages) {
        const sender = profileMap.get(msg.senderId);
        map.set(
          `message:${msg.id}`,
          `${sender?.displayName ?? msg.senderId} · ${conv.title}`
        );
      }
    }
    return map;
  }, [mission.profiles, mission.posts, mission.conversations, profileMap]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileThreadOpen, setMobileThreadOpen] = useState(
    Boolean(initialConversationId)
  );
  const [backendAccess, setBackendAccess] = useState<{
    authenticated: boolean | null;
    missions: ApiMissionOverview[];
  }>({ authenticated: null, missions: [] });

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/missions", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as MissionsOverviewResponse;
      })
      .then((payload) => {
        if (cancelled || !payload?.data) return;
        setBackendAccess({
          authenticated:
            typeof payload.data.authenticated === "boolean"
              ? payload.data.authenticated
              : null,
          missions: Array.isArray(payload.data.missions)
            ? payload.data.missions
            : [],
        });
      })
      .catch(() => {
        // Non-blocking: local simulation continues cleanly even if backend overview is unreachable.
      });

    return () => {
      cancelled = true;
    };
  }, [mission.id]);

  const [nav, setNav] = useState<EchoNavigationState>(() => ({
    section: initialSection,
    profileId:
      initialProfileId && profileMap.has(initialProfileId)
        ? initialProfileId
        : focalProfileId || null,
    postId:
      initialPostId && postMap.has(initialPostId) ? initialPostId : null,
    conversationId:
      initialConversationId &&
      mission.conversations.some((c) => c.id === initialConversationId)
        ? initialConversationId
        : (mission.conversations[0]?.id ?? null),
    previousSection: "feed",
  }));

  const updateNav = (updater: (prev: EchoNavigationState) => EchoNavigationState) => {
    setNav((prev) => {
      const next = updater(prev);
      syncUrlQuery(mission.id, next);
      return next;
    });
  };

  const handleSelectSection = (section: EchoSection) => {
    updateNav((prev) => ({
      ...prev,
      section,
      previousSection:
        prev.section === "explore" ||
        prev.section === "profile" ||
        prev.section === "notifications"
          ? prev.section
          : "feed",
    }));
  };

  const handleOpenProfile = (profileId: string) => {
    if (!profileMap.has(profileId)) return;
    updateNav((prev) => ({
      ...prev,
      section: "profile",
      profileId,
      previousSection:
        prev.section === "explore" || prev.section === "notifications"
          ? prev.section
          : "feed",
    }));
  };

  const handleOpenPost = (postId: string) => {
    if (!postMap.has(postId)) return;
    updateNav((prev) => ({
      ...prev,
      section: "post",
      postId,
      previousSection:
        prev.section === "profile" ||
        prev.section === "explore" ||
        prev.section === "notifications"
          ? prev.section
          : "feed",
    }));
  };

  const handleSelectConversation = (conversationId: string) => {
    updateNav((prev) => ({
      ...prev,
      section: "messages",
      conversationId,
    }));
    setMobileThreadOpen(true);
  };

  const handleNotificationTarget = (notification: SimulatedNotification) => {
    if (!notification.targetType || !notification.targetId) return;

    if (notification.targetType === "profile") {
      handleOpenProfile(notification.targetId);
      return;
    }

    if (notification.targetType === "post") {
      handleOpenPost(notification.targetId);
      return;
    }

    if (notification.targetType === "message") {
      const matchedConversation = mission.conversations.find((c) =>
        c.messages.some((m) => m.id === notification.targetId)
      );
      if (matchedConversation) {
        handleSelectConversation(matchedConversation.id);
      } else {
        handleSelectSection("messages");
      }
    }
  };

  const handleSelectTopic = (topic: string) => {
    const cleanTerm = topic.replace(/^#/, "");
    setSearchQuery(cleanTerm);
    handleSelectSection("feed");
  };

  const handleInspectClueSource = (clue: DiscoveredClue) => {
    if (clue.sourceType === "profile") {
      handleOpenProfile(clue.sourceId);
      return;
    }
    if (clue.sourceType === "post") {
      handleOpenPost(clue.sourceId);
      return;
    }
    const matchedConversation = mission.conversations.find((c) =>
      c.messages.some((m) => m.id === clue.sourceId)
    );
    if (matchedConversation) {
      handleSelectConversation(matchedConversation.id);
    } else {
      handleSelectSection("messages");
    }
  };

  const trendingTopics = useMemo(
    () => deriveMissionTrendingTopics(mission.posts),
    [mission.posts]
  );

  const activeProfile =
    (nav.profileId ? profileMap.get(nav.profileId) : undefined) ?? focalProfile;
  const activePost = nav.postId ? postMap.get(nav.postId) : undefined;

  const missionAccessMap = useMemo(() => {
    const map = new Map<string, MissionAccessSummary>();
    for (const item of backendAccess.missions) {
      map.set(item.id, {
        accessible: item.accessible,
        unlockRequirement: item.unlockRequirement,
      });
    }
    return map;
  }, [backendAccess.missions]);

  const activeMissionMeta = useMemo(
    () => backendAccess.missions.find((item) => item.id === mission.id) ?? null,
    [backendAccess.missions, mission.id]
  );

  const backFromPostLabel =
    nav.previousSection === "profile"
      ? "Back to Profile"
      : nav.previousSection === "explore"
        ? "Back to Explore"
        : nav.previousSection === "notifications"
          ? "Back to Notifications"
          : "Back to Feed";

  return (
    <div className="relative min-h-screen bg-[#160F1D] text-[#FBF7FA]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(91,55,101,0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(91,55,101,0.34) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[320px]"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(158,104,153,0.16), transparent 65%)",
        }}
      />

      <div className="relative flex min-h-screen">
        <EchoSidebar
          activeSection={nav.section}
          unreadNotifications={mission.notifications.length}
          conversationCount={mission.conversations.length}
          discoveredCluesCount={progress.discoveredCount}
          totalCluesCount={progress.totalClues}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectSection={handleSelectSection}
          onOpenMyProfile={() => {
            if (focalProfileId) handleOpenProfile(focalProfileId);
          }}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <EchoTopbar
            mission={mission}
            missionSummaries={missionSummaries}
            focalProfile={focalProfile}
            searchQuery={searchQuery}
            unreadNotifications={mission.notifications.length}
            authenticated={backendAccess.authenticated}
            missionAccessMap={missionAccessMap}
            onSearchChange={(val) => {
              setSearchQuery(val);
              if (nav.section !== "feed" && val.trim().length > 0) {
                handleSelectSection("feed");
              }
            }}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenNotifications={() => handleSelectSection("notifications")}
            onOpenFocalProfile={() => {
              if (focalProfileId) handleOpenProfile(focalProfileId);
            }}
          />

          <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6">
            <main className="min-w-0 flex-1 space-y-5">
              {/* Mobile/tablet compact mission brief */}
              <div className="xl:hidden">
                <details className="rounded-xl border border-[#63476A]/75 bg-[#211629]/90 p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-[#FBF7FA]">
                    <span className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#D6A8C4]" />
                      Mission Brief
                    </span>
                    <span className="font-mono text-[11px] font-normal uppercase tracking-wider text-[#F3CCDE]">
                      Expand
                    </span>
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#FBF7FA]/90">
                    {mission.story}
                  </p>
                  {mission.contentWarning && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#9E6899]/40 bg-[#160F1D]/70 p-2.5 text-xs text-[#F3CCDE]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{mission.contentWarning}</span>
                    </div>
                  )}
                  <ol className="mt-2.5 space-y-1 text-xs text-[#D6A8C4]">
                    {mission.investigationObjectives.map((obj, idx) => (
                      <li key={obj}>
                        {idx + 1}. {obj}
                      </li>
                    ))}
                  </ol>
                </details>
              </div>

              {nav.section !== "investigation" ? (
                <div className="rounded-2xl border border-[#BA88AE]/55 bg-[#FBF7FA] p-4 text-[#38263D] shadow-[0_0_40px_rgba(91,55,101,0.22)] sm:p-6">
                  <div className="mb-4 flex items-center justify-between border-b border-[#EADCE7] pb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9E6899]">
                    <span>EchoSpace</span>
                    <span>{mission.title}</span>
                  </div>

                  {nav.section === "feed" && (
                    <SocialFeed
                      missionTitle={mission.title}
                      posts={mission.posts}
                      profileMap={profileMap}
                      searchQuery={searchQuery}
                      getPostSummary={(postId) => getSourceSummary("post", postId)}
                      onClearSearch={() => setSearchQuery("")}
                      onOpenProfile={handleOpenProfile}
                      onOpenPost={handleOpenPost}
                    />
                  )}

                  {nav.section === "explore" && (
                    <ExploreView
                      mission={mission}
                      trendingTopics={trendingTopics}
                      profileMap={profileMap}
                      getPostSummary={(postId) => getSourceSummary("post", postId)}
                      onOpenProfile={handleOpenProfile}
                      onOpenPost={handleOpenPost}
                      onSelectTopic={handleSelectTopic}
                    />
                  )}

                  {nav.section === "profile" && activeProfile && (
                    <UserProfile
                      profile={activeProfile}
                      allProfiles={mission.profiles}
                      userPosts={mission.posts.filter(
                        (p) => p.authorId === activeProfile.id
                      )}
                      profileMap={profileMap}
                      investigationSummary={getSourceSummary(
                        "profile",
                        activeProfile.id
                      )}
                      collectingClueId={collectingClueId}
                      getPostSummary={(postId) => getSourceSummary("post", postId)}
                      onCollectClue={collectSourceClue}
                      onOpenDashboard={() => handleSelectSection("investigation")}
                      onBackToFeed={() => handleSelectSection("feed")}
                      onSelectProfile={handleOpenProfile}
                      onOpenPost={handleOpenPost}
                    />
                  )}

                  {nav.section === "post" && (
                    <>
                      {activePost ? (
                        <PostDetail
                          post={activePost}
                          author={profileMap.get(activePost.authorId)}
                          profileMap={profileMap}
                          investigationSummary={getSourceSummary(
                            "post",
                            activePost.id
                          )}
                          collectingClueId={collectingClueId}
                          backLabel={backFromPostLabel}
                          onCollectClue={collectSourceClue}
                          onOpenDashboard={() =>
                            handleSelectSection("investigation")
                          }
                          onBack={() =>
                            handleSelectSection(
                              nav.previousSection === "profile"
                                ? "profile"
                                : nav.previousSection
                            )
                          }
                          onOpenProfile={handleOpenProfile}
                        />
                      ) : (
                        <div className="rounded-2xl border border-dashed border-[#D6A8C4] bg-white p-8 text-center">
                          <p className="text-sm font-medium text-[#38263D]">
                            Post not found in this mission.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleSelectSection("feed")}
                            className="mt-3 rounded-xl bg-[#5B3765] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#9E6899]"
                          >
                            Return to Feed
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {nav.section === "messages" && (
                    <MessageConversation
                      missionId={mission.id}
                      missionTitle={mission.title}
                      conversations={mission.conversations}
                      selectedConversationId={nav.conversationId}
                      focalProfileId={focalProfileId}
                      profileMap={profileMap}
                      mobileThreadOpen={mobileThreadOpen}
                      collectingClueId={collectingClueId}
                      getMessageSummary={(messageId) =>
                        getSourceSummary("message", messageId)
                      }
                      onSelectConversation={handleSelectConversation}
                      onBackToList={() => setMobileThreadOpen(false)}
                      onOpenProfile={handleOpenProfile}
                      onCollectClue={collectSourceClue}
                      onOpenDashboard={() => handleSelectSection("investigation")}
                    />
                  )}

                  {nav.section === "notifications" && (
                    <NotificationPanel
                      notifications={mission.notifications}
                      profileMap={profileMap}
                      onOpenTarget={handleNotificationTarget}
                    />
                  )}
                </div>
              ) : (
                <InvestigationPanel
                  mission={mission}
                  progress={progress}
                  sourceLabelMap={sourceLabelMap}
                  puzzleIds={activeMissionMeta?.puzzleIds}
                  isAuthenticated={backendAccess.authenticated}
                  accessStatus={activeMissionMeta?.status ?? null}
                  onReturnToFeed={() => handleSelectSection("feed")}
                  onInspectClueSource={handleInspectClueSource}
                  onResetProgress={resetProgress}
                />
              )}
            </main>

            <EchoRightPanel
              mission={mission}
              onOpenProfile={handleOpenProfile}
            />
          </div>
        </div>
      </div>

      <EchoLearningAssistant
        missionId={mission.id}
        missionTitle={mission.title}
      />

      {lastFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 right-5 z-40 flex max-w-sm items-start gap-3 rounded-xl border border-[#BA88AE]/65 bg-[#211629]/95 p-4 text-xs text-[#FBF7FA] shadow-2xl backdrop-blur-md"
        >
          {lastFeedback.status === "newly_collected" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F3CCDE]" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium text-[#FBF7FA]">{lastFeedback.message}</p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleSelectSection("investigation");
                  dismissFeedback();
                }}
                className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE] hover:text-white"
              >
                View Locker ({progress.discoveredCount}/{progress.totalClues})
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissFeedback}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-[#B7A6B8] hover:bg-[#2D1D35] hover:text-[#FBF7FA]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
