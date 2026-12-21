import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditAnchorProfile,
  checkBrandIsolation,
  filterDestinations,
  formatTrackerMarkdown,
  inferDomainRating,
  isFreePricing,
  mergeDestinationPools,
  normalizeDomain,
  normalizeUrl,
  parseCompetitorCsv,
  summarizeTracker,
  upsertTrackerRecord,
} from '../src/lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CLI_PATH = path.join(ROOT_DIR, 'bin', 'backlinks.mjs');
const brandsMap = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'brands.example.json'), 'utf8')).brands;

const SAMPLE_DESTINATIONS = [
  {
    slug: 'saashub',
    name: 'SaaSHub',
    type: 'directory',
    website_url: 'https://www.saashub.com/',
    submission_url: 'https://www.saashub.com/submit',
    description: 'SaaS comparison and software alternatives directory.',
    pricing: 'free',
    link_type: 'dofollow',
    domain_rating: 81,
    monthly_traffic: 900000,
    categories: ['software', 'saas'],
  },
  {
    slug: 'gh-awesome',
    name: 'awesome-devtools',
    type: 'github',
    website_url: 'https://github.com/example/awesome-devtools',
    submission_url: 'https://github.com/example/awesome-devtools',
    description: 'Curated developer tools list.',
    pricing: 'unknown',
    link_type: 'nofollow',
    domain_rating: null,
    categories: ['developer-tools'],
  },
  {
    slug: 'paid-only',
    name: 'Paid Directory',
    type: 'directory',
    website_url: 'https://paid.example.com/',
    submission_url: 'https://paid.example.com/submit',
    description: 'Paid listing only.',
    pricing: 'paid',
    link_type: 'dofollow',
    domain_rating: 75,
    categories: ['software'],
  },
];

test('normalizeUrl and normalizeDomain strip protocol, www, trailing slash', () => {
  assert.equal(normalizeUrl('https://www.SaaSHub.com/submit/'), 'saashub.com/submit');
  assert.equal(normalizeDomain('https://www.acmesaas.example.com/tools'), 'acmesaas.example.com');
});

test('inferDomainRating leaves unspecified platform metrics unknown', () => {
  assert.equal(inferDomainRating({ website_url: 'https://github.com/foo/bar', domain_rating: null }), null);
  assert.equal(inferDomainRating({ website_url: 'https://www.reddit.com/r/SideProject', domain_rating: null }), null);
});

test('isFreePricing rejects unknown terms even on large platforms', () => {
  assert.equal(isFreePricing({ pricing: 'free' }), true);
  assert.equal(isFreePricing({ pricing: 'freemium' }), true);
  assert.equal(isFreePricing({ type: 'github', pricing: 'unknown' }), false);
  assert.equal(isFreePricing({ type: 'directory', pricing: 'paid' }), false);
});

test('mergeDestinationPools respects usePublicPool=false for vertical B2B sites', () => {
  const onlyBrand = mergeDestinationPools(
    [{ slug: 'thomasnet', website_url: 'https://thomasnet.com', domain_rating: 82 }],
    SAMPLE_DESTINATIONS,
    false,
  );
  assert.equal(onlyBrand.length, 1);
  assert.equal(onlyBrand[0]._origin, 'brand');
});

test('filterDestinations excludes unknown DR and still deduplicates when using a declared score', () => {
  const res = filterDestinations(SAMPLE_DESTINATIONS, {
    brandProfile: brandsMap['acme-saas'],
    trackedRecords: [{ url: 'https://saashub.com/submit', status: 'submitted' }],
    minDr: 60,
    freeOnly: true,
    limit: 10,
  });
  assert.equal(res.length, 0);
  const measured=SAMPLE_DESTINATIONS.map(d=>d.slug==='gh-awesome'?{...d,domain_rating:67,pricing:'free'}:d);
  const visible=filterDestinations(measured,{minDr:60,freeOnly:true});
  assert.ok(visible.some(r=>r.slug==='gh-awesome'));


  const dedup = filterDestinations(measured, {
    brandProfile: brandsMap['acme-saas'],
    trackedRecords: [{ url: 'https://github.com/example/awesome-devtools/pull/12', status: 'submitted' }],
    minDr: 60,
    freeOnly: true,
    limit: 10,
  });
  assert.equal(dedup.some((r) => r.slug === 'gh-awesome'), false);
});

test('checkBrandIsolation blocks cross-brand leaks and forbidden copy terms', () => {
  assert.equal(checkBrandIsolation('Acme SaaS at acmesaas.example.com', 'acme-saas', brandsMap).ok, true);
  assert.equal(checkBrandIsolation('Check nordichardware.example.com', 'acme-saas', brandsMap).ok, false);
  assert.equal(checkBrandIsolation('Guaranteed #1 ranking fast', 'acme-saas', brandsMap).ok, false);
});

test('summarizeTracker counts unique referring domains toward 50-RD milestone', () => {
  let records = upsertTrackerRecord([], { url: 'https://dev.to/a/p1', status: 'published', domain_rating: 91 });
  records = upsertTrackerRecord(records, { url: 'https://dev.to/a/p2', status: 'published', domain_rating: 91 });
  records = upsertTrackerRecord(records, { url: 'https://github.com/foo/bar/pull/1', status: 'published', domain_rating: 96 });
  const s = summarizeTracker(records, 50);
  assert.equal(s.byStatus.published, 3);
  assert.equal(s.publishedReferringDomains, 2);
});

