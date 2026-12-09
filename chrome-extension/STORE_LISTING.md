# Chrome Web Store Listing & Review Justification Kit (Yellow Argon Clean)

- **Chrome Web Store Item ID**: `cjihiidjikglbemcjnkmfgnmgihmkcfo`
- **Extension Name**: `SEO & GEO Auditor`
- **Category**: Developer Tools
- **Language**: English (with built-in EN / 中文 toggle)
- **Homepage URL**: `https://github.com/Alexanderhe1212/open-backlink-kit`
- **Support URL**: `https://buyernova.com/tools`

## Short Description (<= 132 chars)
`Audit static HTML for SEO and AI search readiness, view copy-paste code fixes, and export a 30-day growth checklist locally.`

## Detailed Description (Clean prose, zero keyword lists)
Audit any live webpage for search engine and AI search readiness in one click.

Most browser extensions only inspect the rendered DOM after JavaScript runs. SEO & GEO Auditor compares the raw server HTML response against the live rendered DOM so you can spot client-side rendering gaps immediately.

What this extension checks locally (12 signals):
- Server HTTP response status and static word count without JavaScript
- Title tag length, single main heading, meta description, and canonical URL
- Structured HTML comparison tables and valid Schema.org JSON-LD markup
- Internal and external citation links plus image alt attribute coverage
- Search and AI crawler access rules in robots.txt and meta robots tags
- Concise answer-first summary paragraph directly below the main heading

Fix issues directly inside the popup:
- Inline Fix Code Drawer: expand ready-to-paste HTML, JSON-LD, table, or robots.txt snippets tailored to the active page.
- AI Fix Prompt & 30-Day Growth Plan: copy a structured engineering prompt or download a 30-day optimization checklist in English or Chinese.
- Local Exports: save a visual PNG scorecard or a Markdown fix pack directly to your computer.

Privacy and open source:
- Runs 100% locally in your browser with zero account required and zero remote telemetry.
- Full MIT open-source repository: https://github.com/Alexanderhe1212/open-backlink-kit

## Permission Justifications (Privacy Practices Tab)
- **Single Purpose**: `Runs an on-demand, local 12-point zero-JS SEO and AI search readiness audit on the active browser tab and generates copy-paste HTML/JSON-LD fixes and a 30-day growth checklist.`
- **`activeTab`**: `Used strictly when the user clicks the extension icon to read the active tab URL and run the on-demand audit. No background tab monitoring or history collection.`
- **`scripting`**: `Used strictly upon user click to inject a temporary read-only audit function into the active tab so the extension can compare rendered DOM metrics against the raw HTTP server HTML response locally.`
- **Remote code**: `No`
- **Privacy policy URL**: `https://buyernova.com/privacy`
