/**
 * Shared SEO & GEO Actionable Fix + Official Google/Bing 30-Day AI Growth Plan Generator (v3.3.0)
 * Generates ready-to-paste HTML / JSON-LD / robots.txt snippets,
 * a 1-click AI Auto-Fix Prompt, a prioritized J01..Jn fix-prompt.txt export,
 * a downloadable Fix Pack (.md), and a 30-Day SEO/GEO Traffic Growth Blueprint
 * aligned with Google Search Essentials and Microsoft Bing/Copilot Webmaster Guidelines.
 * Zero dependencies; runs identically in Chrome Extension MV3 and Node.js.
 */
import {
  OFFICIAL_CORE_PRINCIPLES,
  OFFICIAL_STANDARDS_VERIFIED_DATE,
  OFFICIAL_STANDARDS_VERSION,
} from './official-standards.js';

function escapeHtmlAttr(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeOrigin(targetUrl = '') {
  try {
    const u = new URL(targetUrl);
    return u.origin;
  } catch {
    return 'https://example.com';
  }
}

function cleanTargetUrl(targetUrl = '') {
  try {
    const u = new URL(targetUrl);
    return `${u.origin}${u.pathname}`;
  } catch {
    return 'https://example.com/your-page';
  }
}

export function buildCheckFixSnippet(check, report = {}) {
  const pageUrl = cleanTargetUrl(report.displayTarget || report.target || 'https://example.com/page');
  const origin = safeOrigin(pageUrl);
  const meta = report.metadata || report.meta || {};
  const rawTitle = (meta.title || 'Primary Keyword: Clear Benefit (2026)').trim();
  const shortTitle = rawTitle.length > 58 ? `${rawTitle.slice(0, 55).trim()}...` : rawTitle;
  const rawH1 = (meta.h1 || shortTitle).trim();
  const rawDesc = (
    meta.description ||
    `Concise summary of ${shortTitle}. Includes verified comparison specs, clear steps, and direct answers for buyers.`
  ).trim();
  const cleanDesc = rawDesc.length > 155 ? `${rawDesc.slice(0, 152).trim()}...` : rawDesc;

  switch (check.id) {
    case 'http_status':
      return {
        language: 'http',
        howToApply: 'Ensure your web server or CDN returns HTTP 200 with Content-Type: text/html for this canonical URL.',
        code: `HTTP/2 200 OK\nContent-Type: text/html; charset=utf-8\nCache-Control: public, max-age=3600`,
      };
    case 'title_length':
      return {
        language: 'html',
        howToApply: 'Replace your <title> inside <head> (target 30-60 weighted characters, primary keyword first).',
        code: `<title>${escapeHtmlAttr(shortTitle)}</title>`,
      };
    case 'single_h1':
      return {
        language: 'html',
        howToApply: 'Keep exactly one descriptive <h1> at the top of <main> matching your primary search topic (demote extra <h1> tags to <h2>).',
        code: `<h1>${escapeHtmlAttr(rawH1)}</h1>`,
      };
    case 'meta_description':
      return {
        language: 'html',
        howToApply: 'Add or update this <meta name="description"> tag inside <head> (70-160 characters).',
        code: `<meta name="description" content="${escapeHtmlAttr(cleanDesc)}" />`,
      };
    case 'canonical_tag':
      return {
        language: 'html',
        howToApply: 'Insert this self-referencing canonical tag inside <head> so Google and Bing consolidate signals on one URL.',
        code: `<link rel="canonical" href="${escapeHtmlAttr(pageUrl)}" />`,
      };
    case 'static_word_count':
      return {
        language: 'html',
        howToApply: 'Pre-render or server-side render (SSR/SSG) your primary content inside <main> so search & AI crawlers read >=300 words without executing JavaScript.',
        code: `<main>\n  <article>\n    <h1>${escapeHtmlAttr(rawH1)}</h1>\n    <p><!-- Render your core answer, comparison specs, and FAQs directly in server HTML (300+ visible words). --></p>\n  </article>\n</main>`,
      };
    case 'semantic_table':
      return {
        language: 'html',
        howToApply: 'Add a clean server-rendered HTML <table> with <thead> and <th> headers (improves Google snippets and Bing/Copilot passage extraction).',
        code: `<table>\n  <thead>\n    <tr>\n      <th>Option / Spec</th>\n      <th>Key Benchmark</th>\n      <th>Best Fit</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>Option A</td>\n      <td>Verified spec or threshold</td>\n      <td>Primary use case</td>\n    </tr>\n    <tr>\n      <td>Option B</td>\n      <td>Verified spec or threshold</td>\n      <td>Secondary use case</td>\n    </tr>\n  </tbody>\n</table>`,
      };
    case 'schema_json_ld': {
      const schemaObj = {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: shortTitle,
        url: pageUrl,
        description: cleanDesc,
        mainEntity: {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What should buyers check first for ${shortTitle}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Verify concrete specifications, transparent pricing or terms, and primary standards before committing.',
              },
            },
          ],
        },
      };
      return {
        language: 'html',
        howToApply: 'Paste this JSON-LD structured data block inside <head> (replace placeholder FAQ with real visible page Q&A).',
        code: `<script type="application/ld+json">\n${JSON.stringify(schemaObj, null, 2)}\n</script>`,
      };
    }
    case 'citations_links':
      return {
        language: 'html',
        howToApply: 'Add contextual internal links to related pages plus 2+ authoritative external references (official docs, ISO/RFC standards, or primary data).',
        code: `<section aria-label="References">\n  <h2>Authoritative Sources &amp; Related Guides</h2>\n  <ul>\n    <li><a href="${escapeHtmlAttr(origin)}/">Related internal guide (use descriptive anchor)</a></li>\n    <li><a href="https://developers.google.com/search/docs/essentials" target="_blank" rel="noopener noreferrer">Official primary standard or documentation</a></li>\n  </ul>\n</section>`,
      };
    case 'image_alt_coverage':
      return {
        language: 'html',
        howToApply: 'Add descriptive alt text to every informative <img> (use alt="" only for purely decorative icons).',
        code: `<img src="/images/example.jpg" alt="Descriptive summary of what the image shows" width="1200" height="800" loading="lazy" />`,
      };
    case 'ai_crawler_robots':
      return {
        language: 'robots.txt',
        howToApply: `Ensure ${origin}/robots.txt returns HTTP 200, allows search & AI bots, and declares your XML sitemap.`,
        code: `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml`,
      };
    case 'answer_first_intro':
      return {
        language: 'html',
        howToApply: 'Place a crisp 25-120 word direct-answer summary paragraph immediately below <h1> so Google AI Overviews and Bing/Copilot can quote it cleanly.',
        code: `<p class="quick-answer">\n  <strong>Direct answer:</strong> State the core conclusion, verified threshold, or decision criteria in 2 to 3 concrete sentences (25 to 120 words total) right below your H1 heading before diving into details.\n</p>`,
      };
    case 'mobile_viewport':
      return {
        language: 'html',
        howToApply: 'Insert this responsive viewport meta tag inside <head> to satisfy Google Mobile-First Indexing and Bing mobile rendering.',
        code: `<meta name="viewport" content="width=device-width, initial-scale=1" />`,
      };
    default:
      return {
        language: 'text',
        howToApply: check.fix || 'Apply the recommended SEO/GEO fix.',
        code: check.fix || '',
      };
  }
}

