# Open Backlink Kit

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](package.json)

**Zero-dependency, multi-brand white-hat backlink discovery, anchor-risk auditing, live link verification, and official-API content syndication CLI + AI Agent Skill.**

Built for indie hackers, SaaS founders, B2B teams, and AI coding agents (Antigravity, Claude Code, Codex, Cursor) who want **high-DR white-hat backlinks and GEO third-party citations** without link farms, bloated dashboards, or $129/mo subscriptions.

> Maintained by [**BuyerNova**](https://buyernova.com) — also check out our 100% free, no-login [**Email Deliverability & SPF/DKIM/DMARC Tools Suite**](https://buyernova.com/tools).

---

## Why Open Backlink Kit?

- **3,500+ Junk-Free Targets Synced Automatically**: Pulls weekly curated directories, GitHub Awesome lists, subreddits, newsletters, and launch sites (from [`awesome-submitlist`](https://github.com/alvinunreal/awesome-submitlist)), with inferred platform DR (`github.com` 96, `reddit.com` 91, `dev.to` 91) so high-authority targets are never filtered out.
- **Multi-Brand Isolation by Code**: Manage SaaS and B2B sites from one CLI without ever leaking domains, forbidden terms, or API keys across brands. Supports vertical-only private pools (`use_public_pool: false`).
- **Anchor-Text & Cannibalization Guardrail**: Automatically flags when the same anchor points to multiple competing URLs or when exact-match commercial anchors exceed 40%.
- **Verify What Is Actually Live**: `sync-prs` checks GitHub PR merge status via `gh`, and `audit-live` fetches every published backlink page to confirm `HTTP 200` and that your domain link is still present in HTML.
- **Brand-Isolated Official-API Syndication**: Cross-post technical articles via official APIs (**DEV.to**, **LinkedIn Posts API**, **Bluesky AT Protocol**) with pre-publish isolation checks and `--dry-run`.
- **AI Agent Ready**: Ships with [`SKILL.md`](SKILL.md) and a `handoff` command that generates a 28-day GSC & AI-citation review snapshot before context compaction.

---

## Quick Start

```bash
git clone https://github.com/Alexanderhe1212/open-backlink-kit.git
cd open-backlink-kit
node bin/backlinks.mjs init          # creates brands.json from brands.example.json safely

# 1. Sync 3,500+ curated public destinations
node bin/backlinks.mjs sync

# 2. Find free, DR 60+ targets not yet submitted for your brand
node bin/backlinks.mjs find --brand acme-saas --min-dr 60 --free-only --limit 15

# 3. Search high-DR GitHub Awesome lists by topic
node bin/backlinks.mjs find --brand acme-saas --type github --query email --limit 10

# 4. Generate 1-minute copy-paste cards for gated high-DR directories
node bin/backlinks.mjs card --brand acme-saas --limit 3
```

---

## CLI Command Reference

### `bin/backlinks.mjs`

| Command | What it does |
| :--- | :--- |
| `init` | Copies `brands.example.json` to `brands.json` in the current directory if it does not already exist (never overwrites). |
| `sync` | Syncs the latest `destinations.json` (3,500+ curated sites) into local `state/`. |
| `brands` | Lists all configured brands, pool counts, and `50 Referring Domains` progress. |
| `find --brand <slug>` | Filters by `--min-dr`, `--free-only`, `--dofollow`, `--type`, `--category`, `--query`, automatically excluding tracked URLs & PR repos. |
| `verify <url1> [url2...]` | Concurrent HTTP liveness check (`LIVE`, `WAF/BROWSER_ONLY`, `DEAD_OR_ERROR`). |
| `import-csv --brand <slug> <file.csv>` | Imports competitor backlink exports (Bing Webmaster / Ahrefs CSV), deduplicating by domain and filtering by `--min-dr`. |
| `track --brand <slug> --url <url> --status <status>` | Records `ready`, `submitted`, `published`, or `skipped` links with optional `--dr`, `--type`, `--target`, and `--anchor`. |
| `sync-prs --brand <slug>` | Uses GitHub CLI (`gh`) to check all submitted GitHub PRs and automatically promote merged PRs to `published`. |
| `audit-live --brand <slug>` | Fetches all `published` pages to verify `HTTP 200` and confirm your domain link is still present in HTML. |
| `card --brand <slug>` | Outputs ready-to-paste directory submission cards for human 1-minute submission (never bypasses CAPTCHAs). |
| `handoff --brand <slug>` | Generates a Markdown handoff snapshot with a 28-day GSC & AI-citation review checklist. |
| `export-md --brand <slug> [--out <file.md>]` | Exports `state/tracker-<brand>.json` as a clean Markdown progress report with `50 RD` milestone and DR-sorted published/pending tables. |
| `status [--brand <slug>]` | Prints funnel counts, `50 Referring Domains` milestone progress, and anchor-text guardrail status (`OK`/`WARN`). |

### `bin/syndicate.mjs`

Per-brand credentials live outside the repository at `~/.config/open-backlink-kit/tokens.json` (`chmod 600`):

```json
{
  "brands": {
    "acme-saas": {
      "devto_api_key": "YOUR_DEVTO_KEY",
      "linkedin_access_token": "YOUR_LINKEDIN_TOKEN",
      "linkedin_author_urn": "urn:li:person:YOUR_ID",
      "bluesky_handle": "yourhandle.bsky.social",
      "bluesky_app_password": "YOUR_APP_PASSWORD"
    }
  }
}
```

```bash
node bin/syndicate.mjs check --brand acme-saas
node bin/syndicate.mjs devto article.md --brand acme-saas --dry-run
node bin/syndicate.mjs devto article.md --brand acme-saas
```

---

## Use as an AI Agent Skill

Copy [`SKILL.md`](SKILL.md) into your agent's skills directory (e.g., `.agents/skills/open-backlink-kit/SKILL.md` or `.claude/skills/open-backlink-kit/SKILL.md`) so your coding agent automatically follows the white-hat discovery, verification, and handoff workflow.

---

## Running Tests

```bash
npm test
```

---

## Maintained By

Built and maintained by [**BuyerNova**](https://buyernova.com) — Local-First B2B Buyer Research & Export CRM.

If you run B2B outreach or manage sending domains, try our free, zero-login web utilities:
- [Domain Email Health & SPF/DKIM/DMARC Checker](https://buyernova.com/tools/domain-health-checker)
- [SPF & DMARC Record Generator](https://buyernova.com/tools/spf-dmarc-record-generator)
- [Cold Email Deliverability Checker](https://buyernova.com/tools/cold-email-deliverability-checker)

## License

[MIT](LICENSE)
