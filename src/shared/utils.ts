export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function hashString(value: string): string {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash).toString(36);
}

export function createJobId(companyName: string, jobTitle: string, jobLink: string): string {
  return `job_${slugify(companyName)}_${slugify(jobTitle)}_${hashString(jobLink)}`;
}

export function trimToEmpty(value: string | null | undefined): string {
  return (value ?? "").trim();
}

export function dedupeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function cleanLinkedInUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return rawUrl.trim().split(/[?#]/, 1)[0] ?? rawUrl.trim();
  }
}

export function createId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

  return `${prefix}_${random}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Reduces any LinkedIn profile link to `https://www.linkedin.com/in/<slug>`.
 * The same person reached from a conversation, a search result, and their own
 * page yields three different URLs; the outreach log needs them to collapse to
 * one identity. Returns "" for anything that is not a profile link.
 */
export function canonicalProfileUrl(rawUrl: string): string {
  const value = trimToEmpty(rawUrl);

  if (!value) {
    return "";
  }

  const match = value.match(/\/in\/([^/?#]+)/);
  const slug = match?.[1];

  if (!slug) {
    return "";
  }

  try {
    return `https://www.linkedin.com/in/${decodeURIComponent(slug).toLowerCase()}`;
  } catch {
    return `https://www.linkedin.com/in/${slug.toLowerCase()}`;
  }
}