export function buildAiFixPrompt(report, opts = {}) {
  const pageUrl = cleanTargetUrl(report.displayTarget || report.target || '');
  const failed = (report.checks || []).filter((c) => !c.passed);
  const lang = opts.lang === 'zh' ? 'zh' : 'en';
  const goal = (opts.businessGoal || '').trim();

  if (lang === 'zh') {
    const lines = [
      `请作为资深技术 SEO 与 GEO (AI 搜索优化) 工程师，帮我修复以下网页中未通过的检测项，目标是达到 100/100 满贯，同时绝不编造数据、不破坏现有视觉设计：`,
      ``,
      `- 目标网址：${pageUrl}`,
      `- 当前得分：${report.score}/100 (等级 ${report.grade}，通过 ${report.passedCount}/${report.totalChecks} 项)`,
      ...(goal ? [`- 我的业务与产品：${goal}`] : []),
      ``,
    ];
    if (failed.length === 0) {
      lines.push('当前 12 项 SEO & GEO 技术信号已全部通过。请仅做轻量的可读性、事实新鲜度与转化 CTA 润色。');
    } else {
      lines.push('### 待修复的失败项');
      for (const f of failed) {
        lines.push(`${f.number}. **${f.label}** (当前状态：${f.value}) -> ${f.fix}`);
      }
      lines.push('');
      lines.push('### 严格执行护栏');
      lines.push('- 所有修复后的标题、Answer-First 首段 (40-100 词)、语义 HTML <table>、内外链与 JSON-LD 必须直接输出在服务端/静态 HTML 中 (无需执行 JS 即可被抓取)。');
      lines.push('- 严禁编造统计数据、客户评价、认证资质或虚假价格，仅使用可验证事实或官方标准。');
      lines.push('- 保持 <title> 30-60 加权字符，<meta name="description"> 70-160 加权字符。');
      lines.push('- 直接输出可复制替换的 HTML / JSX / robots.txt 代码补丁。');
    }
    return lines.join('\n');
  }

  const lines = [
    `Act as a senior technical SEO & GEO (Generative Engine Optimization) engineer.`,
    `Fix the following failing SEO & GEO checks on this page so it reaches 100/100 without fabricating claims or breaking visual design:`,
    ``,
    `- Target URL: ${pageUrl}`,
    `- Current Score: ${report.score}/100 (Grade ${report.grade}, ${report.passedCount}/${report.totalChecks} passed)`,
    ...(goal ? [`- Business Context: ${goal}`] : []),
    ``,
  ];

  if (failed.length === 0) {
    lines.push('All 12 SEO & GEO signals already pass. Perform a light readability and factual freshness review only.');
  } else {
    lines.push('### Failing Checks to Fix');
    for (const f of failed) {
      lines.push(`${f.number}. **${f.label}** (Observed: ${f.value}) -> ${f.fix}`);
    }
    lines.push('');
    lines.push('### Strict Guardrails');
    lines.push('- Render all fixed headings, Answer-First intro (40-100 words), semantic HTML <table>, links, and JSON-LD directly in server-side/static HTML (readable without JavaScript).');
    lines.push('- Never invent statistics, reviews, certifications, or prices; use only verified facts or primary standards.');
    lines.push('- Keep <title> within 30-60 characters and <meta name="description"> within 70-160 characters.');
    lines.push('- Output the exact code changes (HTML/JSX/robots.txt) ready to apply.');
  }
  return lines.join('\n');
}