test('auditAnchorProfile flags same-anchor cannibalization and >40% exact-match anchor spikes', () => {
  const risky = [
    { status: 'published', anchor: 'workflow tool', target_url: 'https://acmesaas.example.com/a' },
    { status: 'published', anchor: 'workflow tool', target_url: 'https://acmesaas.example.com/b' },
    { status: 'published', anchor: 'best dev tool', target_url: 'https://acmesaas.example.com/c' },
    { status: 'published', anchor: 'free cli tool', target_url: 'https://acmesaas.example.com/d' },
    { status: 'published', anchor: 'Acme SaaS', target_url: 'https://acmesaas.example.com/' },
  ];
  const res = auditAnchorProfile(risky, 'Acme SaaS');
  assert.equal(res.ok, false);
  assert.equal(res.warnings.length, 2);
});

test('parseCompetitorCsv extracts unique referring domains from CSV exports', () => {
  const csv = `Source URL,Anchor,DR\nhttps://example.org/resources,tools,72\nhttps://www.example.org/blog,more,72\nhttps://industry.example.net/list,box,75\n`;
  const rows = parseCompetitorCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].domain, 'example.org');
  assert.equal(rows[1].domain_rating, 75);
});

test('formatTrackerMarkdown labels tracker claims separately and sorts published/pending by DR descending', () => {
  const records = [
    { url: 'https://dev.to/acme/post', name: 'DEV.to Guide', status: 'published', type: 'community', domain_rating: 91, target_url: 'https://acmesaas.example.com', anchor: 'Acme SaaS' },
    { url: 'https://github.com/org/awesome-dev/pull/10', name: 'awesome-dev#10', status: 'published', type: 'github', domain_rating: 96, target_url: 'https://acmesaas.example.com/tools', anchor: 'Acme SaaS Tools' },
    { url: 'https://www.saashub.com/services/submit', name: 'SaaSHub', status: 'submitted', type: 'directory', domain_rating: 81, target_url: 'https://acmesaas.example.com', anchor: 'Acme SaaS' },
    { url: 'https://github.com/org/awesome-cli/pull/5', name: 'awesome-cli#5', status: 'submitted', type: 'github', domain_rating: 96, target_url: 'https://acmesaas.example.com', anchor: 'Acme SaaS' },
  ];
  const md = formatTrackerMarkdown(records, brandsMap['acme-saas'], { brandSlug: 'acme-saas', generatedAt: '2026-12-07T00:00:00Z' });
  assert.match(md, /Publication claims\*\* 2 distinct hosts/);
  assert.match(md, /## Marked published, pending verification \(2\)/);
  assert.match(md, /## Pending \/ In-Review \(2\)/);
  assert.ok(md.indexOf('awesome-dev#10') < md.indexOf('DEV.to Guide'), 'published rows should be sorted by DR descending');
  assert.ok(md.indexOf('awesome-cli#5') < md.indexOf('SaaSHub'), 'pending rows should be sorted by DR descending');
});

test('CLI init creates brands.json from brands.example.json and never overwrites existing file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-init-test-'));
  try {
    const out1 = execFileSync(process.execPath, [CLI_PATH, 'init'], { cwd: tmpDir, encoding: 'utf8' });
    const target = path.join(tmpDir, 'brands.json');
    assert.match(out1, /\[OK\] Created/);
    assert.equal(fs.existsSync(target), true);
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    assert.ok(parsed.brands['acme-saas']);

    const sentinel = '{"brands":{"custom":{"name":"Custom","domain":"custom.example.com"}}}\n';
    fs.writeFileSync(target, sentinel, 'utf8');
    const out2 = execFileSync(process.execPath, [CLI_PATH, 'init'], { cwd: tmpDir, encoding: 'utf8' });
    assert.match(out2, /\[SKIP\] brands\.json already exists/);
    assert.equal(fs.readFileSync(target, 'utf8'), sentinel);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI export-md exports tracker JSON into Markdown progress table', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-export-test-'));
  try {
    const stateDir = path.join(tmpDir, 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(
      path.join(stateDir, 'tracker-acme-saas.json'),
      JSON.stringify({
        brand: 'acme-saas',
        records: [
          { url: 'https://dev.to/acme/a', name: 'DEV.to', status: 'published', type: 'community', domain_rating: 91, target_url: 'https://acmesaas.example.com', anchor: 'Acme SaaS' },
          { url: 'https://github.com/org/list/pull/1', name: 'org/list#1', status: 'submitted', type: 'github', domain_rating: 96, target_url: 'https://acmesaas.example.com/tools', anchor: 'Acme SaaS' },
        ],
      }),
      'utf8',
    );
    const md = execFileSync(process.execPath, [CLI_PATH, 'export-md', '--brand', 'acme-saas'], {
      cwd: tmpDir,
      env: { ...process.env, BACKLINKS_STATE_DIR: stateDir },
      encoding: 'utf8',
    });
    assert.match(md, /# Backlink Progress Report - Acme SaaS \(acmesaas\.example\.com\)/);
    assert.match(md, /Publication claims\*\* 1 distinct hosts/);
    assert.match(md, /\| 91 \| DEV\.to \|/);
    assert.match(md, /\| 96 \| org\/list#1 \|/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
