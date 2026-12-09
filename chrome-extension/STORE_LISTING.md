# Chrome Web Store Listing & Review Justification Kit

Use the ready-to-paste copy below when submitting `seo-geo-one-click-auditor-chrome-v2.3.0.zip` to the Chrome Web Store Developer Dashboard.

## Basic Info
- **Extension Name**: `SEO & GEO One-Click Auditor`
- **Category**: Developer Tools (or Productivity)
- **Language**: English (with built-in EN / 中文 toggle)
- **Homepage URL**: `https://github.com/Alexanderhe1212/open-backlink-kit`
- **Support URL**: `https://buyernova.com/tools`

## Short Description (<= 132 chars)
`1-click 12-point zero-JS SEO & AI Search (GEO) audit with inline Fix Code, AI Fix Prompt, 30-Day Growth Plan, and PNG Scorecard.`

## Detailed Description
Audit any live webpage for Google Search Essentials, Bing/Copilot grounding, and AI Search (ChatGPT, Perplexity, Claude) readiness in one click.

Unlike basic SEO extensions that only read the hydrated browser DOM, **SEO & GEO One-Click Auditor** compares the **raw unauthenticated server HTML** against the **live rendered DOM** to catch CSR/JS-only invisibility immediately.

### What You Get (100% Free, Zero Account, Zero Tracking)
1. **12-Point Zero-JS SEO & GEO Score (0-100)**:
   - HTTP 200 & static word count (>=300 words without JS)
   - `<title>` length (30-60 weighted chars, CJK-aware) & single descriptive `<h1>`
   - Meta description & absolute canonical URL
   - Semantic HTML `<table>` (`<thead>`/`<th>`) for Bing/Copilot & Featured Snippets
   - Valid `Schema.org` JSON-LD detection
   - Internal/external citations & image `alt` coverage
   - AI & search crawler access (`Googlebot`, `Bingbot`, `GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`)
   - 40-100 word Answer-First opening paragraph right below `<h1>`
2. **Fix Issues Right Inside the Extension**:
   - **Inline Fix Code Drawer**: Every failing check expands ready-to-paste HTML, Schema JSON-LD, semantic `<table>`, or `robots.txt` snippets dynamically populated for the active page.
   - **1-Click AI Fix Prompt**: Copies a structured engineering prompt with all failing signals + anti-hallucination guardrails for ChatGPT, Claude, Cursor, or Antigravity.
   - **30-Day AI Growth Plan**: Downloads & copies a tailored 30-day SEO/GEO traffic blueprint (EN or 中文) you can hand directly to your AI assistant.
   - **1080x1350 PNG Scorecard & Fix Pack (.md)**: Export visual scorecards or developer handoff checklists locally.

### Privacy & Security
- **100% Local Execution**: All HTML parsing, scoring, code generation, and PNG rendering run locally in your browser.
- **Zero Remote Telemetry**: No page URLs, HTML payloads, or user data are ever transmitted to external servers.
- **Open Source (MIT)**: Inspect every line of code at https://github.com/Alexanderhe1212/open-backlink-kit.

## Permission Justifications (for Chrome Web Store Privacy Tab)
- **`activeTab`**: Used solely when the user clicks the extension icon to read the active tab URL and run the on-demand 12-point SEO/GEO audit. No background tab monitoring.
- **`scripting`**: Used solely to inject the temporary read-only audit function into the active tab upon user click so the extension can compare live rendered DOM metrics (word count, H1 count, tables, JSON-LD) against the raw HTTP HTML response.
- **Host permissions**: None requested (`activeTab` only).
- **Remote code**: None (100% self-contained Manifest V3 bundle).