/**
 * Dedicated v3.3.0 AI Fix Prompt generator (`fix-prompt-<domain>.txt`) for
 * Claude Code / Cursor / Codex / Antigravity. Accepts either a single-page
 * audit report or a whole-site audit summary containing prioritized J01..Jn jobs.
 */
export function buildJobsFixPrompt(reportOrSite, opts = {}) {
  const isSite = Boolean(reportOrSite && Array.isArray(reportOrSite.pages) && reportOrSite.host);
  const lang = opts.lang === 'zh' ? 'zh' : 'en';
  const goal = (opts.businessGoal || '').trim();
  const target = isSite
    ? (reportOrSite.origin || `https://${reportOrSite.host}`)
    : cleanTargetUrl(reportOrSite?.displayTarget || reportOrSite?.target || '');
  const jobs = Array.isArray(reportOrSite?.jobs) ? reportOrSite.jobs : [];
  const seoScore = isSite
    ? (reportOrSite.avgSeoHealthScore ?? reportOrSite.overallScore ?? 0)
    : (reportOrSite?.seoHealthScore ?? reportOrSite?.score ?? 0);
  const aiScore = isSite
    ? (reportOrSite.avgAiVisibilityScore ?? reportOrSite.overallScore ?? 0)
    : (reportOrSite?.aiVisibilityScore ?? reportOrSite?.score ?? 0);
  const overallScore = isSite ? (reportOrSite.overallScore ?? 0) : (reportOrSite?.score ?? 0);

  if (lang === 'zh') {
    const lines = [
      `# SEO & GEO 优先级修复任务提示词 (fix-prompt.txt)`,
      `请作为资深技术 SEO、前端性能与 GEO (AI 搜索可见性) 工程师，按下方优先级顺序 (J01 -> J${String(Math.max(1, jobs.length)).padStart(2, '0')}) 逐项修复目标${isSite ? '整站' : '页面'}问题：`,
      ``,
      `- 目标: ${target}`,
      `- SEO Health 得分: ${seoScore}/100`,
      `- AI Visibility 得分: ${aiScore}/100`,
      `- 综合得分: ${overallScore}/100${isSite ? ` (扫描 ${reportOrSite.pagesCrawled} 页)` : ''}`,
      ...(goal ? [`- 业务背景: ${goal}`] : []),
      ``,
    ];

    if (jobs.length === 0) {
      lines.push('当前未检出需要修复的优先级任务 (J01..Jn 为空)。请保持静态 HTML 输出与定期复测。');
      return lines.join('\n');
    }

    lines.push(`## 优先级任务清单 (共 ${jobs.length} 项，按 (Impact * Reach) / Effort 排序)`);
    lines.push('');
    for (const job of jobs) {
      lines.push(`### ${job.id} [${String(job.severity || 'medium').toUpperCase()}] ${job.title}`);
      lines.push(`- 负责角色: ${job.owner || 'Engineering / SEO'} | 优先级分: ${job.priorityScore ?? '-'}`);
      lines.push(`- 实测证据: ${job.evidence}`);
      if (Array.isArray(job.affectedUrls) && job.affectedUrls.length > 0) {
        lines.push(`- 涉及 URL: ${job.affectedUrls.slice(0, 5).join(', ')}`);
      }
      lines.push(`- 执行步骤:`);
      (job.steps || []).forEach((s, idx) => {
        lines.push(`  ${idx + 1}. ${s}`);
      });
      lines.push(`- 验收标准 (Done When): ${job.doneWhen}`);
      lines.push('');
    }

    lines.push('## 执行护栏');
    lines.push('- 仅使用可验证事实，绝不编造数据、客户评价、认证或价格。');
    lines.push('- 所有关键标题、正文、规范链接与 JSON-LD 必须直接输出在服务端/静态 HTML 中。');
    lines.push('- 逐项给出精确代码改动，并在完成后重新运行 open-backlink-kit 核验。');
    return lines.join('\n');
  }

  const lines = [
    `# SEO & GEO Prioritized AI Fix Prompt (fix-prompt.txt)`,
    `Act as a senior technical SEO, web performance, and GEO (AI Search Visibility) engineer.`,
    `Execute the prioritized Jobs below in strict order (J01..J${String(Math.max(1, jobs.length)).padStart(2, '0')}) for ${target}:`,
    ``,
    `- Target: ${target}`,
    `- SEO Health Score: ${seoScore}/100`,
    `- AI Visibility Readiness Score: ${aiScore}/100`,
    `- Overall Score: ${overallScore}/100${isSite ? ` (${reportOrSite.pagesCrawled} pages scanned)` : ''}`,
    ...(goal ? [`- Business Context: ${goal}`] : []),
    ``,
  ];

  if (jobs.length === 0) {
    lines.push('No blocking or prioritized jobs detected (0 open jobs). Keep static HTML rendering intact and re-audit after major releases.');
    return lines.join('\n');
  }

  lines.push(`## Prioritized Jobs (${jobs.length} total, ranked by (impact * reach) / effort)`);
  lines.push('');
  for (const job of jobs) {
    lines.push(`### ${job.id} [${String(job.severity || 'medium').toUpperCase()}] ${job.title}`);
    lines.push(`- Owner: ${job.owner || 'Engineering / SEO'} | Priority Score: ${job.priorityScore ?? '-'}`);
    lines.push(`- Evidence: ${job.evidence}`);
    if (Array.isArray(job.affectedUrls) && job.affectedUrls.length > 0) {
      lines.push(`- Affected URLs: ${job.affectedUrls.slice(0, 5).join(', ')}`);
    }
    lines.push(`- Fix Steps:`);
    (job.steps || []).forEach((s, idx) => {
      lines.push(`  ${idx + 1}. ${s}`);
    });
    lines.push(`- Done When: ${job.doneWhen}`);
    lines.push('');
  }

  lines.push('## Execution Guardrails');
  lines.push('- Never fabricate statistics, reviews, certifications, or pricing; use verified facts only.');
  lines.push('- Ship all fixed headings, copy, canonical/hreflang links, and JSON-LD in raw server-rendered HTML (no JS-only hydration).');
  lines.push('- Separate AI search bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot) from AI training bots (GPTBot, ClaudeBot, Google-Extended) in robots.txt.');
  lines.push('- Output exact file edits and re-verify with open-backlink-kit after applying changes.');
  return lines.join('\n');
}

