# Documentation

## For understanding the code

| Document | Read it when |
|---|---|
| [architecture.md](architecture.md) | You want the map: processes, message passing, data flow. |
| [data-model.md](data-model.md) | You are changing what gets stored, or writing a migration. |
| [templates.md](templates.md) | You are adding a placeholder or writing template copy. |
| [development.md](development.md) | You are setting up, or LinkedIn changed its DOM again. |
| [testing.md](testing.md) | Before you ship anything. |

## For shipping

| Document | Read it when |
|---|---|
| [publishing.md](publishing.md) | You are submitting to the Chrome Web Store. |
| [store-listing.md](store-listing.md) | You are filling in the listing form. |
| [privacy-policy.md](privacy-policy.md) | You need the policy URL the store demands. |
| [compliance.md](compliance.md) | Someone asks "is this allowed?" |

## For what comes next

| Document | Read it when |
|---|---|
| [roadmap.md](roadmap.md) | Planning the next release. |
| [web-platform.md](web-platform.md) | Building the paid sync service. |
| [deployment.md](deployment.md) | Deploying that service. |
| [competitive-analysis.md](competitive-analysis.md) | Deciding what to build, or how to price it. |

## The one-paragraph version

A Manifest V3 Chrome extension. A React popup reads and writes a single
`chrome.storage.local` key. Two content scripts scrape a LinkedIn page for a job posting
or a person's name and answer questions from the popup over `chrome.runtime` messaging. A
template engine substitutes placeholders. The user presses **Copy** and pastes into
LinkedIn themselves. There is no server, no network call, and no send path.
