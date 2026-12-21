/**
 * Open Backlink Kit v3.0 - Shared Whole-Site 5-Dimension Aggregator,
 * Plain-Language Boss Diagnosis, 30-Day Multi-Dimension AI Growth Plan,
 * and Self-Contained Executive HTML Report Renderer.
 * Zero external dependencies; runs identically in Chrome Extension MV3 and Node.js.
 */
import {
  OFFICIAL_STANDARDS_VERIFIED_DATE,
  OFFICIAL_STANDARDS_VERSION,
} from './official-standards.js';

export function normalizeOrigin(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const u = new URL(withProto);
  return u.origin;
}

// Skip action links and parameterized resources. Never strip a token and grade a different page.
function sampleUrl(value, origin) {
  try {
    const u = new URL(value,origin || undefined);
    if (!/^https?:$/.test(u.protocol) || u.search || u.hash || u.username || u.password) return null;
    if (origin && u.origin!==origin) return null;
    if (/(^|\/)(logout|log-out|sign-out|signout|unsubscribe|remove|delete|revoke|reset-password|magic-link|confirm-email|oauth|callback)(\/|$)|@|%40/i.test(decodeURIComponent(u.pathname))) return null;
    return u.href;
  } catch {return null;}
}

export function parseSitemapXml(xmlText = '', origin = '') {
  const xml = String(xmlText || '');
  const isIndex = /<sitemapindex\b/i.test(xml);
  const locs = [];
  const re = /<loc\b[^>]*>([\s\S]*?)<\/loc>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const raw = m[1]
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .trim();
    if (!/^https?:\/\//i.test(raw)) continue;
    if (origin) {
      try {
        const u = new URL(raw);
        if (u.origin.toLowerCase() !== origin.toLowerCase()) continue;
      } catch {
        continue;
      }
    }
    const safe=sampleUrl(raw,origin);
    if (safe) locs.push(safe);
  }
  return {
    isIndex,
    urls: [...new Set(locs)],
  };
}

export function extractSameOriginLinks(html = '', origin = '') {
  if (!origin) return [];
  const out = [];
  const re = /<a\b[^>]*href=["']([^"'#]+)["']/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const href = m[1].trim();
    if (!href || /^(mailto:|tel:|javascript:)/i.test(href)) continue;
    try {
      const u = new URL(href, origin);
      if (u.origin.toLowerCase() !== origin.toLowerCase()) continue;
      if (/\.(pdf|png|jpe?g|webp|gif|svg|ico|css|js|xml|zip|dmg|exe|mp4|mp3)$/i.test(u.pathname)) continue;
      const safe=sampleUrl(u.href,origin);
      if (safe) out.push(safe);
    } catch {
      // ignore malformed href
    }
  }
  return [...new Set(out)];
}

export function classifyPageType(rawUrl = '') {
  let pathname = '/';
  try {
    pathname = new URL(rawUrl).pathname.toLowerCase();
  } catch {
    pathname = String(rawUrl || '/').toLowerCase();
  }
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/zh' || clean === '/en') return 'home';
  if (/\/(pricing|quote|request-a-quote|contact|activate|demo|trial|buy|checkout)\b/.test(clean)) return 'conversion';
  if (/\/(product|products|solutions|services|features|catalog|category|categories|shop)\b/.test(clean)) return 'product';
  if (/\/(blog|insights|docs|guide|guides|articles|news|resources|tools|calculators|case-studies)\b/.test(clean)) return 'content';
  return 'other';
}

/**
 * Selects a balanced sample of URLs across home, conversion, product, content, and other pages.
 */