export function buildFixPackMarkdown(report) {
  const pageUrl = cleanTargetUrl(report.displayTarget || report.target || '');
  const failed = (report.checks || []).filter((c) => !c.passed);
  const lines = [
    `# SEO & GEO Fix Pack: ${pageUrl}`,
    ``,
    `- **Score**: ${report.score}/100 (Grade ${report.grade}) · **Passed**: ${report.passedCount}/${report.totalChecks}`,
    `- **Generated**: ${report.auditedAt || new Date().toISOString()}`,
    `- **Toolkit**: open-backlink-kit v3.3 (Standards ${report.standardsVersion || OFFICIAL_STANDARDS_VERSION} | GitHub: https://github.com/Alexanderhe1212/open-backlink-kit | Free tools: https://buyernova.com/tools)`,
    ``,
    `---`,
    ``,
    `## 1. One-Click AI Auto-Fix Prompt (Paste into ChatGPT / Claude / Cursor / Antigravity)`,
    ``,
    '```markdown',
    buildAiFixPrompt(report),
    '```',
    ``,
    `---`,
    ``,
    `## 2. Ready-to-Paste Fix Snippets (${failed.length} Failing Checks)`,
    ``,
  ];

  if (failed.length === 0) {
    lines.push('All 12 SEO & GEO signals passed. No code fixes required.');
  } else {
    for (const f of failed) {
      const snip = buildCheckFixSnippet(f, report);
      lines.push(`### #${String(f.number).padStart(2, '0')} ${f.label} (Observed: ${f.value})`);
      lines.push(`- **How to apply**: ${snip.howToApply}`);
      lines.push('');
      lines.push('```' + snip.language);
      lines.push(snip.code);
      lines.push('```');
      lines.push('');
    }
  }
  return lines.join('\n');
}

