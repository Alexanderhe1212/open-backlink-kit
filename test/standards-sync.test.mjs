import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadCachedOfficialUpdates,
  parseOfficialFeedXml,
  syncOfficialStandards,
} from '../src/standards-sync.mjs';
import { buildAiGrowthPlanMarkdown, evaluateSeoGeoHtml } from '../src/seo-geo-audit.mjs';

test('parseOfficialFeedXml parses both Google Atom feeds and Bing RSS feeds cleanly', () => {
  const atomXml = `<?xml version="1.0" encoding="utf-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <entry>
      <title>Core Update Guidance</title>
      <link rel="alternate" href="https://developers.google.com/search/blog/2026/12/core-update" />
      <updated>2026-12-08T10:00:00Z</updated>
    </entry>
  </feed>`;
  const rssXml = `<?xml version="1.0" encoding="utf-8"?>
  <rss version="2.0"><channel>
    <item>
      <title><![CDATA[Bing Copilot Grounding Best Practices]]></title>
      <link>https://blogs.bing.com/webmaster/december-2026/copilot-grounding</link>
      <pubDate>Mon, 07 Dec 2026 09:00:00 GMT</pubDate>
    </item>
  </channel></rss>`;

  const googleItems = parseOfficialFeedXml(atomXml, { id: 'g', vendor: 'Google', name: 'Google Search Central' });
  assert.equal(googleItems.length, 1);
  assert.equal(googleItems[0].vendor, 'Google');
  assert.equal(googleItems[0].publishedAt, '2026-12-08');

  const bingItems = parseOfficialFeedXml(rssXml, { id: 'b', vendor: 'Microsoft Bing', name: 'Bing Webmaster' });
  assert.equal(bingItems.length, 1);
  assert.equal(bingItems[0].vendor, 'Microsoft Bing');
  assert.equal(bingItems[0].publishedAt, '2026-12-07');
});

test('syncOfficialStandards caches official updates and injects them into 30-Day AI Growth Plans', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-std-sync-'));
  try {
    const fakeFetch = async (url) => ({
      ok: true,
      status: 200,
      text: async () =>
        url.includes('bing')
          ? `<rss><channel><item><title>Bing IndexNow Update</title><link>https://blogs.bing.com/webmaster/indexnow</link><pubDate>Tue, 08 Dec 2026 00:00:00 GMT</pubDate></item></channel></rss>`
          : `<feed><entry><title>Google Search Essentials Update</title><link href="https://developers.google.com/search/blog/essentials"/><updated>2026-12-09T00:00:00Z</updated></entry></feed>`,
    });

    const synced = await syncOfficialStandards({ stateDir: tmpDir, fetchImpl: fakeFetch });
    assert.ok(synced.updates.length >= 2);

    const cached = loadCachedOfficialUpdates(tmpDir);
    assert.equal(cached.updates.length, synced.updates.length);

    const report = evaluateSeoGeoHtml({
      html: '<!doctype html><html><head><title>Short</title></head><body><p>Thin</p></body></html>',
      url: 'https://demo.example.com/',
      status: 200,
      reachable: true,
    });
    assert.ok(report.blockerFailedCount >= 1);

    const plan = buildAiGrowthPlanMarkdown(report, { officialUpdates: cached.updates });
    assert.match(plan, /Recently Synced Official Google & Microsoft Updates/);
    assert.match(plan, /Google Search Essentials Update/);
    assert.match(plan, /Bing IndexNow Update/);
    assert.match(plan, /Indexing Blocker\(s\) Detected/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
