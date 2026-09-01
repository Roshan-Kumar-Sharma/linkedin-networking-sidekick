import {
  companyNameSelectors,
  composerSelectors,
  connectionCardSelectors,
  jobTitleSelectors,
  networkCardNameSelectors,
  profileLinkSelectors,
  profileNameSelectors,
  recipientNameSelectors,
  sentInvitationCardSelectors
} from "./selectors";
import type { JobDraft, NetworkPerson, NetworkSnapshotKind } from "../shared/types";
import {
  canonicalProfileUrl,
  cleanLinkedInUrl,
  dedupeWhitespace,
  trimToEmpty
} from "../shared/utils";

interface ParsedTitle {
  jobTitle: string;
  companyName: string;
}

function normalizeRecipientName(rawValue: string): string {
  const normalized = dedupeWhitespace(rawValue);

  if (!normalized) {
    return "";
  }

  for (const separator of [" - ", " | ", " • ", " · "]) {
    if (normalized.includes(separator)) {
      return dedupeWhitespace(normalized.split(separator)[0] ?? "");
    }
  }

  return normalized;
}

function firstVisibleText(documentRoot: Document | ShadowRoot, selectors: string[]): string {
  for (const selector of selectors) {
    const candidates = Array.from(documentRoot.querySelectorAll<HTMLElement>(selector));

    for (const candidate of candidates) {
      const value = dedupeWhitespace(candidate.innerText || candidate.textContent || "");

      if (value) {
        return value;
      }
    }
  }

  return "";
}

function looksLikeRecipientName(value: string): boolean {
  if (!value) {
    return false;
  }

  if (value.length > 80) {
    return false;
  }

  if (/^(active now|message|messaging|connect|follow)$/i.test(value)) {
    return false;
  }

  if (/@/.test(value) || /\b(1st|2nd|3rd|degree connection)\b/i.test(value)) {
    return false;
  }

  return true;
}

function extractRecipientNameFromProfileLinks(documentRoot: Document): string {
  for (const selector of profileLinkSelectors) {
    const anchors = Array.from(documentRoot.querySelectorAll<HTMLAnchorElement>(selector));

    for (const anchor of anchors) {
      const textCandidates = [
        anchor.querySelector<HTMLElement>("span.truncate"),
        anchor.querySelector<HTMLElement>("span.hoverable-link-text"),
        anchor.querySelector<HTMLElement>("h2"),
        anchor
      ];

      for (const candidate of textCandidates) {
        const normalizedValue = normalizeRecipientName(
          dedupeWhitespace(candidate?.innerText || candidate?.textContent || "")
        );

        if (looksLikeRecipientName(normalizedValue)) {
          return normalizedValue;
        }
      }
    }
  }

  return "";
}

function getMetaContent(documentRoot: Document, selector: string): string {
  const content = documentRoot.querySelector<HTMLMetaElement>(selector)?.content ?? "";
  return dedupeWhitespace(content);
}

function parseJobTitle(rawTitle: string): ParsedTitle {
  const normalizedTitle = dedupeWhitespace(
    rawTitle
      .replace(/\s*\|\s*LinkedIn.*$/i, "")
      .replace(/\s*-\s*LinkedIn.*$/i, "")
  );

  if (!normalizedTitle) {
    return {
      jobTitle: "",
      companyName: ""
    };
  }

  const pipeParts = normalizedTitle
    .split("|")
    .map((part) => dedupeWhitespace(part))
    .filter(Boolean);

  if (pipeParts.length > 1) {
    return {
      jobTitle: pipeParts.slice(0, -1).join(" | "),
      companyName: pipeParts.at(-1) ?? ""
    };
  }

  const atMatch = normalizedTitle.match(/^(.*?)\s+at\s+(.*?)$/i);

  if (atMatch) {
    return {
      jobTitle: dedupeWhitespace(atMatch[1] ?? ""),
      companyName: dedupeWhitespace(atMatch[2] ?? "")
    };
  }

  return {
    jobTitle: normalizedTitle,
    companyName: ""
  };
}

function flattenStructuredData(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.flatMap(flattenStructuredData);
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  const record = value as Record<string, unknown>;
  const graph = record["@graph"];

  return [record, ...flattenStructuredData(graph)];
}

