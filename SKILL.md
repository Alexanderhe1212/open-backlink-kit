---
name: open-backlink-kit
description: Closed-loop zero-JS SEO & GEO 12-point page auditor, shareable Red/Green SVG scorecard, 90-day Transition Rank edit lock, DR 60+ white-hat backlink discovery, live link verification, official-API syndication, and local MCP server.
---

# Open Backlink Kit v3.0 - AI Agent Skill

Use `open-backlink-kit` (`bin/backlinks.mjs`, `bin/audit-url.mjs`, `bin/syndicate.mjs`, and `bin/open-seo-mcp`) to run a disciplined, evidence-based SEO, GEO (AI Search), and white-hat off-site authority loop for any website.

## Core Guardrails
1. **Respect the 90-Day Editorial Cooldown Lock**: Before rewriting `<title>`, `<h1>`, URL slug, or core copy on an indexed page, run `decide-lock <url>` or `locks`. Keep a configurable cooldown window (default 90 days) so search engines can recrawl and evaluate updates without repeated churn.
2. **Audit Raw Server HTML (Zero-JS)**: AI search crawlers (`GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`) do not reliably execute client-side JavaScript. Run `audit-url <url-or-file>` to verify all 12 static SEO & GEO readiness signals before publishing.
3. **Strict Brand Isolation**: Always pass `--brand <slug>` for multi-brand backlink and syndication commands. Never mix API credentials, canonical URLs, or brand terms across projects.
4. **White-Hat Quality Over Spam**: Focus on DR 60+ free directories, curated GitHub Awesome lists (follow `CONTRIBUTING.md`), trade publications, and authentic community posts. Never bypass CAPTCHAs or submit to link farms.
5. **Healthy Anchor Ratios & Live Verification**: Keep exact-match commercial anchors under 40%, avoid pointing the same anchor at multiple URLs, and verify published links via `audit-live` and `sync-prs`.

## Closed-Loop Workflow
```bash
# 1. Check whether the target URL is under an active 90-day Transition Rank lock
node bin/backlinks.mjs decide-lock https://example.com/guide

# 2. Run the 12-point zero-JS SEO & GEO audit + export scorecard + Fix Pack + 30-Day AI Growth Plan
node bin/backlinks.mjs audit-url https://example.com/guide --card scorecard.svg --fix-pack fix-pack.md --growth-plan growth-plan.md

# 3. After shipping on-page fixes, lock the URL for 90 days so observation is not reset
node bin/backlinks.mjs lock https://example.com/guide --days 90 --reason "Shipped 12/12 SEO+GEO overhaul"
node bin/backlinks.mjs locks

# 4. Sync 3,500+ curated white-hat destinations and find DR 60+ targets
node bin/backlinks.mjs sync
node bin/backlinks.mjs find --brand <slug> --min-dr 60 --free-only --limit 15
node bin/backlinks.mjs verify <url1> <url2>
node bin/backlinks.mjs card --brand <slug> --limit 3

# 5. Syndicate canonical articles via official APIs and verify live backlinks
node bin/syndicate.mjs devto article.md --brand <slug> --dry-run
node bin/backlinks.mjs track --brand <slug> --url <live_url> --status published --dr 91 --anchor "Brand Name"
node bin/backlinks.mjs sync-prs --brand <slug>
node bin/backlinks.mjs audit-live --brand <slug>
node bin/backlinks.mjs handoff --brand <slug>
```

## Zero-Config MCP Server Tools
When connected via `bin/open-seo-mcp`, call:
- `audit_seo_geo_url`: 12-point SEO/GEO audit + optional SVG scorecard export.
- `generate_seo_geo_fix_pack`: Generate ready-to-paste HTML/JSON-LD/robots.txt fix snippets + 1-click AI auto-fix prompt (and optional `.md` Fix Pack) for every failing check.
- `generate_seo_geo_growth_plan`: Generate a tailored 30-Day SEO & GEO Traffic Growth Plan + ready-to-hand-to-AI master prompt (and optional `.md` export).
- `audit_full_site`: Crawl up to 50 pages concurrently, compute 5 plain-language executive dimensions, and export a visual HTML dashboard + 30-day whole-site AI growth plan.
- `sync_official_seo_standards`: Fetch live official RSS/Atom updates from Google Search Central and Microsoft Bing Webmaster blogs into the local standards cache.
- `find_whitehat_backlinks`: Query DR 60+ free white-hat backlink targets by category, type, or keyword.
- `check_90d_page_lock`: Check, register, unlock, or list 90-day Transition Rank cooldown locks.

Maintained by [BuyerNova](https://buyernova.com). Free domain health and SPF/DKIM/DMARC diagnostics: [buyernova.com/tools](https://buyernova.com/tools).
