import { collectInPageSnapshot, robotResponseStatus } from '../chrome-extension/public-capture.js';
/**
 * Open Backlink Kit v3.0 - Concurrent Whole-Site SEO & GEO Crawler
 * Pure Node.js 18+ built-ins only (zero external npm dependencies).
 * Discovers URLs via /sitemap.xml (including 1-level sitemap indexes) and homepage links,
 * crawls up to maxPages concurrently, evaluates all 13 official Google/Microsoft checks,
 * and produces a 5-dimension executive dashboard + 30-day AI growth plan.
 */
import fs from 'node:fs';
import path from 'node:path';
import { evaluateSeoGeoCore } from '../chrome-extension/seo-geo-core.js';
import { buildJobsFixPrompt } from '../chrome-extension/seo-geo-fixes.js';
import {
  coverageNote,
  aggregateSiteAudit,
  buildLlmsTxt,
  buildPlainLanguageSitePlan,
  extractSameOriginLinks,
  normalizeOrigin,
  parseSitemapXml,
  renderSiteAuditHtmlReport,
  selectBalancedUrls,
} from '../chrome-extension/site-audit-core.js';

export {
  aggregateSiteAudit,
  buildLlmsTxt,
  buildPlainLanguageSitePlan,
  renderSiteAuditHtmlReport,
};

function assertWithinWorkspaceIfRequired(resolvedPath, allowedRootDir, label) {
  if (!allowedRootDir) return;
  const realRoot = fs.realpathSync(path.resolve(allowedRootDir));
  const checkDir = fs.existsSync(resolvedPath)
    ? fs.realpathSync(resolvedPath)
    : fs.realpathSync(path.dirname(resolvedPath));
  const rel = path.relative(realRoot, checkDir);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`${label} must reside inside workspace directory (${realRoot})`);
  }
}

