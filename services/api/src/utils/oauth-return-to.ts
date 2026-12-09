const CONNECTED_PARAM = "calendar_connected";
const ERROR_PARAM = "calendar_error";
const MAX_RETURN_TO_LENGTH = 2048;
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

/**
 * Reads the allow-list of origins an OAuth connect may return to. Each entry must be a bare
 * origin; anything with a path, credentials or another scheme is dropped rather than widened.
 */
const parseReturnToOrigins = (raw: string | undefined): Set<string> => {
  const origins = new Set<string>();
  if (!raw) {
    return origins;
  }
  for (const entry of raw.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) {
      continue;
    }
    try {
      const url = new URL(trimmed);
      const hasOnlyOrigin = (url.pathname === "/" || url.pathname === "")
        && !url.search && !url.hash && !url.username && !url.password;
      if (ALLOWED_PROTOCOLS.has(url.protocol) && hasOnlyOrigin) {
        origins.add(url.origin);
      }
    } catch {
      // An unparseable entry allows nothing.
    }
  }
  return origins;
};

const parseUrl = (value: string): URL | null => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

/**
 * The return address to store, or null when it is not on the allow-list. Only absolute
 * http(s) URLs whose exact origin is listed pass, so the callback can never become an
 * open redirect: relative paths, protocol-relative URLs, other schemes, embedded
 * credentials and look-alike hosts are all refused.
 */
const resolveReturnTo = (candidate: unknown, allowedOrigins: Set<string>): string | null => {
  if (typeof candidate !== "string" || candidate.length === 0 || candidate.length > MAX_RETURN_TO_LENGTH) {
    return null;
  }
  if (allowedOrigins.size === 0) {
    return null;
  }
  const url = parseUrl(candidate);
  if (!url) {
    return null;
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol) || url.username || url.password) {
    return null;
  }
  if (!allowedOrigins.has(url.origin)) {
    return null;
  }
  url.hash = "";
  return url.toString();
};

type ReturnToOutcome = { connectedAccountId: string } | { error: string };

/** The browser destination after the callback, carrying what happened in its query. */
const buildReturnToRedirect = (returnTo: string, outcome: ReturnToOutcome): string => {
  const url = new URL(returnTo);
  url.searchParams.delete(CONNECTED_PARAM);
  url.searchParams.delete(ERROR_PARAM);
  if ("connectedAccountId" in outcome) {
    url.searchParams.set(CONNECTED_PARAM, outcome.connectedAccountId);
  } else {
    url.searchParams.set(ERROR_PARAM, outcome.error);
  }
  return url.toString();
};

export { buildReturnToRedirect, parseReturnToOrigins, resolveReturnTo };
export type { ReturnToOutcome };
