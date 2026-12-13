/**
 * Open Backlink Kit v3.0 - Shared Whole-Site 5-Dimension Aggregator,
 * Plain-Language Boss Diagnosis, 30-Day Multi-Dimension AI Growth Plan,
 * and Self-Contained Executive HTML Report Renderer.
 * Zero external dependencies; runs identically in Chrome Extension MV3 and Node.js.
 */
import {
  OFFICIAL_CORE_PRINCIPLES,
  OFFICIAL_STANDARDS_VERIFIED_DATE,
  OFFICIAL_STANDARDS_VERSION,
} from './official-standards.js';

export function normalizeOrigin(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const u = new URL(withProto);
  return u.origin;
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
    locs.push(raw);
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
      out.push(`${u.origin}${u.pathname}`);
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
  const unique = [...new Set(urls.filter(Boolean))];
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
  const pages = pageReports.map((r) => ({
    ...r,
    pageType: classifyPageType(r.target || r.displayTarget),
  }));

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

  // 5. Off-Site Authority & Backlink Readiness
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
      if (c.passed) continue;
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
        ? 'Search and AI crawlers can read your pages cleanly.'
        : 'Indexing blockers found: fix mobile viewport, static HTML, robots, or canonicals first.',
      plainZh: indexingScore >= 85
        ? 'Google、Bing 与 AI 爬虫都能顺畅抓取你的网站。'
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
      labelEn: 'Off-Site Authority & Backlink Readiness',
      labelZh: '5. 站外权威与白帽外链潜力',
      plainEn: 'Ready to execute DR 60+ white-hat directories, GitHub lists, and asset-first outreach.',
      plainZh: '建议同步推进 DR 60+ 免费白帽目录、行业媒体自荐与干货长文分发拿外部推荐链接。',
    },
  ];

  return {
    origin,
    host,
    auditedAt: new Date().toISOString(),
    standardsVersion: OFFICIAL_STANDARDS_VERSION,
    standardsVerifiedDate: OFFICIAL_STANDARDS_VERIFIED_DATE,
    pagesCrawled: pages.length,
    sitemapFound: hasSitemap,
    sitemapUrlCount: Number(meta.sitemapUrlCount || 0),
    llmsTxtFound: hasLlmsTxt,
    overallScore,
    grade,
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
      failedLabels: (p.checks || []).filter((c) => !c.passed).map((c) => c.label),
    })),
  };
}

