import {
  companyNameSelectors,
  composerSelectors,
  jobTitleSelectors,
  recipientNameSelectors
} from "./selectors";
import type { JobDraft } from "../shared/types";
import { cleanLinkedInUrl, dedupeWhitespace, trimToEmpty } from "../shared/utils";

function firstVisibleText(documentRoot: Document | ShadowRoot, selectors: string[]): string {
  for (const selector of selectors) {
    const candidate = documentRoot.querySelector<HTMLElement>(selector);

    if (!candidate) {
      continue;
    }

    const value = dedupeWhitespace(candidate.innerText || candidate.textContent || "");

    if (value) {
      return value;
    }
  }

  return "";
}

function getMetaContent(documentRoot: Document, selector: string): string {
  const content = documentRoot.querySelector<HTMLMetaElement>(selector)?.content ?? "";
  return dedupeWhitespace(content);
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

        return {
          jobTitle: trimToEmpty(
            String(record["title"] ?? record["name"] ?? record["headline"] ?? "")
          ),
          companyName: trimToEmpty(
            String(
              hiringOrganization?.["name"] ??
                identifier?.["name"] ??
                record["company"] ??
                record["author"] ??
                ""
            )
          )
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

  const normalizedTitle = rawTitle
    .replace(/\s*\|\s*LinkedIn.*$/i, "")
    .replace(/\s*-\s*LinkedIn.*$/i, "")
    .trim();

  const atMatch = normalizedTitle.match(/^(.*?)\s+at\s+(.*?)$/i);

  if (atMatch) {
    return {
      jobTitle: dedupeWhitespace(atMatch[1] ?? ""),
      companyName: dedupeWhitespace(atMatch[2] ?? "")
    };
  }

  return {
    jobTitle: normalizedTitle
  };
}

export function extractJobDraft(documentRoot: Document, pageUrl: string): JobDraft | null {
  const structuredData = readStructuredJobData(documentRoot);
  const titleFallback = readTitleFallback(documentRoot);
  const companyName = trimToEmpty(
    firstVisibleText(documentRoot, companyNameSelectors) ||
      structuredData.companyName ||
      titleFallback.companyName
  );
  const jobTitle = trimToEmpty(
    firstVisibleText(documentRoot, jobTitleSelectors) ||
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
      return value;
    }
  }

  return "";
}