export function buildAiGrowthPlanMarkdown(report, opts = {}) {
  const pageUrl = cleanTargetUrl(report.displayTarget || report.target || 'https://example.com');
  const origin = safeOrigin(pageUrl);
  const host = origin.replace(/^https?:\/\//i, '');
  const failed = (report.checks || []).filter((c) => !c.passed);
  const lang = opts.lang === 'zh' ? 'zh' : 'en';
  const goalText = (opts.businessGoal || '').trim() || (
    lang === 'zh'
      ? '[请用 1 句话补充：你卖什么产品/服务，目标客户是谁]'
      : '[Fill in 1 sentence: what you sell and who your ideal buyer is]'
  );
  const audienceText = (opts.targetAudience || '').trim() || (
    lang === 'zh'
      ? '[请补充：目标市场/语言与核心决策人职位]'
      : '[Fill in: target country/language and buyer job title]'
  );

  const hasCsrRisk = Boolean(report.csrRisk) || failed.some((f) => f.id === 'static_word_count');
  const hasSchemaGap = failed.some((f) => f.id === 'schema_json_ld');
  const hasTableGap = failed.some((f) => f.id === 'semantic_table');
  const hasRobotsGap = failed.some((f) => f.id === 'ai_crawler_robots');
  const failedBlockers = failed.filter((f) => f.tier === 'blocker');
  const officialUpdates = Array.isArray(opts.officialUpdates) ? opts.officialUpdates.slice(0, 5) : [];
  const stdVer = report.standardsVersion || OFFICIAL_STANDARDS_VERSION;
  const stdDate = report.standardsVerifiedDate || OFFICIAL_STANDARDS_VERIFIED_DATE;

  if (lang === 'zh') {
    const zhFailingBullets = failed.length
      ? failed.map((f) => `- [${f.tier === 'blocker' ? '收录红线' : 'GEO信号'}] 修复 #${String(f.number).padStart(2, '0')} **${f.label}** (当前：\`${f.value}\` | 依据：${f.standard || 'Google & Bing 官方规范'})：${f.fix}`)
      : ['- 当前页面 13 项 Google & Microsoft 官方 SEO/GEO 信号已全部满分通过 (100/100)，请直接进入第 2 阶段高转化内容扩张与第 3 阶段白帽外链建设。'];

    const zhPriority = failedBlockers.length > 0
      ? `最高优先级（检出 ${failedBlockers.length} 项 Google/Bing 收录硬红线失败）：必须先清零收录阻塞（${failedBlockers.map((b) => b.label).join('、')}），在收录阻塞修完前暂缓批量发新文或投外链。`
      : hasCsrRisk
        ? '最高优先级：服务端静态 HTML 可读词数不足 (<300 词或存在 JS 渲染断层)。先开启 SSR/SSG 预渲染，再发新页面。'
        : hasRobotsGap
          ? '最高优先级：robots 规则拦截了搜索或 AI 爬虫。先放行 robots.txt 与 meta robots，否则新内容无法被收录和引用。'
          : hasSchemaGap || hasTableGap
            ? '高优先级：补齐 Schema.org JSON-LD 与语义 HTML 结构，打通 Google 富媒体摘要与 Bing/Copilot/AI 搜索引用。'
            : '技术地基优秀：当前页面已完全通过 Google & Bing 收录红线，建议把 80% 精力投入底漏斗对比页、原创基准数据页与 DR 60+ 白帽外链。';

    const zhOfficialFeedBlock = officialUpdates.length
      ? [
          ``,
          `## 近期同步的 Google & Microsoft 官方动态`,
          ...officialUpdates.map((u) => `- [${u.vendor} · ${u.publishedAt || stdDate}] ${u.title} (${u.url})`),
        ]
      : [];

    return [
      `# 30 天 SEO & GEO 流量增长执行方案：${host}`,
      ``,
      `- **体检网址**：${pageUrl}`,
      `- **当前得分**：${report.score}/100 (等级 ${report.grade} | 通过 ${report.passedCount}/${report.totalChecks} 项 | 收录红线失败：${failedBlockers.length} 项)`,
      `- **对齐官方标准**：Google Search Essentials + Microsoft Bing/Copilot Guidelines (${stdVer}，核验于 ${stdDate})`,
      `- **生成时间**：${report.auditedAt || new Date().toISOString()}`,
      `- **核心诊断**：${zhPriority}`,
      ``,
      `### 官方核心准则（已内嵌至本方案）`,
      ...OFFICIAL_CORE_PRINCIPLES.zh.map((p) => `- ${p}`),
      ...zhOfficialFeedBlock,
      ``,
      `---`,
      ``,
      `## 复制下方总控提示词，直接发给你的 AI 助手执行 (ChatGPT / Claude / Cursor / Antigravity)`,
      ``,
      '```markdown',
      `请作为我的专属 SEO、GEO (AI 搜索优化) 与自然流量增长工程师，按下面这套 30 天路线图为我的网站 (${origin}) 逐步执行。`,
      ``,
      `我的业务与产品：${goalText}`,
      `我的目标买家：${audienceText}`,
      `本次体检页面：${pageUrl} (得分：${report.score}/100，等级 ${report.grade})`,
      ``,
      `### 第 1 阶段 (第 1-3 天)：清零阻塞项 + 90 天锁定期`,
      ...zhFailingBullets,
      `- ${pageUrl} 修复上线后，对该 URL 启动 90 天编辑锁定期 (期间不反复改动 <title>、<h1> 或 slug，避免打断 Google 收录评估窗口)。`,
      ``,
      `### 第 2 阶段 (第 4-14 天)：底漏斗商业页与 AI 引用数据枢纽`,
      `- 保持每周 2-4 篇高意图页面的稳健节奏 (严禁低质批量铺页)：`,
      `  1. 1 篇原创行业基准/规格对比指南：必须包含服务端 HTML <table> (<thead>/<th>) 与权威一手标准引用。`,
      `  2. 1 篇客观的「品类对比 / 竞品替代」选型指南 (严禁编造数据或无依据自排第一)。`,
      `  3. 1 篇贴合目标买家真实痛点的场景落地页，首屏放清晰转化 CTA。`,
      `- 每篇新页在 <h1> 正下方写一段 40-100 词的 Answer-First 直答摘要，并从站内旧页面补齐至少 3 条上下文入链 (零孤岛页)。`,
      ``,
      `### 第 3 阶段 (第 15-30 天)：DR 60+ 白帽外链与多引擎收录飞轮`,
      `- 推进 15-25 个高权重 (DR 60+) 免费白帽引荐域名 (GitHub Awesome 开源清单、垂直行业目录、DEV.to / LinkedIn / 知乎专栏等正规内容分发，以及 <90 词的干货优先媒体自荐信)。`,
      `- 精确匹配商业锚文本控制在 40% 以内，绝不碰垃圾论坛或付费外链农场。`,
      `- 在 Google Search Console 提交 XML Sitemap，在 Bing Webmaster Tools / IndexNow 提交更新 URL，并在 28 天后复盘曝光、点击与 AI 助手引流数据。`,
      ``,
      `### 铁律护栏`,
      `- 零编造：绝不虚构数据、评价、认证或价格。`,
      `- 发布前先跑 12 项零 JS SEO/GEO 体检确保通过。`,
      `- 现在请先问我需要补充的产品事实，然后直接输出第 1 天的具体修改代码。`,
      '```',
      ``,
      `---`,
      ``,
      `## 30 天节奏总览表`,
      ``,
      `| 周期 | 重点动作 | 核心交付物 | 验收标准 |`,
      `| :--- | :--- | :--- | :--- |`,
      `| **第 1-3 天** | 技术与零 JS 修复 | 清零 \`${pageUrl}\` 的 ${failed.length} 个失败项 + 检查 \`robots.txt\` 与 \`sitemap.xml\` | 重跑体检达到 100/100 PASS |`,
      `| **第 4-10 天** | GEO 引用数据枢纽 | 发布 1 篇含 HTML \`<table>\`、JSON-LD 与 40-100 词直答首段的基准指南 | \`>=3\` 条站内入链 + HTTP 200 |`,
      `| **第 11-18 天** | 商业转化落地页 | 发布 1 篇客观选型对比页 + 1 篇场景落地页 + 首屏明确 CTA | 零 JS 渲染断层 + 移动端清晰 |`,
      `| **第 19-30 天** | 白帽权威外链飞轮 | 投递 10+ DR 60+ 免费目录/GitHub 清单 + 2 篇权威平台长文 + 5 封 \`<90\` 词自荐 | 实测链接存活 + 锚文本健康 |`,
      ``,
      `---`,
      ``,
      `## 免费开源自动化与核验工具`,
      `- **CLI + MCP + Chrome 插件 (MIT 开源)**：https://github.com/Alexanderhe1212/open-backlink-kit`,
      `- **免费免登录 SPF/DKIM/DMARC 与域名健康检测工具**：https://buyernova.com/tools`,
      ``,
    ].join('\n');
  }

  const failingBullets = failed.length
    ? failed.map((f) => `- [${f.tier === 'blocker' ? 'INDEXING BLOCKER' : 'GEO SIGNAL'}] Fix #${String(f.number).padStart(2, '0')} **${f.label}** (Observed: \`${f.value}\` | Standard: ${f.standard || 'Google & Bing Official'}): ${f.fix}`)
    : ['- All 13 official Google & Microsoft SEO/GEO checks on this URL already pass (100/100). Focus immediately on Phase 2 content expansion and Phase 3 white-hat backlinks.'];

  const priorityNote = failedBlockers.length > 0
    ? `CRITICAL PRIORITY (${failedBlockers.length} Google/Bing Indexing Blocker(s) Detected): Fix ${failedBlockers.map((b) => b.label).join(', ')} FIRST before publishing new articles or building backlinks.`
    : hasCsrRisk
      ? 'CRITICAL PRIORITY: Server-side HTML lacks readable text (<300 static words or CSR hydration gap). Enable SSR/SSG pre-rendering before publishing new pages.'
      : hasRobotsGap
        ? 'CRITICAL PRIORITY: Search or AI crawlers are currently blocked by robots directives. Unblock robots.txt / meta robots first so new content can be indexed and cited.'
        : hasSchemaGap || hasTableGap
          ? 'HIGH PRIORITY: Add Schema.org JSON-LD and semantic HTML structure to unlock Google rich snippets and Bing/Copilot/AI Overview citations.'
          : 'STRONG TECHNICAL BASE: Your audited page passes all Google & Bing indexing requirements. Shift 80% of effort to bottom-of-funnel pages, original data hubs, and DR 60+ white-hat backlinks.';

  const enOfficialFeedBlock = officialUpdates.length
    ? [
        ``,
        `## Recently Synced Official Google & Microsoft Updates`,
        ...officialUpdates.map((u) => `- [${u.vendor} · ${u.publishedAt || stdDate}] ${u.title} (${u.url})`),
      ]
    : [];

  const lines = [
    `# 30-Day SEO & GEO Traffic Growth Plan: ${host}`,
    ``,
    `- **Audited URL**: ${pageUrl}`,
    `- **Current Readiness Score**: ${report.score}/100 (Grade ${report.grade} | ${report.passedCount}/${report.totalChecks} passed | Indexing Blockers Failed: ${failedBlockers.length})`,
    `- **Official Standards Baseline**: Google Search Essentials + Microsoft Bing/Copilot Guidelines (${stdVer}, verified ${stdDate})`,
    `- **Generated**: ${report.auditedAt || new Date().toISOString()}`,
    `- **Diagnosis**: ${priorityNote}`,
    ``,
    `### Official Google & Microsoft Core Principles`,
    ...OFFICIAL_CORE_PRINCIPLES.en.map((p) => `- ${p}`),
    ...enOfficialFeedBlock,
    ``,
    `---`,
    ``,
    `## Hand This Prompt Directly to Your AI Agent (ChatGPT / Claude / Cursor / Antigravity)`,
    ``,
    '```markdown',
    `Act as my dedicated SEO, GEO (AI Search Optimization), and Organic Traffic Growth Engineer.`,
    `Execute the 30-day growth roadmap below for my website (${origin}) step by step.`,
    ``,
    `My business & offer: ${goalText}`,
    `My target buyers: ${audienceText}`,
    `Audited landing page: ${pageUrl} (Score: ${report.score}/100, Grade ${report.grade})`,
    ``,
    `### Step 1 (Days 1-3): Fix Blocking Technical & Zero-JS Issues`,
    ...failingBullets,
    `- After shipping fixes on ${pageUrl}, lock this URL for 90 days (do not churn <title>, <h1>, or slug during Google's recrawl window).`,
    ``,
    `### Step 2 (Days 4-14): Build Bottom-of-Funnel & AI-Citation Content`,
    `- Draft 2 to 4 high-intent pages per week (avoid thin mass-publishing):`,
    `  1. One original industry benchmark or specification guide with a server-rendered HTML <table> (<thead>/<th>) and primary-source citations.`,
    `  2. One honest "[Category] Comparison / Alternative" buyer guide (never fabricate stats or rank yourself #1 without objective criteria).`,
    `  3. One pain-point use-case landing page tailored to my target buyer's workflow.`,
    `- Start every new page with a 40-100 word Answer-First paragraph immediately below <h1>.`,
    `- Add at least 3 contextual internal links from existing pages into every new page so zero orphan pages exist.`,
    ``,
    `### Step 3 (Days 15-30): White-Hat Backlinks & Multi-Engine Indexing`,
    `- Target 15-25 high-authority (DR 60+) free white-hat referring domains (curated GitHub Awesome lists, niche directories, official-API articles on DEV.to/LinkedIn, and short <90-word asset-first outreach to trade blogs).`,
    `- Keep exact-match commercial anchor text under 40% and avoid link farms or paid spam networks.`,
    `- Verify XML sitemap submission in Google Search Console and submit updated URLs via Bing Webmaster Tools / IndexNow.`,
    `- Run a 28-day checkpoint reviewing Search Console impressions/clicks and AI assistant referrals (ChatGPT, Perplexity, Copilot, Gemini).`,
    ``,
    `### Guardrails`,
    `- Never invent metrics, reviews, certifications, or prices.`,
    `- Verify every new or edited page passes 12/12 zero-JS SEO & GEO checks before publishing.`,
    `- Start now by asking me for any missing product facts, then produce Day 1 concrete edits.`,
    '```',
    ``,
    `---`,
    ``,
    `## 30-Day Execution Checklist`,
    ``,
    `| Window | Focus | Concrete Deliverable | Verification |`,
    `| :--- | :--- | :--- | :--- |`,
    `| **Days 1-3** | Technical & Zero-JS Fixes | Resolve all ${failed.length} failing check(s) on \`${pageUrl}\` + verify \`robots.txt\` & \`sitemap.xml\` | Re-run \`audit-url\` -> 100/100 PASS |`,
    `| **Days 4-10** | GEO Citation Hub | Publish 1 original data/benchmark page with HTML \`<table>\`, JSON-LD, & 40-100w Answer-First intro | \`>=3\` internal inbound links + HTTP 200 |`,
    `| **Days 11-18** | Commercial Conversion | Publish 1 honest buyer comparison page + 1 workflow landing page + clear CTA above the fold | Zero CSR gap + mobile readable |`,
    `| **Days 19-30** | White-Hat Authority Loop | Submit to 10+ DR 60+ free directories/GitHub lists + syndicate 2 canonical guides + send 5 \`<90w\` pitches | \`audit-live\` verified + \`<40%\` exact anchor |`,
    ``,
    `---`,
    ``,
    `## Free Open-Source Automation & Verification Tools`,
    `- **CLI + MCP + Chrome Extension (MIT Open Source)**: https://github.com/Alexanderhe1212/open-backlink-kit`,
    `- **Free No-Login SPF/DKIM/DMARC & Domain Health Checker**: https://buyernova.com/tools`,
    ``,
  ];
  return lines.join('\n');
}