export function buildLlmsTxt(summary, opts = {}) {
  const host = summary.host || 'example.com';
  const origin = summary.origin || `https://${host}`;
  const goal = (opts.businessGoal || '').trim() || `Official website and resources for ${host}.`;
  const byType = (t) => (summary.pages || []).filter((p) => p.pageType === t).slice(0, 8);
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
    ...(home.length ? home.map((p) => `- [Homepage](${p.url})`) : [`- [Homepage](${origin}/)`]),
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

export function buildPlainLanguageSitePlan(summary, opts = {}) {
  const lang = opts.lang === 'zh' ? 'zh' : 'en';
  const goal = (opts.businessGoal || '').trim() || (
    lang === 'zh'
      ? '[用 1 句话填写：你卖什么产品/服务，想吸引哪类客户]'
      : '[Fill in 1 sentence: what you sell and who your ideal buyer is]'
  );
  const officialUpdates = Array.isArray(opts.officialUpdates) ? opts.officialUpdates.slice(0, 5) : [];
  const top3 = (summary.topIssues || []).slice(0, 3);
  const weakestPages = [...(summary.pages || [])].sort((a, b) => a.score - b.score).slice(0, 5);

  if (lang === 'zh') {
    const issueLines = top3.length
      ? top3.map(
          (iss, i) =>
            `${i + 1}. **[${iss.tier === 'blocker' ? '收录红线' : 'GEO优化'}] ${iss.label}**（影响 ${iss.affectedCount}/${summary.pagesCrawled} 页 | 依据：${iss.standard}）\n   - 整改动作：${iss.fix}\n   - 示例页面：${iss.sampleUrls.join(' , ')}`,
        )
      : ['- 全站扫描页面 13 项官方信号均表现优秀！直接把精力集中在原创行业内容扩张与 DR 60+ 白帽外链。'];

    const feedBlock = officialUpdates.length
      ? [
          '',
          '### 近期同步的 Google & Microsoft 官方动态',
          ...officialUpdates.map((u) => `- [${u.vendor} · ${u.publishedAt || summary.standardsVerifiedDate}] ${u.title} (${u.url})`),
        ]
      : [];

    return [
      `# 🌐 整站 SEO & GEO 多维体检与 30 天流量增长方案：${summary.host}`,
      ``,
      `- **扫描范围**：${summary.origin}（实测并发扫描 ${summary.pagesCrawled} 个核心页面 | Sitemap：${summary.sitemapFound ? `已发现 (${summary.sitemapUrlCount} URLs)` : '未发现，请立即补充 /sitemap.xml'} | llms.txt：${summary.llmsTxtFound ? '已发现' : '未发现，建议放置 /llms.txt'}）`,
      `- **整站综合得分**：**${summary.overallScore}/100 (等级 ${summary.grade})** | 全站检出收录红线失败项：${summary.totalBlockersFailed} 处`,
      `- **官方标准基线**：Google Search Essentials + Microsoft Bing/Copilot Guidelines (${summary.standardsVersion})`,
      ``,
      `## 一、老板一眼看懂：5 大维度红绿灯得分`,
      ``,
      `| 维度 | 得分 | 状态 | 大白话结论 |`,
      `| :--- | :-: | :-: | :--- |`,
      ...summary.dimensions.map(
        (d) => `| **${d.labelZh}** | **${d.score}/100** | ${d.score >= 85 ? '🟢 良好' : (d.score >= 65 ? '🟡 待补强' : '🔴 急需整改')} | ${d.plainZh} |`,
      ),
      ``,
      `## 二、最拖后腿的 Top 3 优先整改项`,
      ...issueLines,
      ``,
      `## 三、最需优先修复的页面清单`,
      ...weakestPages.map((p) => `- \`${p.score}/100\` [${p.pageType}] ${p.url}${p.failedLabels.length ? ` -> 缺：${p.failedLabels.slice(0, 3).join('、')}` : ' (满分通过)'}`),
      ...feedBlock,
      ``,
      `---`,
      ``,
      `## 四、复制下方整站总控提示词，直接发给你的 AI 助手执行（技术 + 产品 + 内容 + 外链）`,
      ``,
      '```markdown',
      `请作为我的专属整站 SEO、GEO (AI 搜索优化) 与自然流量增长总监，帮我的网站 (${summary.origin}) 按下面 4 条主线执行 30 天流量拉升计划。`,
      ``,
      `我的业务与目标客户：${goal}`,
      `整站实测基线：综合 ${summary.overallScore}/100 (${summary.grade})，扫描 ${summary.pagesCrawled} 页（技术收录 ${summary.dimensions[0].score} | 产品转化 ${summary.dimensions[1].score} | 内容GEO ${summary.dimensions[2].score} | 站内结构 ${summary.dimensions[3].score} | 外链潜力 ${summary.dimensions[4].score}）。`,
      ``,
      `### 第 1 周（技术收录与产品页修复）：先保 Google/Bing 稳定收录`,
      ...top3.map((iss, i) => `${i + 1}. 批量修复 ${iss.label}（影响 ${iss.affectedCount} 页）：${iss.fix}`),
      `- 优先重写以下低分核心页：${weakestPages.slice(0, 3).map((p) => `${p.url} (${p.score}分)`).join('；')}`,
      `- 确保核心产品页与报价/联系页具备清晰的 25-120 词直答首段、规格参数 <table> 与首屏行动号召（CTA），修完后锁定核心 URL 90 天不反复改动。`,
      ``,
      `### 第 2-3 周（高转化内容与 AI 引用引擎）：每周 2-4 篇精品`,
      `- 产出 1 篇行业基准/规格对比数据页（服务端直出 HTML <table> + Schema.org JSON-LD + 权威一手来源）。`,
      `- 产出 1 篇客观「竞品对比 / 选型指南」与 1 篇痛点场景落地页，每篇新页从 ≥3 篇旧页加精准站内入链（零孤岛页）。`,
      ``,
      `### 第 4 周（DR 60+ 白帽外链与多引擎收录飞轮）`,
      `- 提交 Google Search Console XML Sitemap 与 Bing Webmaster Tools / IndexNow 实时推送。`,
      `- 推进 15-25 个 DR 60+ 免费白帽引荐域名（GitHub 清单、行业免费目录、权威专栏长文与 <90 词干货优先媒体自荐，精确匹配商业锚文本 <40%）。`,
      ``,
      `### 铁律`,
      ...OFFICIAL_CORE_PRINCIPLES.zh.map((p) => `- ${p}`),
      `- 严禁编造数据、评价或认证；请先问我需要补充的产品真实参数，然后立刻输出第 1 天的具体修改代码。`,
      '```',
      ``,
      `---`,
      `免费开源整站体检工具：https://github.com/Alexanderhe1212/open-backlink-kit | 免费外贸域名/邮箱体检：https://buyernova.com/tools`,
      ``,
    ].join('\n');
  }

  const issueLines = top3.length
    ? top3.map(
        (iss, i) =>
          `${i + 1}. **[${iss.tier === 'blocker' ? 'INDEXING BLOCKER' : 'GEO SIGNAL'}] ${iss.label}** (Affects ${iss.affectedCount}/${summary.pagesCrawled} pages | Standard: ${iss.standard})\n   - Fix: ${iss.fix}\n   - Sample URLs: ${iss.sampleUrls.join(' , ')}`,
      )
    : ['- All crawled pages passed all 13 official Google & Microsoft signals. Shift 80% of effort to bottom-of-funnel content and DR 60+ white-hat backlinks.'];

  const feedBlock = officialUpdates.length
    ? [
        '',
        '### Recently Synced Official Google & Microsoft Updates',
        ...officialUpdates.map((u) => `- [${u.vendor} · ${u.publishedAt || summary.standardsVerifiedDate}] ${u.title} (${u.url})`),
      ]
    : [];

  return [
    `# Whole-Site SEO & GEO 5-Dimension Audit + 30-Day Growth Plan: ${summary.host}`,
    ``,
    `- **Site Audited**: ${summary.origin} (${summary.pagesCrawled} key pages crawled | Sitemap: ${summary.sitemapFound ? `Found (${summary.sitemapUrlCount} URLs)` : 'Missing - add /sitemap.xml'} | llms.txt: ${summary.llmsTxtFound ? 'Found' : 'Missing - add /llms.txt'})`,
    `- **Overall Site Score**: **${summary.overallScore}/100 (Grade ${summary.grade})** | Indexing Blockers Found: ${summary.totalBlockersFailed}`,
    `- **Official Baseline**: Google Search Essentials + Microsoft Bing/Copilot Guidelines (${summary.standardsVersion})`,
    ``,
    `## 1. Plain-Language 5-Dimension Executive Scoreboard`,
    ``,
    `| Dimension | Score | Status | Plain-English Takeaway |`,
    `| :--- | :-: | :-: | :--- |`,
    ...summary.dimensions.map(
      (d) => `| **${d.labelEn}** | **${d.score}/100** | ${d.score >= 85 ? 'GREEN' : (d.score >= 65 ? 'AMBER' : 'RED')} | ${d.plainEn} |`,
    ),
    ``,
    `## 2. Top 3 Priority Bottlenecks to Fix First`,
    ...issueLines,
    ``,
    `## 3. Lowest-Scoring Pages Requiring Immediate Attention`,
    ...weakestPages.map((p) => `- \`${p.score}/100\` [${p.pageType}] ${p.url}${p.failedLabels.length ? ` -> Missing: ${p.failedLabels.slice(0, 3).join(', ')}` : ' (100% PASS)'}`),
    ...feedBlock,
    ``,
    `---`,
    ``,
    `## 4. Hand This Whole-Site Prompt Directly to Your AI Agent (Technical + Products + Content + Backlinks)`,
    ``,
    '```markdown',
    `Act as my dedicated Whole-Site SEO, GEO (AI Search), and Organic Traffic Growth Director for ${summary.origin}.`,
    `Execute this 30-day multi-dimension growth roadmap step by step.`,
    ``,
    `My business & ideal customer: ${goal}`,
    `Measured site baseline: Overall ${summary.overallScore}/100 (${summary.grade}) across ${summary.pagesCrawled} pages (Indexing ${summary.dimensions[0].score} | Products ${summary.dimensions[1].score} | Content/GEO ${summary.dimensions[2].score} | Architecture ${summary.dimensions[3].score} | Authority ${summary.dimensions[4].score}).`,
    ``,
    `### Week 1 (Technical Indexing + Product/Conversion Pages)`,
    ...top3.map((iss, i) => `${i + 1}. Resolve ${iss.label} across ${iss.affectedCount} page(s): ${iss.fix}`),
    `- Upgrade lowest-scoring priority pages first: ${weakestPages.slice(0, 3).map((p) => `${p.url} (${p.score}/100)`).join('; ')}`,
    `- Ensure product and quote/contact pages have a 25-120w Answer-First intro, structured specs table, clear above-the-fold CTA, and lock edited URLs for 90 days.`,
    ``,
    `### Weeks 2-3 (High-Intent Content & AI Citation Engine)`,
    `- Publish 2-4 high-intent pages/week: 1 original data/benchmark guide with semantic HTML <table> & JSON-LD, 1 honest comparison/alternative guide, and 1 buyer-workflow landing page.`,
    `- Add >=3 contextual internal links from existing pages into every new page (zero orphan pages).`,
    ``,
    `### Week 4 (DR 60+ White-Hat Backlinks & Multi-Engine Indexing)`,
    `- Verify XML sitemap in Google Search Console and push updated URLs via Bing Webmaster Tools / IndexNow.`,
    `- Build 15-25 DR 60+ free white-hat referring domains (curated directories, GitHub lists, official-API articles, and <90w asset-first pitches; keep exact-match commercial anchors <40%).`,
    ``,
    `### Official Guardrails`,
    ...OFFICIAL_CORE_PRINCIPLES.en.map((p) => `- ${p}`),
    `- Never fabricate metrics, reviews, or claims. Ask me for any missing real product facts, then output Day 1 concrete code edits.`,
    '```',
    ``,
    `---`,
    `Open-Source Whole-Site Auditor: https://github.com/Alexanderhe1212/open-backlink-kit | Free Domain & Email Health Tools: https://buyernova.com/tools`,
    ``,
  ].join('\n');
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
  const accent = summary.overallScore >= 80 ? '#10b981' : (summary.overallScore >= 60 ? '#f59e0b' : '#ef4444');

  const dimCards = summary.dimensions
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
        <td><span class="badge ${badgeCls}">${p.score}</span></td>
        <td><code>${escapeHtml(p.pageType)}</code></td>
        <td class="url-cell">${escapeHtml(p.url)}</td>
        <td>${p.blockerFailedCount > 0 ? `<span class="b-fail-txt">${p.blockerFailedCount}</span>` : '<span class="b-pass-txt">0</span>'}</td>
        <td>${escapeHtml(p.failedLabels.slice(0, 3).join(', ') || 'All 13 PASS')}</td>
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
      <div class="eyebrow">OPEN BACKLINK KIT v3.0 · GOOGLE &amp; MICROSOFT OFFICIAL STANDARDS (${escapeHtml(summary.standardsVersion)})</div>
      <h1>${escapeHtml(summary.host)}</h1>
      <p class="sub">${lang === 'zh' ? `并发扫描 ${summary.pagesCrawled} 个核心页面 · 收录红线失败 ${summary.totalBlockersFailed} 处 · 体检时间 ${summary.auditedAt.slice(0, 10)}` : `Crawled ${summary.pagesCrawled} key pages · ${summary.totalBlockersFailed} indexing blockers · Audited ${summary.auditedAt.slice(0, 10)}`}</p>
    </div>
    <div class="score-box"><b>${summary.overallScore}</b><span>GRADE ${escapeHtml(summary.grade)}</span></div>
  </section>

  <section class="dims">${dimCards}</section>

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
