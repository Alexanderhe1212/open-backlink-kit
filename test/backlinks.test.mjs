import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditAnchorProfile,
  checkBrandIsolation,
  filterDestinations,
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
const brandsMap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'brands.example.json'), 'utf8')).brands;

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

test('inferDomainRating assigns platform defaults for GitHub and Reddit', () => {
  assert.equal(inferDomainRating({ website_url: 'https://github.com/foo/bar', domain_rating: null }), 96);
  assert.equal(inferDomainRating({ website_url: 'https://www.reddit.com/r/SideProject', domain_rating: null }), 91);
});

test('isFreePricing handles free, freemium, github/subreddit unknown, and paid', () => {
  assert.equal(isFreePricing({ pricing: 'free' }), true);
  assert.equal(isFreePricing({ pricing: 'freemium' }), true);
  assert.equal(isFreePricing({ type: 'github', pricing: 'unknown' }), true);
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

test('filterDestinations keeps GitHub repos via inferred DR and deduplicates tracked PR repos', () => {
  const res = filterDestinations(SAMPLE_DESTINATIONS, {
    brandProfile: brandsMap['acme-saas'],
    trackedRecords: [{ url: 'https://saashub.com/submit', status: 'submitted' }],
    minDr: 60,
    freeOnly: true,
    limit: 10,
  });
  assert.equal(res.length, 1);
  assert.equal(res[0].slug, 'gh-awesome');

  const dedup = filterDestinations(SAMPLE_DESTINATIONS, {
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
