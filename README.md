# Open Backlink Kit v3.3

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](package.json)
[![MCP Ready](https://img.shields.io/badge/MCP-stdio%20JSON--RPC%202.0-8A2BE2.svg)](src/mcp-server.mjs)
[![Glama MCP Server](https://img.shields.io/badge/Glama-MCP%20Server%20Listing-4F46E5.svg)](https://glama.ai/mcp/servers/Alexanderhe1212/open-backlink-kit)
[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Install_Free-10B981?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/seo-geo-auditor/cjihiidjikglbemcjnkmfgnmgihmkcfo)
[![Microsoft Edge Add-ons](https://img.shields.io/badge/Edge_Add--ons-Install_Free-0078D7?logo=microsoftedge&logoColor=white)](https://microsoftedge.microsoft.com/addons/detail/oieodonoblikabakfalmghlnjcinohnn)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-alexanderhe1212-open-backlink-kit-51a27165/badge.svg)](https://www.tensorblock.co/mcp/servers/github-alexanderhe1212-open-backlink-kit-51a27165)

**Zero-dependency Open SEO/GEO & White-Hat Backlink Closed-Loop Toolkit across 4 shareable surfaces: `npx` CLI, Zero-Config Local `MCP Server`, AI Agent `SKILL.md`, and Manifest V3 Chrome Extension (EN / 中文).**

Built for indie hackers, SaaS founders, B2B teams, and AI coding agents (Claude Code, Cursor, Antigravity, Codex) who want **verifiable search + AI-citation readiness, in-tool code fixes, a 30-day AI-executable growth plan, and DR 60+ white-hat authority** without bloated dependencies, link farms, or $129/mo subscriptions.

> Maintained by [**BuyerNova**](https://buyernova.com). Also try our free, no-login [**Domain Health & SPF/DKIM/DMARC Checker Suite**](https://buyernova.com/tools).

<p align="center">
  <img src="docs/scorecard-preview.svg" alt="Open Backlink Kit 12-Point Red/Green SEO and GEO Readiness Scorecard" width="540" />
</p>

---

## 4 Surfaces in One Zero-Dependency Repo

1. **`npx` CLI (`audit-url`, `lock` / `locks`, `backlinks`, `syndicate`)**:
   - **Instant Whole-Site 5-Dimension Crawler (`audit-site <domain>`)**: Concurrently crawls `sitemap.xml` + homepage links (up to 50 pages in seconds), scores across **5 plain-language executive dimensions** (Google/Bing Indexing, Products/Conversion, Content/GEO, Architecture, Off-Site Authority), and exports an interactive **Dark HTML Dashboard (`--report site-report.html`)** plus a **30-Day Whole-Site AI Growth Plan (`--growth-plan site-plan.md`)**.
   - **1-Second Zero-JS 13-Point Official Google & Microsoft SEO/GEO Auditor**: Audits live URLs or local `.html` files across **6 Indexing Blockers** (HTTP 200, RFC 9309 robots, zero-JS static words, canonical, Google Mobile-First viewport, Schema.org JSON-LD) and **7 Snippet & AI Grounding Signals** (title, single H1, meta description, Bing/Copilot semantic structure, citations, image alt, Answer-First intro).
   - **Live Official Standards Sync (`sync-standards`)**: Fetches official RSS/Atom feeds directly from Google Search Status Dashboard, Google Search Central Blog, and Microsoft Bing Webmaster Blog and injects the latest official updates into your 30-Day AI Growth Plan.
   - **Red/Green Scorecard (`--card out.svg`), Fix Pack (`--fix-pack fixes.md`) & 30-Day AI Growth Plan (`--growth-plan plan.md`)**: Exports a crisp `1080x1350` visual scorecard, ready-to-paste HTML/JSON-LD/`robots.txt` snippets, and a tailored 30-day SEO/GEO traffic blueprint ready to hand directly to any AI agent.
   - **90-Day Transition Rank Cooldown Lock (`lock` / `locks` / `decide-lock`)**: Configurable editorial cooldown lock (default 90 days) that prevents impatient title/H1/slug churn while search engines recrawl and evaluate updates.
   - **3,500+ White-Hat Backlink Targets + Live Verification + Official-API Syndication**: Multi-brand discovery, anchor-spam guardrails, GitHub PR status sync, live HTML link verification, and official REST syndication (DEV.to, LinkedIn, Bluesky).
2. **Zero-Config Local `MCP Server` (`bin/open-seo-mcp`)**:
   - Pure Node.js JSON-RPC 2.0 over `stdio` exposing `audit_seo_geo_url`, `generate_seo_geo_fix_pack`, `generate_seo_geo_growth_plan`, `audit_full_site`, `sync_official_seo_standards`, `find_whitehat_backlinks`, and `check_90d_page_lock` directly inside Claude Code, Cursor, Antigravity, and Codex.
   - **Try on [Glama MCP Server Directory](https://glama.ai/mcp/servers/Alexanderhe1212/open-backlink-kit)**: Browse all 7 MCP tools, inspect the server's quality score, and test it online with [MCP Inspector](https://glama.ai/mcp/inspector) before installing locally.
3. **AI Agent `SKILL.md` (`SKILL.md`)**:
   - Drop-in operational guardrails so autonomous coding agents audit static HTML, respect 90-day page locks, and execute white-hat link building safely.
4. **Browser Extension ([Chrome Web Store](https://chromewebstore.google.com/detail/seo-geo-auditor/cjihiidjikglbemcjnkmfgnmgihmkcfo) | [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/oieodonoblikabakfalmghlnjcinohnn) | `chrome-extension/`)**:
   - **SEO & GEO Auditor v3.3** (Manifest V3, **EN / 中文** toggle, least-privilege `activeTab` + `scripting` permissions): Computes **Dual Independent Scores** (`SEO Health 0-100` & `AI Visibility Readiness 0-100`), detects **Cloudflare Email Obfuscation** (`/cdn-cgi/l/email-protection` & `[email protected]`), measures real navigation **TTFB** (`>= 1,800 ms` AI retrieval cliff), separates **AI Search Bots** (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `PerplexityBot`) from **AI Training Bots** (`GPTBot`, `ClaudeBot`, `Google-Extended`), verifies **Raw HTML vs Rendered DOM Parity** (word parity %, H1, canonical, JSON-LD), groups findings into prioritized business-impact **Jobs (`J01`, `J02`, `J03`...)**, and exports a 1-click **`fix-prompt-<domain>.txt`** for Claude Code / Cursor / Codex / Antigravity alongside the 30-Day AI Growth Plan, Fix Pack (`.md`), `/llms.txt`, PNG Scorecard, and Whole-Site HTML Dashboard.

---

## 1. Quick Start (`npx` or Local CLI)

Run directly with zero `npm install` overhead (pure Node.js 18+ built-ins):

```bash
# Audit any live URL or local HTML file + generate SVG scorecard + Fix Pack + Prioritized fix-prompt.txt + 30-Day AI Growth Plan
npx github:Alexanderhe1212/open-backlink-kit audit-url https://buyernova.com/tools --card scorecard.svg --fix-pack fix-pack.md --fix-prompt fix-prompt.txt --growth-plan growth-plan.md

# Lock an optimized URL for 90 days so edits do not reset Google's Transition Rank window
npx github:Alexanderhe1212/open-backlink-kit lock https://buyernova.com/tools --days 90 --reason "12/12 SEO+GEO pass"
npx github:Alexanderhe1212/open-backlink-kit locks

# Query curated DR 60+ free white-hat backlink targets immediately
npx github:Alexanderhe1212/open-backlink-kit find --min-dr 60 --free-only --category saas --limit 10
```

Or clone locally for full multi-brand tracking and official-API syndication:

```bash
git clone https://github.com/Alexanderhe1212/open-backlink-kit.git
cd open-backlink-kit

node bin/backlinks.mjs audit-url ./landing.html --card ./scorecard.svg
node bin/backlinks.mjs init
node bin/backlinks.mjs sync
node bin/backlinks.mjs find --brand acme-saas --min-dr 60 --free-only --limit 15
```

### The 12 SEO & GEO Signals Audited (`0-100` Score)

| # | Pts | Signal | Why It Matters for Google, Bing & AI Search |
| :-: | :-: | :--- | :--- |
| 01 | 10 | **HTTP 200 / Reachable** | Confirms clean 2xx indexable response and non-empty static payload. |
| 02 | 8 | **`<title>` Length (30-60 weighted chars)** | Prevents SERP truncation while packing primary topic + brand entity. |
| 03 | 8 | **Single Descriptive `<h1>`** | Establishes unambiguous topical heading hierarchy (`>=10` weighted chars). |
| 04 | 8 | **Meta Description (70-160 chars)** | Controls snippet summary when search engines render meta previews. |
| 05 | 8 | **Canonical Tag Present** | Consolidates duplicate URL signals onto one absolute `https://` canonical. |
| 06 | 10 | **Static HTML Words (`>=300` without JS)** | `GPTBot`, `ClaudeBot`, and `PerplexityBot` skip heavy client JS hydration. |
| 07 | 8 | **Semantic `<table>` (`<thead>`/`<th>`)** | High-priority extraction format for Bing/Copilot grounding & Featured Snippets. |
| 08 | 10 | **`Schema.org` JSON-LD Present** | Validates `Article`, `FAQPage`, `Product`, `SoftwareApplication`, etc. |
| 09 | 8 | **Internal & External Citations** | Combines internal hub/spoke links with external primary-source citations. |
| 10 | 6 | **Image `alt` Attribute Coverage** | Accessibility + Google Images / multimodal entity understanding. |
| 11 | 8 | **AI & Search Crawler Access** | Verifies meta robots, `X-Robots-Tag`, and `/robots.txt` allow all 6 key bots. |
| 12 | 8 | **Answer-First Intro (40-100w after `<h1>`)** | Self-contained opening definition/verdict sized for verbatim AI citation. |

---

## 2. Zero-Config Local `MCP Server` Setup

Expose `audit_seo_geo_url`, `generate_seo_geo_fix_pack`, `generate_seo_geo_growth_plan`, `find_whitehat_backlinks`, and `check_90d_page_lock` to your AI coding assistant over standard JSON-RPC 2.0 `stdio`.

### Claude Code

```bash
claude mcp add open-backlink-kit -- npx -y -p github:Alexanderhe1212/open-backlink-kit open-seo-mcp
```

### Cursor / Antigravity (`mcp.json` or `mcp_config.json`)

```json
{
  "mcpServers": {
    "open-backlink-kit": {
      "command": "npx",
      "args": [
        "-y",
        "-p",
        "github:Alexanderhe1212/open-backlink-kit",
        "open-seo-mcp"
      ]
    }
  }
}
```

*(If you cloned the repository locally, you can point `"command": "node"` and `"args": ["/path/to/open-backlink-kit/bin/open-seo-mcp"]` for instant offline startup.)*

### Codex (`~/.codex/config.toml`)

```toml
[mcp_servers.open_backlink_kit]
command = "node"
args = ["/path/to/open-backlink-kit/bin/open-seo-mcp"]
```

---

## 3. Install as an AI Agent `SKILL.md`

Copy [`SKILL.md`](SKILL.md) into your workspace or global skills folder so your agent automatically checks 90-day locks, audits raw HTML, and runs white-hat backlink verification:

```bash
mkdir -p .agents/skills/open-backlink-kit
curl -fsSL https://raw.githubusercontent.com/Alexanderhe1212/open-backlink-kit/main/SKILL.md \
  -o .agents/skills/open-backlink-kit/SKILL.md
```

---

## 4. Chrome Extension: SEO & GEO One-Click Auditor

Located in [`chrome-extension/`](chrome-extension/) (or download `seo-geo-one-click-auditor-chrome-v2.0.0.zip` from [GitHub Releases](https://github.com/Alexanderhe1212/open-backlink-kit/releases)).

### Features
- **Live DOM vs Raw Server HTML Comparison**: Fetches `location.href` without JS execution and compares word count and headings against the live hydrated DOM, immediately flagging CSR / JS-only invisibility.
- **12-Point Red/Green Checklist + Copyable Fixes**: Scores all 12 SEO & GEO checks (`0-100`) with 1-click **Copy Fix** and **Copy Fixes (Markdown)** buttons.
- **1-Click Shareable PNG Scorecard**: Renders a crisp `1080x1350` Red/Green Scorecard PNG right inside `<canvas>` with zero external requests.
- **Least-Privilege Manifest V3**: Uses only `activeTab` and `scripting` when clicked. Zero background tracking, zero remote code.

### Load Unpacked in 15 Seconds
1. Open `chrome://extensions` in Chrome, Brave, Arc, or Edge.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `chrome-extension/` folder.
4. Pin **SEO & GEO One-Click Auditor** and click it on any webpage.

---

## Full CLI Command Reference

### `bin/backlinks.mjs` (`npx open-backlink-kit <command>`)

| Command | What it does |
| :--- | :--- |
| `audit-url <url-or-file> [--card out.svg] [--json]` | Runs the 12-point zero-JS SEO & GEO audit and optionally saves a `1080x1350` Red/Green SVG scorecard. |
| `lock <url> [--days 90] [--reason "..."] [--unlock]` | Registers (or removes) a 90-day Transition Rank edit cooldown lock in `state/page-locks.json`. |
| `decide-lock <url> [--days 90] [--reason "..."]` | Checks if a URL is locked (`HOLD_EDITS`) or unlocked (`SAFE_TO_EDIT`), optionally locking if unlocked. |
| `locks [--json]` | Lists active locked pages (with days remaining) vs cooldown-completed unlocked pages. |
| `init` | Copies `brands.example.json` to `brands.json` if it does not exist (never overwrites). |
| `sync` | Downloads the latest `destinations.json` (3,500+ curated sites) into local `state/`. |
| `brands` | Lists configured brands, pool counts, and `50 Referring Domains` milestone progress. |
| `find [--brand <slug>]` | Filters targets by `--min-dr`, `--free-only`, `--dofollow`, `--type`, `--category`, `--query`. Works zero-config before `sync` using a curated starter pool. |
| `verify <url1> [url2...]` | Concurrent HTTP liveness check (`LIVE`, `WAF/BROWSER_ONLY`, `DEAD_OR_ERROR`). |
| `import-csv --brand <slug> <file.csv>` | Imports competitor backlink CSV exports (Bing Webmaster / Ahrefs), deduplicating by domain. |
| `track --brand <slug> --url <url> --status <status>` | Records `ready`, `submitted`, `published`, or `skipped` links with `--dr`, `--target`, and `--anchor`. |
| `sync-prs --brand <slug>` | Checks submitted GitHub PRs via `gh` and promotes merged PRs to `published`. |
| `audit-live --brand <slug>` | Fetches all `published` pages to confirm `HTTP 200` and live HTML domain link presence. |
| `card --brand <slug>` | Outputs ready-to-paste human directory submission cards (never bypasses CAPTCHAs). |
| `handoff --brand <slug>` | Generates a Markdown handoff snapshot with a 28-day GSC & AI-citation review checklist. |
| `export-md --brand <slug> [--out <file.md>]` | Exports `state/tracker-<brand>.json` as a DR-sorted Markdown progress report. |
| `status [--brand <slug>]` | Prints funnel counts, `50 Referring Domains` progress, and anchor-text guardrail status. |

### `bin/syndicate.mjs`

Per-brand credentials live outside the repository at `~/.config/open-backlink-kit/tokens.json` (`chmod 600`):

```bash
node bin/syndicate.mjs check --brand acme-saas
node bin/syndicate.mjs devto article.md --brand acme-saas --dry-run
node bin/syndicate.mjs all article.md --brand acme-saas --dry-run
```

---

## Running Tests

```bash
npm test
```

---

## From Free SEO/GEO Audits to Local-First B2B Buyer Research (Free-to-Pro Bridge)

`open-backlink-kit` is 100% free and MIT-licensed forever. When your website and domain authentication pass these checks and you are ready to research overseas B2B buyers and manage export outreach privately on your own machine, try [**BuyerNova Desktop**](https://buyernova.com/download):

- **Local-First B2B Buyer Research & Export CRM** for macOS and Windows (3 free sandbox searches, no credit card required).
- **100% Local SQLite Storage** with `0` cloud lead lock-in and anytime CSV/Excel export.
- **Built-in Sender Protection**: local pre-send MX/SMTP verification, conservative `30/day (+10/week)` corporate SMTP ramp-up, and `5%` hard-bounce auto-pause.

-> [**Download BuyerNova Desktop**](https://buyernova.com/download) | [**Explore Free Deliverability Tools**](https://buyernova.com/tools)

---

## Maintained By

Built and maintained by [**BuyerNova**](https://buyernova.com), Local-First B2B Buyer Research & Export CRM Software.

Free, zero-login domain and deliverability diagnostics at [**buyernova.com/tools**](https://buyernova.com/tools):
- [Domain Email Health & SPF/DKIM/DMARC Checker](https://buyernova.com/tools/domain-health-checker)
- [SPF & DMARC Record Generator](https://buyernova.com/tools/spf-dmarc-record-generator)
- [Cold Email Deliverability Checker](https://buyernova.com/tools/cold-email-deliverability-checker)

## License

[MIT](LICENSE)