export function selectBalancedUrls(urls = [], origin = '', maxPages = 20) {
  const unique = [...new Set(urls.map(u=>sampleUrl(u,origin)).filter(Boolean))];
  const homeUrl = `${origin}/`;
  if (!unique.some((u) => u.replace(/\/+$/, '') === origin.replace(/\/+$/, ''))) {
    unique.unshift(homeUrl);
  }

  const buckets = { home: [], conversion: [], product: [], content: [], other: [] };
  for (const u of unique) {
    buckets[classifyPageType(u)].push(u);
  }

  const picked = [];
  const take = (arr, limit) => {
    while (arr.length > 0 && picked.length < maxPages && limit > 0) {
      picked.push(arr.shift());
      limit--;
    }
  };

  // Prioritize representative spread so bosses get an accurate multi-dimension diagnosis
  take(buckets.home, 2);
  take(buckets.conversion, Math.max(2, Math.floor(maxPages * 0.2)));
  take(buckets.product, Math.max(3, Math.floor(maxPages * 0.3)));
  take(buckets.content, Math.max(3, Math.floor(maxPages * 0.35)));
  take(buckets.other, maxPages);

  // Fill any remaining slots round-robin
  const leftovers = [...buckets.product, ...buckets.content, ...buckets.conversion, ...buckets.other, ...buckets.home];
  for (const u of leftovers) {
    if (picked.length >= maxPages) break;
    if (!picked.includes(u)) picked.push(u);
  }
  return picked.slice(0, maxPages);
}