function readStructuredJobData(documentRoot: Document): Partial<JobDraft> {
  const scripts = Array.from(
    documentRoot.querySelectorAll<HTMLScriptElement>("script[type='application/ld+json']")
  );

  for (const script of scripts) {
    const raw = script.textContent?.trim();

    if (!raw) {
      continue;
    }

    try {
      const parsed = JSON.parse(raw);
      const records = flattenStructuredData(parsed);

      for (const record of records) {
        const rawType = record["@type"];
        const types = Array.isArray(rawType) ? rawType : [rawType];
        const isJobPosting = types.some(
          (type) => typeof type === "string" && type.toLowerCase() === "jobposting"
        );

        if (!isJobPosting) {
          continue;
        }

        const hiringOrganization =
          record["hiringOrganization"] && typeof record["hiringOrganization"] === "object"
            ? (record["hiringOrganization"] as Record<string, unknown>)
            : null;
        const identifier =
          record["identifier"] && typeof record["identifier"] === "object"
            ? (record["identifier"] as Record<string, unknown>)
            : null;
        const parsedTitle = parseJobTitle(
          trimToEmpty(String(record["title"] ?? record["name"] ?? record["headline"] ?? ""))
        );
        const fallbackCompanySource =
          hiringOrganization?.["name"] ??
          identifier?.["name"] ??
          record["company"] ??
          record["author"] ??
          "";

        return {
          jobTitle: parsedTitle.jobTitle,
          companyName: trimToEmpty(parsedTitle.companyName || String(fallbackCompanySource))
        };
      }
    } catch {
      continue;
    }
  }

  return {};
}

function readTitleFallback(documentRoot: Document): Partial<JobDraft> {
  const ogTitle = getMetaContent(documentRoot, "meta[property='og:title']");
  const documentTitle = dedupeWhitespace(documentRoot.title);
  const rawTitle = ogTitle || documentTitle;

  if (!rawTitle) {
    return {};
  }

  const parsedTitle = parseJobTitle(rawTitle);

  return {
    jobTitle: parsedTitle.jobTitle,
    companyName: parsedTitle.companyName
  };
}

export function extractJobDraft(documentRoot: Document, pageUrl: string): JobDraft | null {
  const structuredData = readStructuredJobData(documentRoot);
  const titleFallback = readTitleFallback(documentRoot);
  const extractedTitle = parseJobTitle(firstVisibleText(documentRoot, jobTitleSelectors));
  const companyName = trimToEmpty(
    firstVisibleText(documentRoot, companyNameSelectors) ||
      structuredData.companyName ||
      extractedTitle.companyName ||
      titleFallback.companyName
  );
  const jobTitle = trimToEmpty(
    extractedTitle.jobTitle ||
      structuredData.jobTitle ||
      titleFallback.jobTitle
  );
  const jobLink = cleanLinkedInUrl(pageUrl);

  if (!companyName && !jobTitle) {
    return null;
  }

  return {
    companyName,
    jobTitle,
    jobLink
  };
}

export function getMessageComposer(documentRoot: Document): HTMLElement | null {
  for (const selector of composerSelectors) {
    const composer = documentRoot.querySelector<HTMLElement>(selector);

    if (composer) {
      return composer;
    }
  }

  return null;
}

export function extractRecipientName(documentRoot: Document): string {
  for (const selector of recipientNameSelectors) {
    const value = firstVisibleText(documentRoot, [selector]);

    if (value && !/^messaging$/i.test(value)) {
      const normalizedValue = normalizeRecipientName(value);

      if (looksLikeRecipientName(normalizedValue)) {
        return normalizedValue;
      }
    }
  }

  return extractRecipientNameFromProfileLinks(documentRoot);
}

export function isProfilePage(pathname: string): boolean {
  return pathname.startsWith("/in/");
}

/**
 * Reads the member name from a profile page. Falls back to the og:title meta
 * tag, which LinkedIn keeps populated even while the profile header is still
 * rendering.
 */
