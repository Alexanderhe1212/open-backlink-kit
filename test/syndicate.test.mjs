import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadBrandsMap,
  loadBrandTokens,
  parseFrontmatter,
  parseTags,
  runIsolationGuard,
} from '../bin/syndicate.mjs';

const brandsMap = loadBrandsMap();

test('parseFrontmatter extracts title, canonical_url, tags, and body', () => {
  const md = `---\ntitle: "Engineering Guide"\ndescription: "Short desc"\ntags: [seo, cli, devtools, oss, extra]\ncanonical_url: https://acmesaas.example.com/blog/guide\n---\n\nArticle body.`;
  const parsed = parseFrontmatter(md);
  assert.equal(parsed.meta.title, 'Engineering Guide');
  assert.equal(parsed.meta.canonical_url, 'https://acmesaas.example.com/blog/guide');
  assert.deepEqual(parseTags(parsed.meta.tags), ['seo', 'cli', 'devtools', 'oss']);
  assert.equal(parsed.body, 'Article body.');
});

test('runIsolationGuard blocks cross-brand canonical_url and term leaks', () => {
  const ok = runIsolationGuard(
    'acme-saas',
    { meta: { title: 'CLI Guide', canonical_url: 'https://acmesaas.example.com/docs' }, body: 'Local-first tool.' },
    brandsMap,
  );
  assert.equal(ok.ok, true);

  const wrongCanonical = runIsolationGuard(
    'nordic-hardware',
    { meta: { title: 'Enclosures', canonical_url: 'https://acmesaas.example.com/docs' }, body: 'Aluminum.' },
    brandsMap,
  );
  assert.equal(wrongCanonical.ok, false);
});

test('loadBrandTokens strictly isolates credentials per brand', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-test-'));
  const tokenFile = path.join(tmpDir, 'tokens.json');
  fs.writeFileSync(tokenFile, JSON.stringify({ brands: { 'acme-saas': { devto_api_key: 'demo-key' } } }));
  assert.equal(loadBrandTokens('acme-saas', tokenFile).devto_api_key, 'demo-key');
  assert.equal(loadBrandTokens('nordic-hardware', tokenFile).devto_api_key, undefined);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