function fetchCapped(url, opts = {}) {
  return collectInPageSnapshot({mode:'resource',url,timeoutMs:opts.timeoutMs,maxBytes:opts.maxBytes,fetchImpl:opts.fetchImpl});
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function auditFullSite(targetUrl, opts = {}) {
  const origin = normalizeOrigin(targetUrl);
  const maxPages = Math.min(100, Math.max(1, Number(opts.maxPages) || 20));
  const concurrency = Math.min(8, Math.max(1, Number(opts.concurrency) || 5));
  const timeoutMs = Number(opts.timeoutMs) || 8000;
  const fetchImpl = opts.fetchImpl || globalThis.fetch;

  // 1. Fetch robots.txt, sitemap.xml, llms.txt, and homepage in parallel
  const [robotsRes, sitemapRes, llmsRes, homeRes] = await Promise.all([
    fetchCapped(`${origin}/robots.txt`, { timeoutMs: 4000, maxBytes: 512 * 1024, fetchImpl }),
    fetchCapped(`${origin}/sitemap.xml`, { timeoutMs: 5000, maxBytes: 2 * 1024 * 1024, fetchImpl }),
    fetchCapped(`${origin}/llms.txt`, { timeoutMs: 3500, maxBytes: 512 * 1024, fetchImpl }),
    fetchCapped(`${origin}/`, { timeoutMs, fetchImpl }),
  ]);
  const hasLlmsTxt = Boolean(llmsRes.ok && llmsRes.status >= 200 && llmsRes.status < 300 && llmsRes.text.trim().length > 20 && !/<html\b/i.test(llmsRes.text));

  const robotsTxt = robotsRes.ok && robotsRes.status >= 200 && robotsRes.status < 300 ? robotsRes.text : '';
  const robotsTxtStatus = robotResponseStatus(robotsRes);

  // 2. Discover URLs from sitemap.xml (supporting 1-level sitemap index) + homepage links
  let discoveredUrls = [];
  let hasSitemap = false;
  if (sitemapRes.ok && sitemapRes.status >= 200 && sitemapRes.status < 300 && /<(urlset|sitemapindex)\b/i.test(sitemapRes.text)) {
    hasSitemap = true;
    const parsed = parseSitemapXml(sitemapRes.text, origin);
    if (parsed.isIndex && parsed.urls.length > 0) {
      const childSitemaps = parsed.urls.slice(0, 3);
      const childResults = await Promise.all(
        childSitemaps.map((sm) => fetchCapped(sm, { timeoutMs: 4000, maxBytes: 2 * 1024 * 1024, fetchImpl })),
      );
      for (const cr of childResults) {
        if (cr.ok && cr.status >= 200 && cr.status < 300) {
          discoveredUrls.push(...parseSitemapXml(cr.text, origin).urls);
        }
      }
    } else {
      discoveredUrls.push(...parsed.urls);
    }
  }
  const sitemapUrlCount = discoveredUrls.length;

  if (homeRes.ok && homeRes.text) {
    discoveredUrls.push(...extractSameOriginLinks(homeRes.text, origin));
  }

  const targetUrls = selectBalancedUrls(discoveredUrls, origin, maxPages);

  // 3. Crawl selected pages concurrently (reuse already fetched homepage)
  const homeNorm = `${origin}/`;
  const pageReports = await runPool(targetUrls, concurrency, async (pageUrl) => {
    const isHome = pageUrl.replace(/\/+$/, '') === origin.replace(/\/+$/, '') || pageUrl === homeNorm;
    const res = isHome ? homeRes : await fetchCapped(pageUrl, { timeoutMs, fetchImpl });
    return evaluateSeoGeoCore({
      html: res.text,
      url: res.finalUrl || pageUrl,
      status: res.status,
      reachable: res.ok,
      captureReason: res.captureReason,
      truncated: res.truncated,
      isLocalFile: false,
      contentType: res.contentType,
      robotsTxt,
      robotsTxtStatus,
      xRobotsTag: res.xRobotsTag,
      ttfbMs: res.ttfbMs,
    });
  });

  return aggregateSiteAudit(origin, pageReports, {
    hasSitemap,
    sitemapUrlCount,
    hasLlmsTxt,
  });
}

export function formatSiteAuditText(summary, { lang = 'en' } = {}) {
  const isZh = lang === 'zh';
  if (summary.scoreStatus && summary.scoreStatus!=='measured') return buildPlainLanguageSitePlan(summary,{lang});
  const lines = [
    coverageNote(summary,lang),
    `=== ${isZh ? '整站 SEO & GEO 五维体检报告' : 'Whole-Site 5-Dimension SEO & GEO Audit'}: ${summary.host} ===`,
    `${isZh ? '综合得分' : 'Overall Score'}: ${summary.overallScore}/100 (Grade ${summary.grade}) | ${isZh ? '扫描页数' : 'Pages Crawled'}: ${summary.pagesCrawled} | ${isZh ? '收录红线失败' : 'Indexing Blockers'}: ${summary.totalBlockersFailed} | Standards: ${summary.standardsVersion}`,
    '',
    isZh ? '5 大维度得分：' : '5-Dimension Executive Scoreboard:',
  ];
  for (const d of summary.dimensions) {
    const label = isZh ? d.labelZh : d.labelEn;
    const plain = isZh ? d.plainZh : d.plainEn;
    lines.push(`- ${label.padEnd(42)} | ${String(d.score).padStart(3)}/100 | ${plain}`);
  }
  if (summary.topIssues.length) {
    lines.push('', isZh ? 'Top 3 优先整改项：' : 'Top 3 Priority Fixes:');
    summary.topIssues.slice(0, 3).forEach((iss, i) => {
      lines.push(`${i + 1}. [${iss.tier === 'blocker' ? 'BLOCKER' : 'GEO'}] ${iss.label} (${iss.affectedCount}/${summary.pagesMeasured} pages) -> ${iss.fix}`);
    });
  }
  return lines.join('\n');
}

export function writeSiteAuditHtmlReport(summary, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!/\.html?$/i.test(resolved)) {
    throw new Error('Site audit HTML report path must end with .html');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Site audit HTML report');
  }
  const html = renderSiteAuditHtmlReport(summary, opts);
  fs.writeFileSync(resolved, html, 'utf8');
  return resolved;
}

export function writeSiteGrowthPlan(summary, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.md')) {
    throw new Error('Site growth plan output path must end with .md');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Site growth plan Markdown');
  }
  const md = buildPlainLanguageSitePlan(summary, opts);
  fs.writeFileSync(resolved, md, 'utf8');
  return resolved;
}

export function writeLlmsTxt(summary, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.txt')) {
    throw new Error('llms.txt output path must end with .txt');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'llms.txt output');
  }
  const txt = buildLlmsTxt(summary, opts);
  fs.writeFileSync(resolved, txt, 'utf8');
  return resolved;
}

export function writeSiteFixPromptTxt(summary, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.txt')) {
    throw new Error('Fix prompt output path must end with .txt');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Site fix prompt output');
  }
  const txt = buildJobsFixPrompt(summary, {
    lang: opts.lang,
    businessGoal: opts.businessGoal,
  });
  fs.writeFileSync(resolved, txt, 'utf8');
  return resolved;
}
