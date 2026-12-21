#!/usr/bin/env node
/**
 * Open Backlink Kit v2.0 - Brand-Isolated Official-API Content Syndicator
 * Maintained by BuyerNova (https://buyernova.com/tools) | MIT License
 *
 * Supports official APIs only:
 *   - DEV.to   (REST API: https://dev.to/api/articles)
 *   - LinkedIn (Official Posts REST API: https://api.linkedin.com/rest/posts)
 *   - Bluesky  (AT Protocol: https://bsky.social/xrpc/com.atproto.repo.createRecord)
 *
 * Usage:
 *   syndicate check --brand <slug>
 *   syndicate devto <article.md> --brand <slug> [--draft] [--dry-run]
 *   syndicate linkedin <article.md> --brand <slug> [--dry-run]
 *   syndicate bluesky <article.md> --brand <slug> [--dry-run]
 *   syndicate all <article.md> --brand <slug> [--draft] [--dry-run]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTrackerUrls } from '../src/link-evidence.mjs';
import { checkBrandIsolation } from '../src/lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const TOKEN_PATH = process.env.SYNDICATE_TOKEN_FILE || path.join(os.homedir(), '.config', 'open-backlink-kit', 'tokens.json');
const EXIT_NOT_CONFIGURED = 3;
const EXIT_ISOLATION_BLOCKED = 4;

function resolveBrandsPath() {
  if (process.env.BACKLINKS_BRANDS_FILE) return process.env.BACKLINKS_BRANDS_FILE;
  const local = path.join(process.cwd(), 'brands.json');
  if (fs.existsSync(local)) return local;
  const userPath = path.join(ROOT_DIR, 'brands.json');
  if (fs.existsSync(userPath)) return userPath;
  return path.join(ROOT_DIR, 'brands.example.json');
}

export function loadBrandsMap(brandsPath = resolveBrandsPath()) {
  if (!fs.existsSync(brandsPath)) return {};
  return JSON.parse(fs.readFileSync(brandsPath, 'utf8')).brands || {};
}

export function loadBrandTokens(brand, tokenPath = TOKEN_PATH) {
  if (!fs.existsSync(tokenPath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
    return raw?.brands?.[brand] || {};
  } catch {
    return {};
  }
}

export function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw.trim() };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    let v = line.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    meta[k] = v;
  }
  return { meta, body: m[2].trim() };
}

export function parseTags(tagStr) {
  if (!tagStr) return [];
  return tagStr
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((t) => t.trim().replace(/^["']|["']$/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, 4);
}

export function runIsolationGuard(brand, { meta, body }, brandsMap) {
  const combined = [meta.title, meta.description, meta.canonical_url, body].filter(Boolean).join('\n');
  const res = checkBrandIsolation(combined, brand, brandsMap);
  if (!res.ok) return res;
  const expected = String(brandsMap?.[brand]?.domain || '').toLowerCase().replace(/^www\./,'');
  if (meta.canonical_url) {
    try {
      const page = new URL(meta.canonical_url);
      assertTrackerUrls(brand,brandsMap,meta.canonical_url,meta.canonical_url);
      if (page.hostname.replace(/^www\./,'') !== expected) throw Error();
    } catch {
      return {ok:false, violations:['Use the configured public brand host and a clean canonical URL.']};
    }
  }
  return { ok: true, violations: [] };
}

async function publishDevTo(brand, parsed, tokens, { isDraft, isDryRun }) {
  const apiKey = tokens.devto_api_key?.trim();
  if (!apiKey && !isDryRun) {
    console.error(`[DEV.to not configured for "${brand}"] Set brands.${brand}.devto_api_key in ${TOKEN_PATH}`);
    return { ok: false, code: EXIT_NOT_CONFIGURED };
  }
  if (!parsed.meta.title) throw new Error('Markdown frontmatter missing title');
  const payload = {
    article: {
      title: parsed.meta.title,
      body_markdown: parsed.body,
      published: !isDraft,
      description: parsed.meta.description || '',
      tags: parseTags(parsed.meta.tags),
      ...(parsed.meta.canonical_url ? { canonical_url: parsed.meta.canonical_url } : {}),
    },
  };
  if (isDryRun) {
    console.log(`[DRY-RUN OK] DEV.to brand=${brand} draft=${isDraft} chars=${parsed.body.length}`);
    return { ok: true, dryRun: true };
  }
  const res = await fetch('https://dev.to/api/articles', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
      'User-Agent': 'open-backlink-kit/1.0',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`DEV.to API HTTP ${res.status}`);
  console.log(`[OK] DEV.to [${brand}] ${isDraft ? 'Draft' : 'Published'}: ${data.url} (id=${data.id})`);
  return { ok: true, url: data.url, id: data.id };
}

async function publishLinkedIn(brand, parsed, tokens, { isDryRun }) {
  const token = tokens.linkedin_access_token?.trim();
  const authorUrn = tokens.linkedin_author_urn?.trim();
  if ((!token || !authorUrn) && !isDryRun) {
    console.error(`[LinkedIn not configured for "${brand}"] Set linkedin_access_token & linkedin_author_urn in ${TOKEN_PATH}`);
    return { ok: false, code: EXIT_NOT_CONFIGURED };
  }
  const commentary = parsed.body.slice(0, 2900);
  const payload = {
    author: authorUrn || 'urn:li:person:DRY_RUN',
    commentary,
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };
  if (isDryRun) {
    console.log(`[DRY-RUN OK] LinkedIn brand=${brand} chars=${commentary.length}`);
    return { ok: true, dryRun: true };
  }
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Restli-Protocol-Version': '2.0.0',
      'Linkedin-Version': process.env.LINKEDIN_API_VERSION || '202601',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`LinkedIn API HTTP ${res.status}`);
  }
  const postId = res.headers.get('x-restli-id') || '(created)';
  console.log(`[OK] LinkedIn [${brand}] Published: ${postId}`);
  return { ok: true, id: postId };
}

async function publishBluesky(brand, parsed, tokens, { isDryRun }) {
  const handle = tokens.bluesky_handle?.trim();
  const appPassword = tokens.bluesky_app_password?.trim();
  if ((!handle || !appPassword) && !isDryRun) {
    console.error(`[Bluesky not configured for "${brand}"] Set bluesky_handle & bluesky_app_password in ${TOKEN_PATH}`);
    return { ok: false, code: EXIT_NOT_CONFIGURED };
  }
  const baseText = parsed.meta.description || parsed.body.split(/\r?\n\r?\n/)[0] || parsed.meta.title || '';
  const suffix = parsed.meta.canonical_url ? `\n\n${parsed.meta.canonical_url}` : '';
  const text = (baseText.slice(0, Math.max(0, 295 - suffix.length)) + suffix).slice(0, 300);
  if (isDryRun) {
    console.log(`[DRY-RUN OK] Bluesky brand=${brand} chars=${text.length}`);
    return { ok: true, dryRun: true };
  }
  const sessionRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: handle, password: appPassword }),
  });
  const session = await sessionRes.json().catch(() => ({}));
  if (!sessionRes.ok || !session.accessJwt) {
    throw new Error(`Bluesky auth failed HTTP ${sessionRes.status}`);
  }
  const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.accessJwt}`,
    },
    body: JSON.stringify({
      repo: session.did,
      collection: 'app.bsky.feed.post',
      record: {
        $type: 'app.bsky.feed.post',
        text,
        createdAt: new Date().toISOString(),
      },
    }),
  });
  const post = await postRes.json().catch(() => ({}));
  if (!postRes.ok) throw new Error(`Bluesky post failed HTTP ${postRes.status}`);
  console.log(`[OK] Bluesky [${brand}] Published: ${post.uri}`);
  return { ok: true, uri: post.uri };
}

function parseCli(argv) {
  const cmd = argv[0];
  let brand = null;
  let isDraft = false;
  let isDryRun = false;
  let filePath = null;
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--draft') isDraft = true;
    else if (a === '--dry-run') isDryRun = true;
    else if (a === '--brand' && brand===null) brand = argv[++i];
    else if (a.startsWith('--brand=') && brand===null) brand = a.slice('--brand='.length);
    else if (!a.startsWith('-') && !filePath) filePath = a;
    else return {invalid:true};
  }
  return { cmd, brand, isDraft, isDryRun, filePath };
}

async function main() {
  const { cmd, brand, isDraft, isDryRun, filePath, invalid } = parseCli(process.argv.slice(2));
  if (invalid || (isDraft && cmd !== 'devto')) {
    console.error('Unknown or conflicting options. Only devto supports a remote --draft. Use --dry-run for local review.');
    process.exitCode = 2;
    return;
  }
  if (!cmd || cmd === '--help' || cmd === 'help') {
    console.log('Usage: syndicate <check|devto|linkedin|bluesky|all> [article.md] --brand <slug> [--draft] [--dry-run]');
    return;
  }

  const brandsMap = loadBrandsMap();
  if (!brand || !Object.hasOwn(brandsMap,brand) || !brandsMap[brand] || !/^[a-z0-9_-]+$/i.test(brand)) {
    console.error(`Missing or unknown --brand <slug>. Available: ${Object.keys(brandsMap).join(', ')}`);
    process.exitCode = 2;
    return;
  }

  const tokens = isDryRun ? {} : loadBrandTokens(brand);
  if (cmd === 'check') {
    console.log(`Brand: ${brand} (${brandsMap[brand].domain}) | Token file: ${TOKEN_PATH}`);
    console.log(`  DEV.to API Key:   ${tokens.devto_api_key ? 'CONFIGURED' : 'MISSING'}`);
    console.log(`  LinkedIn OAuth:   ${tokens.linkedin_access_token && tokens.linkedin_author_urn ? 'CONFIGURED' : 'MISSING'}`);
    console.log(`  Bluesky AppPass:  ${tokens.bluesky_handle && tokens.bluesky_app_password ? 'CONFIGURED' : 'MISSING'}`);
    return;
  }

  if (!filePath || !fs.existsSync(filePath)) {
    console.error(`Missing markdown file: ${filePath || '(none)'}`);
    process.exitCode = 2;
    return;
  }

  const parsed = parseFrontmatter(fs.readFileSync(filePath, 'utf8'));
  const guard = runIsolationGuard(brand, parsed, brandsMap);
  if (!guard.ok) {
    console.error(`[BLOCKED] Brand isolation guardrail failed for "${brand}":`);
    for (const v of guard.violations) console.error(`  - ${v}`);
    process.exitCode = EXIT_ISOLATION_BLOCKED;
    return;
  }

  const opts = { isDraft, isDryRun };
  if (cmd === 'devto') {
    const r = await publishDevTo(brand, parsed, tokens, opts);
    if (!r.ok) process.exitCode = r.code || 1;
  } else if (cmd === 'linkedin') {
    const r = await publishLinkedIn(brand, parsed, tokens, opts);
    if (!r.ok) process.exitCode = r.code || 1;
  } else if (cmd === 'bluesky') {
    const r = await publishBluesky(brand, parsed, tokens, opts);
    if (!r.ok) process.exitCode = r.code || 1;
  } else if (cmd === 'all') {
    const results = [];
    if (tokens.devto_api_key || isDryRun) results.push(await publishDevTo(brand, parsed, tokens, opts));
    if ((tokens.linkedin_access_token && tokens.linkedin_author_urn) || isDryRun) results.push(await publishLinkedIn(brand, parsed, tokens, opts));
    if ((tokens.bluesky_handle && tokens.bluesky_app_password) || isDryRun) results.push(await publishBluesky(brand, parsed, tokens, opts));
    if (!results.length || results.some((r) => !r.ok)) process.exitCode = EXIT_NOT_CONFIGURED;
  } else {
    console.error(`Unknown command: ${cmd}`);
    process.exitCode = 2;
  }
}

const invokedSyndicatePath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (
  invokedSyndicatePath &&
  fs.existsSync(invokedSyndicatePath) &&
  fs.realpathSync(invokedSyndicatePath) === fs.realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    await main();
  } catch (err) {
    const safe = /^(?:DEV\.to API|LinkedIn API|Bluesky (?:auth|post) failed) HTTP [1-5]\d\d$/.test(err.message);
    console.error(safe ? err.message : 'Check inputs and platform status. A request may have an unknown outcome. Verify before retrying.');
    process.exitCode = 1;
  }
}
