import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  auditFullSite,
  buildLlmsTxt,
  buildPlainLanguageSitePlan,
  formatSiteAuditText,
  renderSiteAuditHtmlReport,
  writeLlmsTxt,
  writeSiteAuditHtmlReport,
  writeSiteGrowthPlan,
} from '../src/site-audit.mjs';
import { classifyPageType, parseSitemapXml, selectBalancedUrls } from '../chrome-extension/site-audit-core.js';

test('parseSitemapXml, classifyPageType, and selectBalancedUrls sample across key page categories', () => {
  const xml = `<?xml version="1.0"?><urlset>
    <url><loc>https://acme.example.com/</loc></url>
    <url><loc>https://acme.example.com/products/widget-a</loc></url>
    <url><loc>https://acme.example.com/pricing</loc></url>
    <url><loc>https://acme.example.com/blog/guide-1</loc></url>
    <url><loc>https://other.example.org/ignored</loc></url>
  </urlset>`;
  const parsed = parseSitemapXml(xml, 'https://acme.example.com');
  assert.equal(parsed.isIndex, false);
  assert.equal(parsed.urls.length, 4);
  assert.equal(classifyPageType('https://acme.example.com/products/widget-a'), 'product');
  assert.equal(classifyPageType('https://acme.example.com/pricing'), 'conversion');
  assert.equal(classifyPageType('https://acme.example.com/blog/guide-1'), 'content');

  const picked = selectBalancedUrls(parsed.urls, 'https://acme.example.com', 4);
  assert.equal(picked.length, 4);
});

test('auditFullSite crawls mocked site concurrently, produces 5-dimension scores, HTML dashboard, and EN/ZH AI plans', async () => {
  const goodBody = 'word '.repeat(340);
  const pagesMap = {
    'https://demo.example.com/robots.txt': 'User-agent: *\nAllow: /\n',
    'https://demo.example.com/sitemap.xml': `<urlset>
      <url><loc>https://demo.example.com/</loc></url>
      <url><loc>https://demo.example.com/products/crm</loc></url>
      <url><loc>https://demo.example.com/pricing</loc></url>
      <url><loc>https://demo.example.com/blog/seo-guide</loc></url>
    </urlset>`,
    'https://demo.example.com/': `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acme Export Platform for B2B Teams | Acme</title><meta name="description" content="Acme helps B2B export teams manage buyer research, pricing workflows, and compliant email outreach locally."><link rel="canonical" href="https://demo.example.com/"></head><body><h1>Acme Local B2B Export Platform</h1><p>${'direct answer sentence '.repeat(12)}</p><p>${goodBody}</p><h2>Features</h2><ul><li>Local SQLite</li></ul><a href="/products/crm">Product</a><a href="https://developers.google.com/search/docs/essentials">Google</a></body></html>`,
    'https://demo.example.com/products/crm': `<!doctype html><html><head><title>Short</title></head><body><p>Thin product page</p></body></html>`,
    'https://demo.example.com/pricing': `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Transparent Annual Pricing Plans | Acme</title></head><body><h1>Pricing</h1><p>Plans start at $9.</p></body></html>`,
    'https://demo.example.com/blog/seo-guide': `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>B2B Export SEO & GEO Guide 2026 | Acme</title></head><body><h1>B2B Export SEO Guide</h1><p>${goodBody}</p></body></html>`,
  };

  const fakeFetch = async (url) => {
    const text = pagesMap[url] || '';
    const ok = Boolean(text);
    return {
      ok,
      status: ok ? 200 : 404,
      url,
      headers: { get: (h) => (h.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : '') },
      text: async () => text,
    };
  };

  const summary = await auditFullSite('https://demo.example.com', { maxPages: 10, fetchImpl: fakeFetch });
  assert.equal(summary.pagesCrawled, 4);
  assert.equal(summary.sitemapFound, true);
  assert.equal(summary.llmsTxtFound, false);
  assert.equal(summary.dimensions.length, 5);
  assert.ok(summary.overallScore >= 0 && summary.overallScore <= 100);
  assert.ok(summary.topIssues.length >= 1);

  const llms = buildLlmsTxt(summary, { businessGoal: 'B2B Export Platform' });
  assert.match(llms, /# demo\.example\.com/);
  assert.match(llms, /B2B Export Platform/);
  assert.match(llms, /https:\/\/demo\.example\.com\/products\/crm/);
  assert.match(llms, /sitemap\.xml/);

  const textSummary = formatSiteAuditText(summary, { lang: 'en' });
  assert.match(textSummary, /Whole-Site 5-Dimension SEO & GEO Audit/);

  const zhPlan = buildPlainLanguageSitePlan(summary, { lang: 'zh', businessGoal: '外贸定制工厂' });
  assert.match(zhPlan, /整站 SEO & GEO 多维体检与 30 天流量增长方案/);
  assert.match(zhPlan, /外贸定制工厂/);
  assert.doesNotMatch(zhPlan, /\u2014/);

  const html = renderSiteAuditHtmlReport(summary, { lang: 'en' });
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /demo\.example\.com/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-site-audit-'));
  try {
    const htmlPath = writeSiteAuditHtmlReport(summary, path.join(tmpDir, 'report.html'), { allowedRootDir: tmpDir });
    const planPath = writeSiteGrowthPlan(summary, path.join(tmpDir, 'plan.md'), { allowedRootDir: tmpDir, lang: 'zh' });
    const llmsPath = writeLlmsTxt(summary, path.join(tmpDir, 'llms.txt'), { allowedRootDir: tmpDir });
    assert.equal(fs.existsSync(htmlPath), true);
    assert.equal(fs.existsSync(planPath), true);
    assert.equal(fs.existsSync(llmsPath), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
