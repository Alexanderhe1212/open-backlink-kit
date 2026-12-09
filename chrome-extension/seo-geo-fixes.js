/**
 * Shared SEO & GEO Actionable Fix + 30-Day AI Growth Plan Generator (v2.2.0)
 * Generates ready-to-paste HTML / JSON-LD / robots.txt snippets,
 * a 1-click AI Auto-Fix Prompt, a downloadable Fix Pack (.md),
 * and a 30-Day SEO/GEO Traffic Growth Blueprint ready to hand to any AI Agent.
 * Zero dependencies; runs identically in Chrome Extension MV3 and Node.js.
 */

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
        howToApply: 'Place a crisp 40-100 word direct-answer summary paragraph immediately below <h1> so Google AI Overviews and LLMs can quote it cleanly.',
        code: `<p class="quick-answer">\n  <strong>Direct answer:</strong> State the core conclusion, verified threshold, or decision criteria in 2 to 3 concrete sentences (40 to 100 words total) right below your H1 heading before diving into details.\n</p>`,
      };
    default:
      return {
        language: 'text',
        howToApply: check.fix || 'Apply the recommended SEO/GEO fix.',
        code: check.fix || '',
      };
  }
}

export function buildAiFixPrompt(report) {
  const pageUrl = cleanTargetUrl(report.displayTarget || report.target || '');
  const failed = (report.checks || []).filter((c) => !c.passed);
  const lines = [
    `Act as a senior technical SEO & GEO (Generative Engine Optimization) engineer.`,
    `Fix the following failing SEO & GEO checks on this page so it reaches 100/100 without fabricating claims or breaking visual design:`,
    ``,
    `- Target URL: ${pageUrl}`,
    `- Current Score: ${report.score}/100 (Grade ${report.grade}, ${report.passedCount}/${report.totalChecks} passed)`,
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

export function buildFixPackMarkdown(report) {
  const pageUrl = cleanTargetUrl(report.displayTarget || report.target || '');
  const failed = (report.checks || []).filter((c) => !c.passed);
  const lines = [
    `# SEO & GEO Fix Pack: ${pageUrl}`,
    ``,
    `- **Score**: ${report.score}/100 (Grade ${report.grade}) · **Passed**: ${report.passedCount}/${report.totalChecks}`,
    `- **Generated**: ${report.auditedAt || new Date().toISOString()}`,
    `- **Toolkit**: open-backlink-kit v2.2 (GitHub: https://github.com/Alexanderhe1212/open-backlink-kit | Free tools: https://buyernova.com/tools)`,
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
  const goalText = (opts.businessGoal || '').trim() || '[Fill in 1 sentence: what you sell and who your ideal buyer is]';
  const audienceText = (opts.targetAudience || '').trim() || '[Fill in: target country/language and buyer job title]';

  const failingBullets = failed.length
    ? failed.map((f) => `- Fix #${String(f.number).padStart(2, '0')} **${f.label}** (Observed: \`${f.value}\`): ${f.fix}`)
    : ['- All 12 technical & GEO checks on this URL already pass (100/100). Focus immediately on Phase 2 content expansion and Phase 3 white-hat backlinks.'];

  const hasCsrRisk = Boolean(report.csrRisk) || failed.some((f) => f.id === 'static_word_count');
  const hasSchemaGap = failed.some((f) => f.id === 'schema_json_ld');
  const hasTableGap = failed.some((f) => f.id === 'semantic_table');
  const hasRobotsGap = failed.some((f) => f.id === 'ai_crawler_robots');

  const priorityNote = hasCsrRisk
    ? 'CRITICAL PRIORITY: Server-side HTML lacks readable text (<300 static words or CSR hydration gap). Enable SSR/SSG pre-rendering before publishing new pages so Googlebot, Bingbot, GPTBot, PerplexityBot, and ClaudeBot can read your copy.'
    : hasRobotsGap
      ? 'CRITICAL PRIORITY: Search or AI crawlers are currently blocked by robots directives. Unblock robots.txt / meta robots first so new content can be indexed and cited.'
      : hasSchemaGap || hasTableGap
        ? 'HIGH PRIORITY: Add Schema.org JSON-LD and semantic HTML <table> specs to unlock Google rich snippets and Bing/Copilot/AI Overview citations.'
        : 'STRONG TECHNICAL BASE: Your audited page has clean static SEO/GEO signals. Shift 80% of effort to bottom-of-funnel pages, original data hubs, and DR 60+ white-hat backlinks.';

  const lines = [
    `# 30-Day SEO & GEO Traffic Growth Plan: ${host}`,
    ``,
    `- **Audited URL**: ${pageUrl}`,
    `- **Current Readiness Score**: ${report.score}/100 (Grade ${report.grade} | ${report.passedCount}/${report.totalChecks} checks passed)`,
    `- **Generated**: ${report.auditedAt || new Date().toISOString()}`,
    `- **Diagnosis**: ${priorityNote}`,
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
