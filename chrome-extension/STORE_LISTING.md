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

What this extension checks locally (v3.3.0):
- Dual Independent Scores: SEO Health (0-100) and AI Visibility Readiness (0-100)
- Raw HTML vs Rendered DOM parity check (word parity %, H1, canonical, and JSON-LD presence)
- Cloudflare & CDN edge pitfall detection (/cdn-cgi/l/email-protection obfuscation and real TTFB >= 1,800 ms AI retrieval cliff)
- Separated AI Search bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot) vs AI Training bots (GPTBot, ClaudeBot, Google-Extended), plus nosnippet, data-nosnippet, and noarchive checks
- Title tag length, single main heading, meta description, canonical URL, hreflang consistency, and Organization JSON-LD logo & sameAs entity completeness
- Structured HTML comparison tables, internal/external citations, image alt coverage, mobile viewport, and concise answer-first summary paragraph directly below the main heading

Fix issues directly inside the popup:
- Prioritized Business-Impact Jobs (J01, J02, J03...): root-cause grouped tasks ranked by impact, reach, and effort with exact evidence, steps, and verification criteria.
- One-Click AI Fix Prompt Export: copy or download fix-prompt-<domain>.txt ready to paste into Claude Code, Cursor, Codex, or Antigravity.
- Inline Fix Code Drawer: expand ready-to-paste HTML, JSON-LD, table, or robots.txt snippets tailored to the active page.
- Whole-Site 5-Dimension Scan & Exports: scan up to 100 pages locally, generate /llms.txt, save a 30-day AI growth plan, visual PNG scorecard, or interactive HTML dashboard.

Privacy and open source:
- Runs 100% locally in your browser with zero account required and zero remote telemetry.
- Full MIT open-source repository: https://github.com/Alexanderhe1212/open-backlink-kit

## Permission Justifications (Privacy Practices Tab)
- **Single Purpose**: `Runs an on-demand, local 12-point zero-JS SEO and AI search readiness audit on the active browser tab and generates copy-paste HTML/JSON-LD fixes and a 30-day growth checklist.`
- **`activeTab`**: `Used strictly when the user clicks the extension icon to read the active tab URL and run the on-demand audit. No background tab monitoring or history collection.`
- **`scripting`**: `Used strictly upon user click to inject a temporary read-only audit function into the active tab so the extension can compare rendered DOM metrics against the raw HTTP server HTML response locally.`
- **Remote code**: `No`
- **Privacy policy URL**: `https://buyernova.com/privacy`
