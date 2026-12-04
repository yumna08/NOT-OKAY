/**
 * Sanitizes client-supplied post-login redirect targets to prevent open redirects.
 * Only relative internal app paths starting with a single `/` are accepted.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    /[\u0000-\u001f\\]/.test(trimmed) ||
    /^\/(%2f|%5c)/i.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "https://app.local");
    if (parsed.origin !== "https://app.local") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
