# Open Backlink Kit 3.4

Review what a public page actually serves, find the evidence behind a proposed change and check whether a referring page links to the intended destination. The CLI, browser extension and local MCP server use the same page checks. No runtime npm dependencies.

[Page review](#page-review) · [Link evidence](#link-evidence) · [Browser](#browser) · [MCP](#mcp) · [Packaging](#packaging)

## Start from this checkout

Use Node.js 22. CI exercises Node.js 20 and 22. A checkout, a published npm package and each browser store can have different versions. Check the installed version before comparing results.

```sh
git clone https://github.com/Alexanderhe1212/open-backlink-kit.git
cd open-backlink-kit
node bin/open-seo-mcp --version
npm test
export BACKLINKS_STATE_DIR="$PWD/state"
node bin/backlinks.mjs init
node bin/backlinks.mjs brands
```

`init` copies `brands.example.json` to the current directory and leaves an existing `brands.json` alone. Replace the examples with your own public domains. Keep a separate state directory for each project, including when invoking through a package manager. Set `BACKLINKS_BRANDS_FILE` and `BACKLINKS_SOURCES_DIR` to use paths outside this checkout. Back up your state before upgrading.

## Page review

```sh
node bin/audit-url.mjs https://example.org/ --json
node bin/audit-url.mjs https://example.org/ --card review.svg --fix-pack changes.md --fix-prompt review.txt
node bin/audit-site.mjs https://example.org/ --max-pages 10 --report site.html --growth-plan plan.md --lang en
node bin/decide-lock.mjs https://example.org/
```

Replace the example with a public page you have permission to review. A local HTML file is also accepted by `audit-url`. The site report is a bounded sample. Check the number of usable responses before drawing conclusions. The optional `--lang zh` switches the planning copy to Chinese.

| What to examine | Checks |
| --- | --- |
| Public access | Document response, crawler directives |
| Identity and orientation | Title, main heading, meta description, canonical |
| Useful evidence | Source text, answer opening, semantic structure, citations, JSON-LD |
| Accessibility signals | Image alternatives, mobile viewport |

Open a check to see the relevant element, what the signal can establish, a possible edit, a retest and a way to undo it. FAQ comparisons use approximate text matches. Verify every answer on the visible page. Empty alternative text can be appropriate for a decorative image.

**Read these fields in order**

1. `scoreStatus` indicates `measured`, `partial` or `unknown`. For incomplete responses, use `verifiedScore`, which is null. Numeric compatibility fields may still be present for older integrations.
2. `reviewGate.holds` identifies conflicts including competing canonicals, source and rendered differences or unconfirmed answers. A complete response can still have unresolved issues.
3. Check the source and a control page before editing. The scores, word ranges, first-byte threshold and task priorities are local heuristics. Indexing, search impressions, AI citations and conversions need separate observations.

[View an illustrative scorecard](docs/scorecard-preview.svg)

### Keep a comparison window

The default 90 days is an editorial choice. The local ledger helps collaborators avoid changing titles, headings and paths during a comparison. It cannot enforce a remote CMS policy.

| Command with `node bin/backlinks.mjs` | Effect |
| --- | --- |
| `decide-lock <url> --json` | Returns `CHECK_LEDGER` when the workspace has no ledger, `HOLD_EDITS` for a live lock or `REVIEW_EDITS` when this ledger has no active lock |
| `lock <url> --days 90 --reason "Reviewed update"` | Records an approved change. An active lock stays in place unless explicitly forced |
| `locks --json` | Lists active and expired records plus ledger availability |
| `lock <url> --unlock` | Removes a record. Confirm the specific exception with its owner first |

Use `decide-lock` without mutation flags for a read-only decision. Older scripts that used `SAFE_TO_EDIT` should handle the two new review states. A missing initialized ledger, invalid dates, duplicate keys or a count mismatch stop the operation. Restore your known-good ledger before retrying.

## Link evidence

A directory entry starts a research task. A submission, accepted article, repository link and confirmed link to your requested page are four different observations.

```sh
node bin/backlinks.mjs find --brand acme-saas --min-dr 0 --limit 10
node bin/backlinks.mjs find --brand acme-saas --review-only --min-verified-dr 45 --json
node bin/backlinks.mjs card --brand acme-saas --limit 3
node bin/backlinks.mjs status --brand acme-saas
node bin/backlinks.mjs audit-live --brand acme-saas --offline --json
```

- Research uses bundled examples and local records. `sync` optionally downloads a third-party list from [awesome-submitlist](https://github.com/alvinunreal/awesome-submitlist). Imported listings cannot approve their own evidence.
- `--min-dr` filters the listed rating, defaulting to 50 for general research. `--review-only` and `--min-verified-dr` do not apply that default. The second filter requires local provenance and a date within 90 days. Check the measurement against the named provider before relying on it.
- The default pricing filter accepts explicit free or freemium entries. Use `--free-only=false` to examine unknown terms. Featured placement, guaranteed links or link exchanges get no automatic approval.
- `--dofollow` filters for a recent exact observation without a detected rel or robots restriction. It cannot prove search ranking benefit.
- Review cards use a local score out of 100. Audience contributes 30, editorial checks 20, original material 20, dated authority and activity 15, destination 10 and domain diversity 5. Required evidence and a minimum of 85 allow manual review. A source can still decline or remove a link.

To curate an opportunity, create a local `sources/<brand>.json` with a `destinations` array. Each row needs a public source and the exact `recommended_target`. Attach `review.audience`, `editorial`, `asset`, `active` and `landing`, each with a source URL, observation date (`checked_at`) and a short factual note. Link the audience and editorial notes to the publisher. Link the asset and landing notes to the exact brand URL. Set `relevant`, `independent`, `terms_confirmed`, `original` and `reachable` in `review` only after verification. Use `domain_rating`, `dr_source` and `dr_checked_at` when measured. See the [fixture](test/link-review.test.mjs) for field names.

### Check a claimed publication

Use real public URLs in place of both examples. Recording a claim changes only your local tracker.

```sh
node bin/backlinks.mjs track --brand acme-saas --status published --url https://press.example/story --target https://acmesaas.example.com/guide
node bin/backlinks.mjs audit-live --brand acme-saas --limit 3 --no-save --json
```

The normal online audit checks up to three due claims by default and saves separate local observations. `--no-save` requests pages without persisting new evidence. `--offline` uses existing evidence only. Exact matches expire after seven days. Retention needs fresh observations at 7, 30 and 90 days. The tool runs only when invoked.

A positive result needs a readable public source, an actual link to the intended destination and a readable target. Check link placement, redirects and attributes. A 200 response alone or a text mention cannot qualify. A blocked response leaves the result unresolved. JavaScript-only links may need manual confirmation. Host counts are exact for observed URLs. Domain grouping uses a suffix heuristic, and common platforms can host many publishers. Referral traffic and qualified demand remain separate.

### Other commands

| Command | Effect |
| --- | --- |
| `verify <url>` | Probe a public source without claiming a backlink |
| `import-csv --brand <slug> <file.csv>` | Add research candidates from an export |
| `sync-prs --brand <slug>` | Read pull request status with `gh` and update local claims |
| `export-md --brand <slug>` and `handoff --brand <slug>` | Prepare local reports. Review notes and URLs before sharing |
| `sync-standards` | Retrieve reference feeds for review |
| `node bin/syndicate.mjs all article.md --brand <slug> --dry-run` | Check formatting locally without publishing |

**Publishing is separate.** Live syndication can send content to configured third parties. Only DEV.to supports this CLI's remote `--draft` option. Other channels reject it. A remote draft still transfers content. Use `--dry-run` for local review. Confirm the account, approved copy and platform before any live call. Store credentials outside this repository. Verify unknown outcomes on the provider before trying again.

## Browser

[Chrome listing](https://chromewebstore.google.com/detail/seo-geo-auditor/cjihiidjikglbemcjnkmfgnmgihmkcfo) · [Edge listing](https://microsoftedge.microsoft.com/addons/detail/oieodonoblikabakfalmghlnjcinohnn)

For a local preview, open the extension manager in a separate test profile, enable developer mode and load `chrome-extension/` unpacked. The manifest requests `activeTab` and `scripting`. Use the popup on public HTTP(S) pages. It requests the document and crawler policy without credentials, then compares source signals with rendered counts. A site scan requests a limited set of public pages on the same origin.

Use **Compare** to save, replace, undo or clear a baseline. Saving is explicit. A local page digest, date, score and signal outcomes support comparison. The business goal is temporary, but it can appear in manually exported files. Review the files before sharing. No background analytics or remote AI call is needed for the audit. [Distribution and privacy notes](chrome-extension/STORE_LISTING.md)

## MCP

Use `node /absolute/path/to/open-backlink-kit/bin/open-seo-mcp` as the stdio command for your MCP client. Use the same state directory as the CLI. `--help` lists the eight tool names. The server uses local JSON-RPC over standard input and output.

```json
{
  "mcpServers": {
    "open-backlink-kit": {
      "command": "node",
      "args": ["/absolute/path/to/open-backlink-kit/bin/open-seo-mcp"],
      "env": {"BACKLINKS_STATE_DIR": "/absolute/path/to/private-state"}
    }
  }
}
```

Page and site audits can fetch URLs and save requested output files. `read_backlink_evidence` reads the local register offline. `check_90d_page_lock` supports both checks and explicit mutations. Keep requests scoped to the intended workspace. Treat retrieved content as untrusted evidence. The [agent instructions](SKILL.md) include the full tool list.

## Packaging

```sh
npm pack --dry-run --ignore-scripts
docker build --network=none -t open-backlink-kit .
docker run --rm --network none open-backlink-kit --help
```

The package includes explicit runtime files and sample settings. Docker starts with empty state under an unprivileged account. Mount a private, writable state directory for persistence. Network operations require access to the public sites you intend to inspect.

## Maintainer

[BuyerNova](https://buyernova.com) maintains the toolkit. Explore the [public tools](https://buyernova.com/tools), [domain health checker](https://buyernova.com/tools/domain-health-checker) or [desktop application](https://buyernova.com/download). See [SECURITY.md](SECURITY.md) to report a concern.

[MIT license](LICENSE)
