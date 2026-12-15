---
name: open-backlink-kit
description: Closed-loop zero-JS SEO & GEO 13-point page and site auditor, shareable Red/Green SVG scorecard, 90-day Transition Rank edit lock, DR 60+ white-hat backlink discovery, live link verification, official-API syndication, and local MCP server.
---

# Open Backlink Kit v3.3 - AI Agent Skill

Use `open-backlink-kit` (`bin/backlinks.mjs`, `bin/audit-url.mjs`, `bin/syndicate.mjs`, and `bin/open-seo-mcp`) to run a disciplined, evidence-based SEO, GEO (AI Search), and white-hat off-site authority loop for any website.

## /quick-start

Install or run in 1 line (zero npm dependencies, Node.js 18+):

```bash
# 1-line CLI audit (generates SVG scorecard + Fix Pack + AI Fix Prompt + 30-Day Growth Plan)
npx -y open-backlink-kit audit-url https://buyernova.com/tools --card scorecard.svg --fix-pack fix-pack.md --fix-prompt fix-prompt.txt --growth-plan growth-plan.md

# 1-line MCP server setup for Claude Code
claude mcp add open-backlink-kit -- npx -y -p open-backlink-kit open-seo-mcp

# 1-line AI Agent SKILL.md install into your workspace
mkdir -p .agents/skills/open-backlink-kit && curl -fsSL https://raw.githubusercontent.com/Alexanderhe1212/open-backlink-kit/main/SKILL.md -o .agents/skills/open-backlink-kit/SKILL.md
```

- **Live Web Demo & Free Deliverability Suite**: [https://buyernova.com/tools](https://buyernova.com/tools)
- **Browser Extension**: [Chrome Web Store](https://chromewebstore.google.com/detail/seo-geo-auditor/cjihiidjikglbemcjnkmfgnmgihmkcfo) | [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/oieodonoblikabakfalmghlnjcinohnn)

## Core Guardrails
1. **Respect the 90-Day Editorial Cooldown Lock**: Before rewriting `<title>`, `<h1>`, URL slug, or core copy on an indexed page, run `decide-lock <url>` or `locks`. Keep a configurable cooldown window (default 90 days) so search engines can recrawl and evaluate updates without repeated churn.
2. **Audit Raw Server HTML (Zero-JS)**: AI search crawlers (`GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`) do not reliably execute client-side JavaScript. Run `audit-url <url-or-file>` to verify all 13 static SEO & GEO readiness signals before publishing.
3. **Strict Brand Isolation**: Always pass `--brand <slug>` for multi-brand backlink and syndication commands. Never mix API credentials, canonical URLs, or brand terms across projects.
4. **White-Hat Quality Over Spam**: Focus on DR 60+ free directories, curated GitHub Awesome lists (follow `CONTRIBUTING.md`), trade publications, and authentic community posts. Never bypass CAPTCHAs or submit to link farms.
5. **Healthy Anchor Ratios & Live Verification**: Keep exact-match commercial anchors under 40%, avoid pointing the same anchor at multiple URLs, and verify published links via `audit-live` and `sync-prs`.

## Closed-Loop Workflow
```bash
# 1. Check whether the target URL is under an active 90-day Transition Rank lock
node bin/backlinks.mjs decide-lock https://example.com/guide

# 2. Run the 13-point zero-JS SEO & GEO audit + export scorecard + Fix Pack + 30-Day AI Growth Plan
node bin/backlinks.mjs audit-url https://example.com/guide --card scorecard.svg --fix-pack fix-pack.md --fix-prompt fix-prompt.txt --growth-plan growth-plan.md

# 3. After shipping on-page fixes, lock the URL for 90 days so observation is not reset
node bin/backlinks.mjs lock https://example.com/guide --days 90 --reason "Shipped 13/13 SEO+GEO overhaul"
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
- `audit_seo_geo_url`: 13-point SEO/GEO audit + optional SVG scorecard export.
- `generate_seo_geo_fix_pack`: Generate ready-to-paste HTML/JSON-LD/robots.txt fix snippets + 1-click AI auto-fix prompt (and optional `.md` Fix Pack) for every failing check.
- `generate_seo_geo_growth_plan`: Generate a tailored 30-Day SEO & GEO Traffic Growth Plan + ready-to-hand-to-AI master prompt (and optional `.md` export).
- `audit_full_site`: Crawl up to 50 pages concurrently, compute 5 plain-language executive dimensions, and export a visual HTML dashboard + 30-day whole-site AI growth plan.
- `sync_official_seo_standards`: Fetch live official RSS/Atom updates from Google Search Central and Microsoft Bing Webmaster blogs into the local standards cache.
- `find_whitehat_backlinks`: Query DR 60+ free white-hat backlink targets by category, type, or keyword.
- `check_90d_page_lock`: Check, register, unlock, or list 90-day Transition Rank cooldown locks.

## Free-to-Pro Ecosystem Bridge
Maintained by [BuyerNova](https://buyernova.com) (Local-First B2B Buyer Research & Export CRM).
- **Live Demo & Free Tools**: [https://buyernova.com/tools](https://buyernova.com/tools)
- **Desktop Pro Workflow**: Ready for 24-language B2B buyer research, local MX/SMTP verification, conservative `30/day (+10/week)` corporate SMTP ramp-up, `5%` hard-bounce auto-pause, and 100% local SQLite CRM storage? Download BuyerNova Desktop (3 free sandbox searches) at [https://buyernova.com/download](https://buyernova.com/download).
