---
name: open-backlink-kit
description: Multi-brand white-hat backlink discovery, anchor-text risk auditing, GitHub PR sync, live link verification, and brand-isolated official-API syndication workflow.
---

# Open Backlink Kit — AI Agent Skill

Use this skill with `open-backlink-kit` (`bin/backlinks.mjs` and `bin/syndicate.mjs`) to run a repeatable, white-hat backlink and GEO off-site corroboration loop for any website.

## Core Guardrails
1. **Strict Brand Isolation**: Always pass `--brand <slug>`. Never mix API credentials, canonical URLs, or brand terms across projects.
2. **Quality Over Spam**: Focus on DR 60+ free directories, curated GitHub Awesome lists (verify `CONTRIBUTING.md`), trade publications, and authentic community discussions. Never bypass CAPTCHAs or submit to link farms.
3. **Verify Live Links**: Never rely on memory or unverified reports—run `audit-live` and `sync-prs` to confirm HTTP 200 and live domain mentions.
4. **Healthy Anchor Ratios**: Keep commercial/exact-match anchors under 40% and never point the same anchor to multiple competing URLs.

## Standard Loop
```bash
node bin/backlinks.mjs sync
node bin/backlinks.mjs find --brand <slug> --min-dr 60 --free-only --limit 15
node bin/backlinks.mjs verify <url1> <url2>
node bin/backlinks.mjs card --brand <slug> --limit 3
node bin/syndicate.mjs devto article.md --brand <slug> --dry-run
node bin/backlinks.mjs track --brand <slug> --url <url> --status published --dr 91 --anchor "Brand Name"
node bin/backlinks.mjs sync-prs --brand <slug>
node bin/backlinks.mjs audit-live --brand <slug>
node bin/backlinks.mjs handoff --brand <slug>
```
