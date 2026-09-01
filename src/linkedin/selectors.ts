export const jobTitleSelectors = [
  "[data-testid='job-details-jobs-unified-top-card-title']",
  ".job-details-jobs-unified-top-card__job-title h1",
  ".job-details-jobs-unified-top-card__job-title",
  ".jobs-unified-top-card__job-title h1",
  ".t-24.job-details-jobs-unified-top-card__job-title",
  "main h1"
];

export const companyNameSelectors = [
  "[data-testid='job-details-jobs-unified-top-card-company-name']",
  ".job-details-jobs-unified-top-card__company-name a",
  ".job-details-jobs-unified-top-card__company-name",
  ".jobs-unified-top-card__company-name a",
  ".jobs-unified-top-card__company-name",
  "main a[href*='linkedin.com/company/'][href*='/life/']",
  "main a[href^='/company/'][href*='/life/']",
  "main a[href*='linkedin.com/company/']",
  "main a[href^='/company/']"
];

export const composerSelectors = [
  ".msg-form__contenteditable[contenteditable='true']",
  ".msg-overlay-bubble-header + div .msg-form__contenteditable[contenteditable='true']",
  "div[role='textbox'][contenteditable='true'][aria-label*='message']",
  "div[role='textbox'][contenteditable='true']"
];

export const recipientNameSelectors = [
  ".msg-s-profile-card-one-to-one .profile-card-one-to-one__profile-link .truncate",
  ".msg-overlay-conversation-bubble-header .hoverable-link-text",
  ".msg-overlay-bubble-header__title .hoverable-link-text",
  ".msg-overlay-bubble-header__title a span",
  ".artdeco-entity-lockup__title .profile-card-one-to-one__profile-link .truncate",
  ".artdeco-entity-lockup__title a .truncate",
  ".artdeco-entity-lockup__title a h2",
  ".msg-thread__link-to-profile .hoverable-link-text span[aria-hidden='true']",
  ".msg-overlay-bubble-header__title .truncate",
  ".msg-overlay-bubble-header__title span[aria-hidden='true']",
  ".message-anywhere-card__header h2 span[aria-hidden='true']",
  ".msg-title-bar__title-text",
  ".artdeco-entity-lockup__title span[aria-hidden='true']"
];

/**
 * Name shown on a member profile page (linkedin.com/in/...). Useful because the
 * company -> People -> profile detour is where most outreach actually starts.
 */
export const profileNameSelectors = [
  "main .artdeco-hoverable-trigger h1",
  ".pv-text-details__left-panel h1",
  ".ph5 .mt2 h1",
  "main section h1",
  "main h1"
];

/**
 * Anchors that point at a member's profile. Shared by the recipient name and
 * recipient profile URL extractors so the two can never disagree about which
 * person on the page they are describing.
 */
export const profileLinkSelectors = [
  ".msg-s-profile-card-one-to-one a.profile-card-one-to-one__profile-link",
  ".msg-overlay-conversation-bubble-header a[href^='/in/']",
  ".msg-overlay-conversation-bubble-header a[href*='linkedin.com/in/']",
  ".artdeco-entity-lockup__title a.profile-card-one-to-one__profile-link",
  ".artdeco-entity-lockup__title a[href^='/in/']",
  ".artdeco-entity-lockup__title a[href*='linkedin.com/in/']",
  "a.profile-card-one-to-one__profile-link[href^='/in/']",
  "a.profile-card-one-to-one__profile-link[href*='linkedin.com/in/']",
  "a[href^='/in/']",
  "a[href*='linkedin.com/in/']"
];

/**
 * Cards on /mynetwork/invite-connect/connections/. Tried before the generic
 * anchor sweep because a card scopes the name to the right person; the sweep
 * can pick up "Message" buttons and other incidental profile links.
 */
export const connectionCardSelectors = [
  ".mn-connection-card",
  "[data-view-name='connections-list-item']",
  "li.mn-connection-card",
  "section.mn-connections li"
];

/** Cards on /mynetwork/invitation-manager/sent/. */
export const sentInvitationCardSelectors = [
  ".invitation-card",
  "[data-view-name='sent-invitation-item']",
  "li.invitation-card",
  ".mn-invitation-list li"
];

/** The name inside one of those cards. */
export const networkCardNameSelectors = [
  ".mn-connection-card__name",
  ".invitation-card__title",
  ".artdeco-entity-lockup__title",
  "a[href*='/in/'] span[aria-hidden='true']",
  "a[href*='/in/']"
];