function avg(nums) {
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function checkRate(pages, checkId) {
  if (!pages.length) return 0;
  const passed = pages.filter((p) => p.checks?.some((c) => c.id === checkId && c.passed)).length;
  return Math.round((passed / pages.length) * 100);
}

export function aggregateSiteAudit(origin, pageReports = [], meta = {}) {
  const host = String(origin || '').replace(/^https?:\/\//i, '');
  const unverifiedPages = pageReports.filter(r=>r.capture?.reason || r.rawFetchFailed || r.scoreStatus==='unknown')
    .map(r=>({url:r.displayTarget||r.target,reason:r.capture?.reason||'fetch_failed'}));
  const pages = pageReports.filter(r=>!r.capture?.reason && !r.rawFetchFailed && r.scoreStatus!=='unknown').map((r) => ({
    ...r,
    pageType: classifyPageType(r.target || r.displayTarget),
  }));

  const partialPages = pages.filter(r=>r.scoreStatus==='partial').length;
  const reviewPages = pages.filter(r=>r.reviewGate?.holds?.length)
    .map(r=>({url:r.displayTarget||r.target,holds:r.reviewGate.holds}));
  const scoreStatus = !pages.length?'unknown':(unverifiedPages.length||partialPages)?'partial':'measured';
  const count = pages.length || 1;
  const hasSitemap = Boolean(meta.hasSitemap);
  const hasLlmsTxt = Boolean(meta.hasLlmsTxt);

  // 1. Indexing Health (Google & Bing Hard Blockers + Sitemap)
  const blockerIds = ['http_status', 'ai_crawler_robots', 'static_word_count', 'canonical_tag', 'mobile_viewport', 'schema_json_ld'];
  const blockerRates = blockerIds.map((id) => checkRate(pages, id));
  const indexingScore = Math.min(100, Math.round(avg(blockerRates) * 0.9 + (hasSitemap ? 10 : 0)));

  // 2. Product & Conversion Pages
  const commercialPages = pages.filter((p) => ['home', 'product', 'conversion'].includes(p.pageType));
  const hasConversionPage = pages.some((p) => p.pageType === 'conversion');
  const hasProductPage = pages.some((p) => p.pageType === 'product');
  const commercialBase = commercialPages.length ? avg(commercialPages.map((p) => p.score)) : avg(pages.map((p) => p.score));
  const productScore = Math.min(
    100,
    Math.round(commercialBase * 0.8 + (hasProductPage ? 10 : 0) + (hasConversionPage ? 10 : 0)),
  );

  // 3. Content & GEO AI Citations
  const contentPages = pages.filter((p) => p.pageType === 'content');
  const geoRates = [
    checkRate(pages, 'answer_first_intro'),
    checkRate(pages, 'semantic_table'),
    checkRate(pages, 'schema_json_ld'),
    checkRate(pages, 'static_word_count'),
  ];
  const contentScore = Math.min(100, Math.round(avg(geoRates) * 0.85 + (contentPages.length >= 2 ? 15 : contentPages.length * 7)));

  // 4. Site Architecture & Internal Links
  const archRates = [
    checkRate(pages, 'citations_links'),
    checkRate(pages, 'image_alt_coverage'),
    checkRate(pages, 'single_h1'),
    checkRate(pages, 'title_length'),
  ];
  const architectureScore = avg(archRates);

  // 5. On-page reference signals
  const authoritySignals = [
    checkRate(pages, 'canonical_tag'),
    checkRate(pages, 'citations_links'),
    hasSitemap ? 100 : 0,
    contentPages.length >= 1 ? 100 : 40,
  ];
  const authorityScore = Math.round(avg(authoritySignals) * 0.85);

  const overallScore = Math.round(
    indexingScore * 0.3 +
      productScore * 0.25 +
      contentScore * 0.2 +
      architectureScore * 0.15 +
      authorityScore * 0.1,
  );
  const grade = overallScore >= 90 ? 'A+' : (overallScore >= 80 ? 'A' : (overallScore >= 68 ? 'B' : (overallScore >= 50 ? 'C' : 'D')));

  // Count most frequent failing checks across the whole site
  const failMap = new Map();
  for (const p of pages) {
    for (const c of p.checks || []) {
      if (c.passed || c.state==='unknown') continue;
      const cur = failMap.get(c.id) || {
        id: c.id,
        label: c.label,
        tier: c.tier || 'geo',
        standard: c.standard || 'Google & Bing Official',
        standardUrl: c.standardUrl || 'https://developers.google.com/search/docs/essentials',
        fix: c.fix,
        affectedCount: 0,
        sampleUrls: [],
      };
      cur.affectedCount += 1;
      if (cur.sampleUrls.length < 3) cur.sampleUrls.push(p.displayTarget || p.target);
      failMap.set(c.id, cur);
    }
  }

  // Sort: indexing blockers first, then highest affectedCount
  const topIssues = [...failMap.values()].sort((a, b) => {
    if (a.tier !== b.tier) return a.tier === 'blocker' ? -1 : 1;
    return b.affectedCount - a.affectedCount;
  });

  const totalBlockersFailed = pages.reduce((sum, p) => sum + (p.blockerFailedCount || 0), 0);

  // v3.3.0 Dual Independent Site-Wide Scores & Aggregated Prioritized Jobs (J01..Jn)
  const avgSeoHealthScore = avg(pages.map((p) => (Number.isFinite(p.seoHealthScore) ? p.seoHealthScore : p.score)));
  const avgAiVisibilityScore = avg(pages.map((p) => (Number.isFinite(p.aiVisibilityScore) ? p.aiVisibilityScore : p.score)));

  const jobMap = new Map();
  for (const p of pages) {
    const pageUrl = p.displayTarget || p.target;
    for (const j of p.jobs || []) {
      const existing = jobMap.get(j.key);
      if (!existing) {
        jobMap.set(j.key, {
          key: j.key,
          title: j.title,
          severity: j.severity,
          owner: j.owner,
          impact: j.impact,
          effort: j.effort,
          evidence: j.evidence,
          affectedUrls: [pageUrl],
          steps: [...(j.steps || [])],
          doneWhen: j.doneWhen,
        });
      } else {
        if (!existing.affectedUrls.includes(pageUrl)) {
          existing.affectedUrls.push(pageUrl);
        }
        if ((j.impact || 0) > existing.impact) existing.impact = j.impact;
      }
    }
  }
  const siteJobs = [...jobMap.values()]
    .map((j) => {
      const reach = Math.max(1, Math.min(10, Math.round((j.affectedUrls.length / count) * 10) || 1));
      const priorityScore = Math.round(((j.impact * reach) / Math.max(1, j.effort)) * 10) / 10;
      const evSuffix = j.affectedUrls.length > 1 ? ` (observed across ${j.affectedUrls.length}/${pages.length} crawled pages)` : '';
      return {
        ...j,
        reach,
        priorityScore,
        evidence: `${j.evidence}${evSuffix}`,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore || b.impact - a.impact)
    .map((j, idx) => ({
      id: `J${String(idx + 1).padStart(2, '0')}`,
      ...j,
    }));

  const dimensions = [
    {
      id: 'indexing',
      score: indexingScore,
      labelEn: 'Google & Bing Indexing Health',
      labelZh: '1. 技术收录底座 (Google/Bing 红线)',
      plainEn: indexingScore >= 85
        ? 'Inspect the sampled response and verify indexing separately.'
        : 'Indexing blockers found: fix mobile viewport, static HTML, robots, or canonicals first.',
      plainZh: indexingScore >= 85
        ? '当前样本技术信号较完整。分别核验抓取和收录。'
        : '存在收录红线阻塞：必须先修手机适配、静态 HTML、爬虫放行或 Canonical。',
    },
    {
      id: 'product',
      score: productScore,
      labelEn: 'Product & Conversion Pages',
      labelZh: '2. 产品与询盘转化页',
      plainEn: hasProductPage && hasConversionPage
        ? 'Core product and quote/contact pages are detected and structured.'
        : 'Missing clear product or quote/contact pages for high-intent buyers.',
      plainZh: hasProductPage && hasConversionPage
        ? '核心产品页与报价/联系转化入口已覆盖。'
        : '缺少清晰的产品页或报价/联系转化页，访客来了难留资。',
    },
    {
      id: 'content',
      score: contentScore,
      labelEn: 'Content & AI Search (GEO) Citations',
      labelZh: '3. 内容与 AI 搜索引用 (GEO)',
      plainEn: contentScore >= 80
        ? 'Strong structured answers, tables/headings, and Schema.org signals for AI Overviews.'
        : 'Add 25-120w Answer-First intros, semantic comparison tables, and JSON-LD so AI cites you.',
      plainZh: contentScore >= 80
        ? '具备直答首段、语义结构和 Schema，利于 AI 搜索引用。'
        : '缺少直答首段、对比表格或 Schema，AI 搜行业问题时很难推荐你。',
    },
    {
      id: 'architecture',
      score: architectureScore,
      labelEn: 'Site Links & On-Page Clarity',
      labelZh: '4. 站内链接与页面清晰度',
      plainEn: architectureScore >= 85
        ? 'Clean titles, H1 hierarchy, image alt text, and internal/external links.'
        : 'Tighten page titles, image alt tags, and cross-link pages so zero orphan pages exist.',
      plainZh: architectureScore >= 85
        ? '标题、H1 层级、图片描述与内外链结构清晰。'
        : '部分页面标题过长、图片缺 alt 或缺少站内互链，容易形成孤岛页。',
    },
    {
      id: 'authority',
      score: authorityScore,
      labelEn: 'On-page reference signals',
      labelZh: '5. 页内来源线索',
      plainEn: 'Inspect original sources and verify external links directly. Domain authority was not measured.',
      plainZh: '核查原始证据和站外实际直链。此处没有测量域名权重。',
    },
  ];

  return {
    origin,
    host,
    auditedAt: new Date().toISOString(),
    standardsVersion: OFFICIAL_STANDARDS_VERSION,
    standardsVerifiedDate: OFFICIAL_STANDARDS_VERIFIED_DATE,
    pagesCrawled: pageReports.length,
    pagesMeasured: pages.length,
    partialPages, unverifiedPages, reviewPages, scoreStatus,
    verifiedScore: scoreStatus==='measured'?overallScore:null,
    sitemapFound: hasSitemap,
    sitemapUrlCount: Number(meta.sitemapUrlCount || 0),
    llmsTxtFound: hasLlmsTxt,
    overallScore: pages.length?overallScore:null,
    grade:pages.length?grade:'?',
    avgSeoHealthScore,
    avgAiVisibilityScore,
    totalBlockersFailed,
    jobs: siteJobs,
    pageBreakdown: {
      home: pages.filter((p) => p.pageType === 'home').length,
      product: pages.filter((p) => p.pageType === 'product').length,
      conversion: pages.filter((p) => p.pageType === 'conversion').length,
      content: pages.filter((p) => p.pageType === 'content').length,
      other: pages.filter((p) => p.pageType === 'other').length,
    },
    dimensions,
    topIssues: topIssues.slice(0, 8),
    pages: pages.map((p) => ({
      url: p.displayTarget || p.target,
      pageType: p.pageType,
      score: p.score,
      grade: p.grade,
      passedCount: p.passedCount,
      totalChecks: p.totalChecks,
      blockerFailedCount: p.blockerFailedCount || 0,
      scoreStatus:p.scoreStatus || 'measured',
      reviewHolds:p.reviewGate?.holds||[],
      failedLabels: (p.checks || []).filter((c) => !c.passed && c.state!=='unknown').map((c) => c.label),
    })),
  };
}

export function buildLlmsTxt(summary, opts = {}) {
  const host = summary.host || 'example.com';
  const origin = summary.origin || `https://${host}`;
  const goal = (opts.businessGoal || '').trim() || `Official website and resources for ${host}.`;
  if (summary.scoreStatus==='unknown') return '# '+host+'\n\n> Unknown. Verify public pages before preparing a reading list.\n';
  const byType = (t) => (summary.pages || []).filter((p) => p.pageType === t && p.scoreStatus!=='partial' && !p.reviewHolds?.length).slice(0, 8);
  const home = byType('home');
  const products = byType('product');
  const conversion = byType('conversion');
  const content = byType('content');
  const other = byType('other').slice(0, 5);

  const lines = [
    `# ${host}`,
    ``,
    `> ${goal}`,
    ``,
    `## Key Pages`,
    ...home.map((p) => `- [Homepage](${p.url})`),
    ...conversion.map((p) => `- [${p.url.replace(origin, '') || '/contact'}](${p.url})`),
  ];
  if (products.length) {
    lines.push('', '## Products & Solutions');
    for (const p of products) lines.push(`- [${p.url.replace(origin, '')}](${p.url})`);
  }
  if (content.length) {
    lines.push('', '## Guides, Documentation & Tools');
    for (const p of content) lines.push(`- [${p.url.replace(origin, '')}](${p.url})`);
  }
  if (other.length) {
    lines.push('', '## Additional Resources');
    for (const p of other) lines.push(`- [${p.url.replace(origin, '')}](${p.url})`);
  }
  lines.push(
    '',
    '## Discovery',
    `- [XML Sitemap](${origin}/sitemap.xml)`,
    `- [Robots Policy](${origin}/robots.txt)`,
    '',
  );
  return lines.join('\n');
}

export function coverageNote(summary,lang='en') {
  const zh=lang==='zh';
  const a=summary.pagesMeasured||0,b=summary.pagesCrawled||0;
  const counts=zh?('完整页面响应 '+a+'/'+b+'，爬虫策略待核 '+summary.partialPages+'。'):('Complete public pages '+a+'/'+b+'. Robots still unverified on '+summary.partialPages+'.');
  return [counts,...(summary.unverifiedPages||[]).map(p=>'- '+p.url+' ('+p.reason+')'),
    ...(summary.reviewPages||[]).map(p=>'- '+p.url+' ('+p.holds.join(', ')+')')].join('\n');
}

export function buildPlainLanguageSitePlan(summary, opts = {}) {
  const zh=opts.lang==='zh';
  const lines=[zh?'# 整站 SEO & GEO 多维体检与 30 天流量增长方案':'# 30-Day Whole-Site SEO & GEO Traffic Growth Plan',
    '',summary.origin,'',coverageNote(summary,opts.lang),''];
  if (summary.scoreStatus==='unknown') return [...lines, zh?'证据不足。核对访问范围后重新采样。':'Unknown. Verify intended access and repeat sampling.'].join('\n');
  const task=String(opts.businessGoal||'').trim();
  if (task) lines.push(task,'');
  lines.push(summary.scoreStatus==='partial'?(zh?'样本不完整，先核对覆盖范围。':'Incomplete sample. Check coverage before scoring.'):(zh?'样本技术分 ':'Sample score ')+summary.overallScore+'/100 · '+summary.scoreStatus,
    zh?'分数只来自可读取的页面。权重、真实收录、AI 引用和转化需要单独的证据。':
      'The score covers readable samples only. Confirm authority, indexing, AI citations and conversions independently.','',
    zh?'## 先复核影响较多页面的问题':'## Review recurring issues first');
  for(const row of summary.topIssues.slice(0,5)) {
    lines.push('- '+row.label+' · '+row.affectedCount+'/'+summary.pagesMeasured+' · '+row.sampleUrls.slice(0,2).join(', '),
      '  '+row.fix);
  }
  lines.push('',...(zh?[
    '## 复测顺序',
    '1. 第 1 至 3 天保留当前版本。核对品牌、页面职责、事实来源和保护期，排除未授权的修改。',
    '2. 第 4 至 7 天选择一个获准修改的页面和可比对照页。复查答案、条件、原始证据与下一步。',
    '3. 第 8 至 14 天核对抓取、实际收录和同一组问题的引用。保留无响应和未知项。',
    '4. 第 15 至 30 天复核同一批页面的有效行为。外链按来源、目标和留存核验。若有回归，只恢复受影响的改动。',
  ]:[
    '## Retest sequence',
    '1. Days 1-3. Save the version. Verify brand, page purpose, factual support and change permissions.',
    '2. Days 4-7. Choose one authorized page and one comparable control. Review the answer, limits, source and next step.',
    '3. Days 8-14. Verify crawl, URL indexing and citations for the same questions. Preserve missing data.',
    '4. Days 15-30. Compare qualified outcomes for this cohort. Check backlink source, target and retention. Revert only the affected change if needed.',
  ]));
  return lines.join('\n');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSiteAuditHtmlReport(summary, opts = {}) {
  const lang = opts.lang === 'zh' ? 'zh' : 'en';
  const planMd = buildPlainLanguageSitePlan(summary, opts);
  if (summary.scoreStatus==='unknown') {
    return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><title>Unverified sample</title><body><main><h1>'+
      escapeHtml(summary.host)+'</h1><pre style="white-space:pre-wrap">'+escapeHtml(planMd)+'</pre></main></body></html>';
  }
  const accent = summary.overallScore >= 80 ? '#10b981' : (summary.overallScore >= 60 ? '#f59e0b' : '#ef4444');

  const dimCards = (summary.scoreStatus==='partial'?[]:summary.dimensions)
    .map((d) => {
      const col = d.score >= 85 ? '#10b981' : (d.score >= 65 ? '#f59e0b' : '#ef4444');
      return `<div class="dim-card">
        <div class="dim-top"><span>${escapeHtml(lang === 'zh' ? d.labelZh : d.labelEn)}</span><strong style="color:${col}">${d.score}/100</strong></div>
        <div class="bar-bg"><div class="bar-fill" style="width:${d.score}%;background:${col}"></div></div>
        <p class="dim-note">${escapeHtml(lang === 'zh' ? d.plainZh : d.plainEn)}</p>
      </div>`;
    })
    .join('\n');

  const pageRows = summary.pages
    .map((p) => {
      const badgeCls = p.score >= 85 ? 'b-pass' : (p.score >= 60 ? 'b-warn' : 'b-fail');
      return `<tr>
        <td><span class="badge ${badgeCls}">${p.scoreStatus==='partial'?'?':p.score}</span></td>
        <td><code>${escapeHtml(p.pageType)}</code></td>
        <td class="url-cell">${escapeHtml(p.url)}</td>
        <td>${p.blockerFailedCount > 0 ? `<span class="b-fail-txt">${p.blockerFailedCount}</span>` : '<span class="b-pass-txt">0</span>'}</td>
        <td>${escapeHtml(p.failedLabels.slice(0, 3).join(', ') || (p.scoreStatus==='partial'?'Incomplete':p.reviewHolds?.length?'Review pending':'13 checks passed'))}</td>
      </tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SEO &amp; GEO Whole-Site Report: ${escapeHtml(summary.host)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#090f1d;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.5;padding:28px 20px}
  .wrap{max-width:1080px;margin:0 auto;display:flex;flex-direction:column;gap:22px}
  .hero{background:#0f172a;border:1.5px solid #1e293b;border-radius:18px;padding:24px 28px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap}
  .eyebrow{font-size:12px;font-weight:800;letter-spacing:.08em;color:#38bdf8;text-transform:uppercase}
  h1{margin:6px 0 6px;font-size:28px;font-weight:900}
  .sub{color:#94a3b8;font-size:14px;margin:0}
  .score-box{background:#1e293b;border:2.5px solid ${accent};border-radius:16px;padding:14px 26px;text-align:center;min-width:140px}
  .score-box b{font-size:44px;display:block;line-height:1;color:#fff}
  .score-box span{font-size:13px;font-weight:800;color:${accent}}
  .dims{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px}
  .dim-card{background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:16px}
  .dim-top{display:flex;justify-content:space-between;font-size:14px;font-weight:700;margin-bottom:8px}
  .bar-bg{height:8px;background:#1e293b;border-radius:999px;overflow:hidden;margin-bottom:8px}
  .bar-fill{height:100%;border-radius:999px}
  .dim-note{margin:0;font-size:12.5px;color:#cbd5e1}
  .panel{background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:20px}
  .panel h2{margin:0 0 12px;font-size:18px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #1e293b}
  th{color:#94a3b8;font-size:12px;text-transform:uppercase}
  .url-cell{word-break:break-all;max-width:340px}
  .badge{display:inline-block;padding:3px 9px;border-radius:6px;font-weight:800;font-size:12px}
  .b-pass{background:#064e3b;color:#86efac}.b-warn{background:#78350f;color:#fde68a}.b-fail{background:#7f1d1d;color:#fca5a5}
  .b-pass-txt{color:#86efac;font-weight:700}.b-fail-txt{color:#fca5a5;font-weight:800}
  pre{background:#020617;border:1px solid #1e293b;border-radius:12px;padding:14px;overflow:auto;font-size:12px;color:#cbd5e1;white-space:pre-wrap;max-height:420px}
  .copy-btn{background:#10b981;color:#052e16;border:none;border-radius:8px;padding:8px 14px;font-weight:800;font-size:13px;cursor:pointer;margin-bottom:10px}
  .foot{text-align:center;font-size:13px;color:#64748b}
  .foot a{color:#38bdf8;text-decoration:none}
</style>
</head>
<body>
<div class="wrap">
  <section class="hero">
    <div>
      <div class="eyebrow">OPEN BACKLINK KIT v3.4 · SAMPLED SIGNALS (${escapeHtml(summary.standardsVersion)})</div>
      <h1>${escapeHtml(summary.host)}</h1>
      <p class="sub">${lang === 'zh' ? `并发扫描 ${summary.pagesCrawled} 个核心页面 · 技术问题待核 ${summary.totalBlockersFailed} 处 · 体检时间 ${summary.auditedAt.slice(0, 10)}` : `Crawled ${summary.pagesCrawled} key pages · ${summary.totalBlockersFailed} indexing blockers · Audited ${summary.auditedAt.slice(0, 10)}`}</p>
    </div>
    <div class="score-box"><b>${summary.scoreStatus==='partial'?'?':summary.overallScore}</b><span>${summary.scoreStatus==='partial'?(lang==='zh'?'样本不完整':'PARTIAL'):'GRADE '+escapeHtml(summary.grade)}</span></div>
  </section>

  <pre style="white-space:pre-wrap">${escapeHtml(coverageNote(summary,lang))}</pre>\n  <section class="dims">${dimCards}</section>

  <section class="panel">
    <h2>${lang === 'zh' ? '全站页面红绿体检明细' : 'Crawled Pages Breakdown'}</h2>
    <table>
      <thead><tr><th>Score</th><th>Type</th><th>URL</th><th>Blockers</th><th>Top Missing Signals</th></tr></thead>
      <tbody>${pageRows}</tbody>
    </table>
  </section>

  <section class="panel">
    <h2>${lang === 'zh' ? '30 天整站 AI 自动执行增长方案（一键复制交给 AI）' : '30-Day Whole-Site AI Execution Plan (Copy & Hand to Your AI)'}</h2>
    <button type="button" class="copy-btn" onclick="navigator.clipboard.writeText(document.getElementById('planText').textContent).then(()=>{this.textContent='Copied!'})">${lang === 'zh' ? '✨ 一键复制整站 AI 增长方案' : '✨ Copy Whole-Site AI Growth Plan'}</button>
    <pre id="planText">${escapeHtml(planMd)}</pre>
  </section>

  <footer class="foot">
    Generated locally by <a href="https://github.com/Alexanderhe1212/open-backlink-kit" target="_blank" rel="noopener">open-backlink-kit v3.0 (MIT)</a> · Free SPF/DKIM/DMARC &amp; Domain Health Tools at <a href="https://buyernova.com/tools" target="_blank" rel="noopener">buyernova.com/tools</a>
  </footer>
</div>
</body>
</html>`;
}
