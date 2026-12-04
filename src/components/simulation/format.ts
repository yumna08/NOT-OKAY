const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "UTC",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatEchoTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${dateTimeFormatter.format(parsed)} UTC`;
}

export function formatEchoDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return shortDateFormatter.format(parsed);
}

export function formatCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(count);
}

const TOPIC_STOP_WORDS = new Set([
  "about",
  "after",
  "again",
  "already",
  "always",
  "another",
  "anyone",
  "around",
  "because",
  "before",
  "being",
  "between",
  "check",
  "could",
  "every",
  "first",
  "friends",
  "great",
  "having",
  "hello",
  "inside",
  "never",
  "other",
  "people",
  "please",
  "really",
  "should",
  "someone",
  "still",
  "thank",
  "thanks",
  "their",
  "there",
  "these",
  "thing",
  "think",
  "those",
  "though",
  "today",
  "totally",
  "until",
  "using",
  "while",
  "would",
  "youre",
  "yours",
]);

export function deriveMissionTrendingTopics(
  posts: readonly { content: string }[]
): string[] {
  const counts = new Map<string, { display: string; score: number }>();

  for (const post of posts) {
    const seenInPost = new Set<string>();
    const tokens = post.content.match(/#?[A-Za-z][A-Za-z0-9_-]{3,}/g) ?? [];
    for (const rawToken of tokens) {
      const clean = rawToken.replace(/^#/, "");
      const lower = clean.toLowerCase();
      if (
        clean.length < 5 ||
        TOPIC_STOP_WORDS.has(lower) ||
        seenInPost.has(lower)
      ) {
        continue;
      }
      seenInPost.add(lower);

      const isHashtag = rawToken.startsWith("#");
      const isCapitalized = /^[A-Z]/.test(clean);
      const weight = (isHashtag ? 3 : 0) + (isCapitalized ? 2 : 1);
      const existing = counts.get(lower);
      if (existing) {
        existing.score += weight;
      } else {
        counts.set(lower, {
          display: isHashtag ? rawToken : clean,
          score: weight,
        });
      }
    }
  }

  return [...counts.values()]
    .sort((a, b) => b.score - a.score || a.display.localeCompare(b.display))
    .slice(0, 5)
    .map((entry) => entry.display);
}