export function extractProfileName(documentRoot: Document): string {
  const headingValue = normalizeRecipientName(firstVisibleText(documentRoot, profileNameSelectors));

  if (looksLikeRecipientName(headingValue)) {
    return headingValue;
  }

  const metaTitle = getMetaContent(documentRoot, "meta[property='og:title']");
  const metaValue = normalizeRecipientName(
    metaTitle.replace(/\s*\|\s*LinkedIn.*$/i, "").replace(/\s*-\s*LinkedIn.*$/i, "")
  );

  return looksLikeRecipientName(metaValue) ? metaValue : "";
}

/**
 * Finds the profile URL of the person the user is looking at. On a profile page
 * that is the page itself; in a conversation it is the first anchor that also
 * carries a plausible name, so the URL and the name describe the same person.
 */
export function extractRecipientProfileUrl(documentRoot: Document, pageUrl: string): string {
  if (isProfilePage(new URL(pageUrl, "https://www.linkedin.com").pathname)) {
    return canonicalProfileUrl(pageUrl);
  }

  for (const selector of profileLinkSelectors) {
    for (const anchor of Array.from(
      documentRoot.querySelectorAll<HTMLAnchorElement>(selector)
    )) {
      const href = anchor.getAttribute("href") ?? "";
      const profileUrl = canonicalProfileUrl(href);

      if (!profileUrl) {
        continue;
      }

      const label = normalizeRecipientName(
        dedupeWhitespace(anchor.innerText || anchor.textContent || "")
      );

      if (looksLikeRecipientName(label)) {
        return profileUrl;
      }
    }
  }

  return "";
}

export function networkPageKind(pathname: string): NetworkSnapshotKind | null {
  if (pathname.startsWith("/mynetwork/invite-connect/connections")) {
    return "connections";
  }

  if (pathname.startsWith("/mynetwork/invitation-manager/sent")) {
    return "sent-invitations";
  }

  return null;
}

function readCardPerson(card: HTMLElement): NetworkPerson | null {
  const anchor = card.querySelector<HTMLAnchorElement>("a[href*='/in/']");
  const profileUrl = canonicalProfileUrl(anchor?.getAttribute("href") ?? "");

  if (!profileUrl) {
    return null;
  }

  for (const selector of networkCardNameSelectors) {
    const element = card.querySelector<HTMLElement>(selector);
    const name = normalizeRecipientName(
      dedupeWhitespace(element?.innerText || element?.textContent || "")
    );

    if (looksLikeRecipientName(name)) {
      return { name, profileUrl };
    }
  }

  // A card with a usable link but no readable name is still worth reporting:
  // matching happens on the profile URL.
  return { name: "", profileUrl };
}

/**
 * Reads the people listed on a network page.
 *
 * Card selectors are tried first, then a sweep of every profile anchor in the
 * document. The sweep is deliberately permissive — these lists are paginated
 * and their markup changes often, and a partial read is harmless because
 * reconciliation only ever draws conclusions from a person being *present*.
 * Nobody is marked withdrawn or rejected for being absent from a snapshot.
 */
export function extractNetworkPeople(
  documentRoot: Document,
  pathname: string
): NetworkPerson[] | null {
  const kind = networkPageKind(pathname);

  if (!kind) {
    return null;
  }

  const cardSelectors =
    kind === "connections" ? connectionCardSelectors : sentInvitationCardSelectors;
  const byProfileUrl = new Map<string, NetworkPerson>();

  for (const selector of cardSelectors) {
    for (const card of Array.from(documentRoot.querySelectorAll<HTMLElement>(selector))) {
      const person = readCardPerson(card);

      if (person && !byProfileUrl.has(person.profileUrl)) {
        byProfileUrl.set(person.profileUrl, person);
      }
    }
  }

  for (const anchor of Array.from(
    documentRoot.querySelectorAll<HTMLAnchorElement>("a[href*='/in/']")
  )) {
    const profileUrl = canonicalProfileUrl(anchor.getAttribute("href") ?? "");

    if (!profileUrl || byProfileUrl.has(profileUrl)) {
      continue;
    }

    const name = normalizeRecipientName(
      dedupeWhitespace(anchor.innerText || anchor.textContent || "")
    );

    byProfileUrl.set(profileUrl, { name: looksLikeRecipientName(name) ? name : "", profileUrl });
  }

  return [...byProfileUrl.values()];
}
