/*
IP-Adressen, Hostnamen und Formulareingaben validieren
*/

export function parseTrustedHttpsUrl(
  rawUrl,
  allowedHosts,
  { label = "URL", allowedPathPrefixes } = {}
) {
  if (typeof rawUrl !== "string" || rawUrl.trim() === "") {
    console.warn(`[${label}] Rejected empty or non-string URL`);
    return null;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    console.warn(`[${label}] Rejected malformed URL`);
    return null;
  }

  if (parsed.protocol !== "https:") {
    console.warn(`[${label}] Rejected non-HTTPS URL (${parsed.protocol})`);
    return null;
  }

  if (parsed.username || parsed.password) {
    console.warn(`[${label}] Rejected URL containing credentials`);
    return null;
  }

  if (parsed.port) {
    console.warn(`[${label}] Rejected URL using a non-default port`);
    return null;
  }

  if (!Array.isArray(allowedHosts) || allowedHosts.length === 0 ||
      allowedHosts.some((host) => typeof host !== "string")) {
    console.warn(`[${label}] Rejected URL because no host allowlist was provided`);
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  const hostSet = new Set(allowedHosts.map((host) => host.toLowerCase()));
  if (!hostSet.has(hostname)) {
    console.warn(`[${label}] Rejected untrusted hostname "${hostname}"`);
    return null;
  }

  if (allowedPathPrefixes) {
    const prefixes = allowedPathPrefixes[hostname];
    const hasAllowedPath = Array.isArray(prefixes) && prefixes.some((prefix) => {
      return parsed.pathname === prefix ||
        parsed.pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`);
    });

    if (!hasAllowedPath) {
      console.warn(`[${label}] Rejected untrusted path "${parsed.pathname}" for host "${hostname}"`);
      return null;
    }
  }

  return parsed.href;
}

export function validateNavHref(rawHref, fallbackId = "") {
  const candidate = typeof rawHref === "string" && rawHref.trim() !== ""
    ? rawHref.trim()
    : (fallbackId ? `#${fallbackId}` : "");

  if (!candidate) {
    return null;
  }

  // Hash-anchors are legit
  if (candidate.startsWith("#")) {
    return candidate;
  }

  // No unicode control chars (e.g. \n)
  if (/\p{Cc}/u.test(candidate)) {
  return null;
}

  try {
    const parsed = new URL(candidate, window.location.origin);
    const isHttp = parsed.protocol === "http:" || parsed.protocol === "https:";
    const isSameOrigin = parsed.origin === window.location.origin;

    if (!isHttp || !isSameOrigin) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}