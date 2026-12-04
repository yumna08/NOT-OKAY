export type EchoSection =
  | "feed"
  | "explore"
  | "messages"
  | "notifications"
  | "profile"
  | "post"
  | "investigation";

export interface EchoNavigationState {
  section: EchoSection;
  profileId: string | null;
  postId: string | null;
  conversationId: string | null;
  previousSection: "feed" | "explore" | "profile" | "notifications";
}
