import { observationMap, summarizeEvidence, readHistory, formatEvidence } from './link-register.mjs';
/**
 * Open Backlink Kit v2.0 - Zero-Config Local MCP Server (JSON-RPC 2.0 over stdio)
 * Zero external npm dependencies. Compatible with Claude Code, Cursor, Antigravity, and Codex.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterDestinations, mergeDestinationPools } from './lib.mjs';
import {
  auditTarget,
  buildAiFixPrompt,
  buildAiGrowthPlanMarkdown,
  buildCheckFixSnippet,
  buildFixPackMarkdown,
  formatAuditReportText,
  writeFixPackMarkdown,
  writeGrowthPlanMarkdown,
  writeScorecardSvg,
} from './seo-geo-audit.mjs';
import { loadCachedOfficialUpdates, syncOfficialStandards } from './standards-sync.mjs';
import {
  auditFullSite,
  buildPlainLanguageSitePlan,
  formatSiteAuditText,
  writeSiteAuditHtmlReport,
  writeSiteGrowthPlan,
} from './site-audit.mjs';
import {
  checkPageLock,
  formatLocksSummaryText,
  listPageLocks,
  loadPageLocks,
  registerPageLock,
  removePageLock,
  withLocksTransaction,
} from './locks.mjs';
import { STARTER_PUBLIC_DESTINATIONS } from './starter-destinations.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const MAX_STDIO_LINE_BYTES = 4 * 1024 * 1024;
const VALID_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  '2024-11-05',
  '2025-03-26',
  '2025-06-18',
]);
const LATEST_PROTOCOL_VERSION = '2025-06-18';

export const MCP_SERVER_INFO = {
  name: 'open-backlink-kit',
  version: '3.4.0',
};

export const MCP_TOOLS = [
  {
    name: 'audit_seo_geo_url',
    description:
      'Run the 13-signal SEO, GEO and answer readiness audit (Google Search Essentials, Bing/Copilot semantic tables, Schema.org JSON-LD, AI crawler robots, Answer-First intro) on any live HTTP(S) URL or workspace HTML file. Optionally writes a shareable 1080x1350 Red/Green SVG scorecard inside the workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'HTTP(S) URL or workspace-relative HTML file path to audit.',
        },
        card_output_path: {
          type: 'string',
          description: 'Optional workspace path ending in .svg to write the 1080x1350 Red/Green SEO & GEO Scorecard.',
        },
      },
      required: ['target'],
    },
  },
  {
    name: 'generate_seo_geo_fix_pack',
    description:
      'Audit a URL or workspace HTML file and generate ready-to-paste HTML/JSON-LD/robots.txt fix snippets for every failing SEO & GEO check plus a 1-click AI auto-fix prompt. Optionally saves a complete Fix Pack (.md) inside the workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'HTTP(S) URL or workspace-relative HTML file path to audit and generate fixes for.',
        },
        fix_pack_output_path: {
          type: 'string',
          description: 'Optional workspace path ending in .md to save the complete Fix Pack Markdown.',
        },
      },
      required: ['target'],
    },
  },
  {
    name: 'generate_seo_geo_growth_plan',
    description:
      'Audit a URL or workspace HTML file and generate a tailored 30-Day SEO & GEO Traffic Growth Plan + ready-to-hand-to-AI execution prompt calibrated to official Google Search Essentials and Microsoft Bing/Copilot Webmaster Guidelines (including recently synced official search updates).',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'HTTP(S) URL or workspace-relative HTML file path to audit and build a 30-day growth plan for.',
        },
        business_goal: {
          type: 'string',
          description: 'Optional 1-sentence description of what the website sells and its conversion goal.',
        },
        target_audience: {
          type: 'string',
          description: 'Optional target country/language and ideal buyer job title.',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh'],
          description: 'Output language for the growth plan and AI execution prompt (en or zh). Defaults to en.',
        },
        growth_plan_output_path: {
          type: 'string',
          description: 'Optional workspace path ending in .md to save the 30-Day Growth Plan Markdown.',
        },
      },
      required: ['target'],
    },
  },
  {
    name: 'audit_full_site',
    description:
      'Crawl up to 50 key pages of a website via sitemap.xml and homepage links concurrently, score across 5 plain-language executive dimensions (Google/Bing Indexing, Products/Conversion, Content/GEO, Site Architecture, Off-Site Authority), and optionally export a visual HTML dashboard and 30-day AI growth plan.',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'Domain or URL to crawl (e.g. https://example.com).',
        },
        max_pages: {
          type: 'number',
          description: 'Maximum key pages to crawl (1-100). Defaults to 20.',
        },
        business_goal: {
          type: 'string',
          description: 'Optional 1-sentence business description to personalize the 30-day growth plan.',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh'],
          description: 'Language for diagnosis and 30-day growth plan (en or zh). Defaults to en.',
        },
        html_report_path: {
          type: 'string',
          description: 'Optional workspace path ending in .html to write the visual executive dashboard.',
        },
        growth_plan_output_path: {
          type: 'string',
          description: 'Optional workspace path ending in .md to write the whole-site 30-day AI growth plan.',
        },
      },
      required: ['target'],
    },
  },
  {
    name: 'sync_official_seo_standards',
    description:
      'Fetch live official RSS/Atom feeds from Google Search Status Dashboard, Google Search Central Blog, and Microsoft Bing Webmaster Blog to keep local SEO/GEO growth plans synchronized with the latest official search updates.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'find_whitehat_backlinks',
    description:
      'Find research candidates. Listing labels, dated evidence and observed links are separate. No outreach or submissions.',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description: 'Optional category filter (e.g. saas, developer-tools, b2b, marketing, manufacturing, startups).',
        },
        min_dr: {
          type: 'number',
          description: 'Minimum rating listed by the directory. Defaults to 50 for general research or 0 for reviewed leads and dated-rating filters.',
        },
        query: {
          type: 'string',
          description: 'Optional keyword search across target names, descriptions, and categories.',
        },
        type: {
          type: 'string',
          description: 'Optional target type filter (directory, github, community, product-launch-site, showcase).',
        },
        free_only: {
          type: 'boolean',
          description: 'Only include free or freemium targets. Defaults to true.',
        },
        dofollow_only: {
          type: 'boolean',
          description: 'Require a recent observation of this exact source and target without a link restriction.',
        },
        review_only: {
          type: 'boolean',
          description: 'Require a completed evidence review before shortlisting. No submissions.',
        },
        min_verified_dr: {
          type:'number',minimum:0,maximum:100,
          description:'Require a sourced rating with an observation date in the past 90 days.',
        },
        brand: {
          type: 'string',
          description: 'Optional configured brand slug from brands.json to apply brand relevance and exclude tracked URLs.',
        },
        limit: {
          type: 'number',
          description: 'Max targets to return (1-50). Defaults to 15.',
        },
      },
    },
  },
  {
    name:'read_backlink_evidence',
    description:'Summarize a local brand register offline. Distinguish publication claims, direct observations, approximate domains, and retention. No URLs, tracker notes, submissions or new requests.',
    inputSchema:{type:'object',properties:{brand:{type:'string',description:'Configured brand slug'}},required:['brand'],additionalProperties:false},
  },
  {
    name: 'check_90d_page_lock',
    description:
      'Check, register, unlock, or list configurable 90-day edit cooldown locks on URLs so premature title/H1/copy churn does not interrupt post-update search observation windows.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Target page URL to check, lock, or unlock (optional when action is "list").',
        },
        action: {
          type: 'string',
          enum: ['check', 'lock', 'unlock', 'list'],
          description: 'Operation to run: check (default), lock, unlock, or list.',
        },
        days: {
          type: 'number',
          description: 'Integer lock duration in days when action is "lock". Defaults to 90.',
        },
        reason: {
          type: 'string',
          description: 'Audit/optimization note recorded with the cooldown lock.',
        },
        force: {
          type: 'boolean',
          description: 'Overwrite an active lock window if already locked. Defaults to false.',
        },
      },
    },
  },
];

function resolveStateDir(customStateDir) {
  return customStateDir || process.env.BACKLINKS_STATE_DIR || path.join(ROOT_DIR, 'state');
}

function resolveSourcesDir() {
  return process.env.BACKLINKS_SOURCES_DIR || path.join(ROOT_DIR, 'sources');
}

function resolveBrandsMap() {
  const candidates = [
    process.env.BACKLINKS_BRANDS_FILE,
    path.join(process.cwd(), 'brands.json'),
    path.join(ROOT_DIR, 'brands.json'),
    path.join(ROOT_DIR, 'brands.example.json'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8')).brands || {};
      } catch {
        return {};
      }
    }
  }
  return {};
}

function loadDestinationsForMcp(stateDir, brand, brandProfile) {
  const cachePath = path.join(stateDir, 'destinations.json');
  let publicPool = STARTER_PUBLIC_DESTINATIONS;
  let usingStarterFallback = true;
  if (fs.existsSync(cachePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8')).destinations;
      if (Array.isArray(parsed) && parsed.length > 0) {
        publicPool = parsed;
        usingStarterFallback = false;
      }
    } catch {
      publicPool = STARTER_PUBLIC_DESTINATIONS;
    }
  }
  let brandPool = [];
  if (brand && VALID_SLUG_RE.test(brand)) {
    const bp = path.join(resolveSourcesDir(), `${brand}.json`);
    if (fs.existsSync(bp)) {
      try {
        brandPool = JSON.parse(fs.readFileSync(bp, 'utf8')).destinations || [];
      } catch {
        brandPool = [];
      }
    }
  }
  const usePublic = brandProfile ? brandProfile.use_public_pool !== false : true;
  return {
    pool: mergeDestinationPools(brandPool, publicPool, usePublic),
    usingStarterFallback,
  };
}

function loadTrackedForBrand(stateDir,brand,required=false) {
  if (!brand || !VALID_SLUG_RE.test(brand)) {
    if (required) throw Error('A configured brand is required.');
    return [];
  }
  const file=path.join(stateDir,'tracker-'+brand+'.json');
  if (!fs.existsSync(file)) {
    if (required) throw Error('No tracker for this brand. Totals are unknown.');
    return [];
  }
  let tracker;
  try {
    if (!fs.lstatSync(file).isFile()) throw Error('Unexpected tracker path');
    tracker=JSON.parse(fs.readFileSync(file,'utf8'));
  } catch {throw Error('Unreadable brand tracker. Totals are unknown.');}
  if (!Array.isArray(tracker?.records) || (Object.hasOwn(tracker,'count') && tracker.count!==tracker.records.length) || tracker.brand && tracker.brand!==brand ||
      tracker.records.some(r=>!r || typeof r!=='object' || r.brand && r.brand!==brand)) {
    throw Error('Invalid tracker or mismatched brand.');
  }
  return tracker.records;
}

function publicTarget(row) {
  const field=(v,fallback='unknown')=>typeof v==='string' && !v.includes('@') ? v.replace(/[\r\n|<>]/g,' ').slice(0,125).trim()||fallback:fallback;
  const clean=v=>{
    try {
      const u=new URL(v);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password || /@|%40/i.test(u.pathname)) return null;
      return u.origin+u.pathname;
    } catch {return null;}
  };
  return {
    name:field(row.name),type:field(row.type),website_url:clean(row.website_url),submission_url:clean(row.submission_url),
    domain_rating:row.domain_rating,datedRating:row._review.rating,pricing:field(row.pricing),
    linkState:field(row._audit_status),review:row._review,
  };
}

async function executeMcpTool(name, args, context = {}) {
  if (args !== undefined && (!args || typeof args !== 'object' || Array.isArray(args))) {
    throw new Error('Tool arguments must be a JSON object.');
  }
  const safeArgs = args || {};
  const stateDir = resolveStateDir(context.stateDir);
  const workspaceDir = context.workspaceDir || process.cwd();

  if (name === 'audit_seo_geo_url') {
    const target = safeArgs.target || safeArgs.url;
    if (!target || typeof target !== 'string') {
      throw new Error('Missing required string parameter "target" (URL or workspace HTML file path).');
    }
    const report = await auditTarget(target, { allowedRootDir: workspaceDir });
    let cardPath = null;
    const rawCardPath = safeArgs.card_output_path || safeArgs.card;
    if (rawCardPath && typeof rawCardPath === 'string') {
      cardPath = writeScorecardSvg(report, rawCardPath, { allowedRootDir: workspaceDir });
    }
    const textLines = [formatAuditReportText(report)];
    if (cardPath) {
      textLines.push(`[OK] Scorecard SVG saved to: ${cardPath}`);
    }
    const structured = {
      ...report,
      ...(cardPath ? { scorecardSvgPath: cardPath } : {}),
    };
    return {
      content: [{ type: 'text', text: textLines.join('\n') }],
      structuredContent: structured,
      isError: false,
    };
  }

  if (name === 'generate_seo_geo_fix_pack') {
    const target = safeArgs.target || safeArgs.url;
    if (!target || typeof target !== 'string') {
      throw new Error('Missing required string parameter "target" (URL or workspace HTML file path).');
    }
    const report = await auditTarget(target, { allowedRootDir: workspaceDir });
    const failing = report.checks.filter((c) => c.state==='fail');
    const snippets = failing.map((c) => ({
      id: c.id,
      number: c.number,
      label: c.label,
      value: c.value,
      fix: c.fix,
      ...buildCheckFixSnippet(c, report),
    }));
    const aiFixPrompt = buildAiFixPrompt(report);
    const markdown = buildFixPackMarkdown(report);
    let fixPackPath = null;
    const rawOut = safeArgs.fix_pack_output_path || safeArgs.output_path;
    if (rawOut && typeof rawOut === 'string') {
      fixPackPath = writeFixPackMarkdown(report, rawOut, { allowedRootDir: workspaceDir });
    }
    const textOut = fixPackPath ? `${markdown}\n[OK] Fix Pack saved to: ${fixPackPath}\n` : markdown;
    return {
      content: [{ type: 'text', text: textOut }],
      structuredContent: {
        target: report.displayTarget || report.target,
        score: report.verifiedScore,
        scoreStatus: report.scoreStatus,
        verifiedScore: report.verifiedScore,
        reviewGate: report.reviewGate,
        grade: report.scoreStatus==='measured' ? report.grade : null,
        failedCount: failing.length,
        aiFixPrompt,
        snippets,
        ...(fixPackPath ? { fixPackPath } : {}),
      },
      isError: false,
    };
  }

  if (name === 'generate_seo_geo_growth_plan') {
    const target = safeArgs.target || safeArgs.url;
    if (!target || typeof target !== 'string') {
      throw new Error('Missing required string parameter "target" (URL or workspace HTML file path).');
    }
    const report = await auditTarget(target, { allowedRootDir: workspaceDir });
    const businessGoal = typeof safeArgs.business_goal === 'string' ? safeArgs.business_goal : '';
    const targetAudience = typeof safeArgs.target_audience === 'string' ? safeArgs.target_audience : '';
    const lang = safeArgs.lang === 'zh' ? 'zh' : 'en';
    const cachedFeed = loadCachedOfficialUpdates(stateDir);
    const officialUpdates = cachedFeed?.updates || [];
    const markdown = buildAiGrowthPlanMarkdown(report, { businessGoal, targetAudience, lang, officialUpdates });
    let growthPlanPath = null;
    const rawOut = safeArgs.growth_plan_output_path || safeArgs.output_path;
    if (rawOut && typeof rawOut === 'string') {
      growthPlanPath = writeGrowthPlanMarkdown(report, rawOut, {
        allowedRootDir: workspaceDir,
        businessGoal,
        targetAudience,
        lang,
        officialUpdates,
      });
    }
    const textOut = growthPlanPath ? `${markdown}\n[OK] 30-Day Growth Plan saved to: ${growthPlanPath}\n` : markdown;
    return {
      content: [{ type: 'text', text: textOut }],
      structuredContent: {
        target: report.displayTarget || report.target,
        score: report.verifiedScore,
        scoreStatus: report.scoreStatus,
        verifiedScore: report.verifiedScore,
        reviewGate: report.reviewGate,
        grade: report.scoreStatus==='measured' ? report.grade : null,
        failedCount: report.failedCount,
        blockerFailedCount: report.blockerFailedCount,
        standardsVersion: report.standardsVersion,
        growthPlanMarkdown: markdown,
        ...(growthPlanPath ? { growthPlanPath } : {}),
      },
      isError: false,
    };
  }

  if (name === 'audit_full_site') {
    const target = safeArgs.target || safeArgs.url;
    if (!target || typeof target !== 'string') {
      throw new Error('Missing required string parameter "target" (domain or URL).');
    }
    const maxPages = Math.min(100, Math.max(1, Number(safeArgs.max_pages) || 20));
    const lang = safeArgs.lang === 'zh' ? 'zh' : 'en';
    const businessGoal = typeof safeArgs.business_goal === 'string' ? safeArgs.business_goal : '';
    const summary = await auditFullSite(target, { maxPages });
    const cachedFeed = loadCachedOfficialUpdates(stateDir);
    const officialUpdates = cachedFeed?.updates || [];
    const planMd = buildPlainLanguageSitePlan(summary, { lang, businessGoal, officialUpdates });

    let htmlReportPath = null;
    if (typeof safeArgs.html_report_path === 'string' && safeArgs.html_report_path.trim()) {
      htmlReportPath = writeSiteAuditHtmlReport(summary, safeArgs.html_report_path, {
        allowedRootDir: workspaceDir,
        lang,
        businessGoal,
        officialUpdates,
      });
    }
    let growthPlanPath = null;
    if (typeof safeArgs.growth_plan_output_path === 'string' && safeArgs.growth_plan_output_path.trim()) {
      growthPlanPath = writeSiteGrowthPlan(summary, safeArgs.growth_plan_output_path, {
        allowedRootDir: workspaceDir,
        lang,
        businessGoal,
        officialUpdates,
      });
    }

    const lines = [formatSiteAuditText(summary, { lang })];
    if (htmlReportPath) lines.push(`[OK] HTML dashboard saved to: ${htmlReportPath}`);
    if (growthPlanPath) lines.push(`[OK] 30-Day whole-site growth plan saved to: ${growthPlanPath}`);
    return {
      content: [{ type: 'text', text: lines.join('\n') }],
      structuredContent: {
        ...summary,
        growthPlanMarkdown: planMd,
        ...(htmlReportPath ? { htmlReportPath } : {}),
        ...(growthPlanPath ? { growthPlanPath } : {}),
      },
      isError: false,
    };
  }

  if (name === 'sync_official_seo_standards') {
    const synced = await syncOfficialStandards({ stateDir });
    const lines = [
      `Official Google & Microsoft SEO/GEO Standards Sync (${synced.standardsVersion})`,
      `Synced at: ${synced.syncedAt} | Fetched ${synced.updates.length} latest official update(s):`,
      '',
      ...synced.updates.map((u, idx) => `${idx + 1}. [${u.vendor} · ${u.publishedAt || 'recent'}] ${u.title} -> ${u.url}`),
    ];
    return {
      content: [{ type: 'text', text: lines.join('\n') }],
      structuredContent: synced,
      isError: false,
    };
  }

  if (name === 'find_whitehat_backlinks' || name==='read_backlink_evidence') {
    const brandsMap = resolveBrandsMap();
    let brand = null;
    let brandProfile = null;
    if (typeof safeArgs.brand === 'string' && safeArgs.brand.trim()) {
      const candidate = safeArgs.brand.trim();
      if (!VALID_SLUG_RE.test(candidate) || !Object.prototype.hasOwnProperty.call(brandsMap, candidate)) {
        throw new Error(`Unknown brand slug "${candidate}". Configured brands: ${Object.keys(brandsMap).join(', ') || '(none)'}`);
      }
      brand = candidate;
      brandProfile = brandsMap[candidate];
    }

    const trackedRecords = loadTrackedForBrand(stateDir, brand, name==='read_backlink_evidence');
    if (name==='read_backlink_evidence') {
      const summary=summarizeEvidence(brand,trackedRecords,readHistory(stateDir,brand));
      const {items,...stats}=summary;
      const groups=values=>{
        const counts=Object.create(null);
        for(const name of values) counts[name]=(counts[name]||0)+1;
        return counts;
      };
      stats.states=groups(items.map(i=>i.current));
      stats.retention=Object.fromEntries([7,30,90].map(day=>[day,groups(items.map(i=>i.retention[day]))]));
      return {content:[{type:'text',text:formatEvidence(summary)}],structuredContent:stats,isError:false};
    }
    const { pool, usingStarterFallback } = loadDestinationsForMcp(stateDir, brand, brandProfile);

    const minDr = safeArgs.min_dr !== undefined ? Number(safeArgs.min_dr) : (safeArgs.review_only===true || safeArgs.min_verified_dr!==undefined ? 0 : 50);
    if (!Number.isFinite(minDr) || minDr < 0 || minDr > 100) {
      throw new Error('Parameter "min_dr" must be a number between 0 and 100.');
    }
    if (['free_only','dofollow_only','review_only'].some(k=>k in safeArgs && typeof safeArgs[k]!=='boolean')) {
      throw Error('Use boolean values for evidence filters.');
    }
    const freeOnly = safeArgs.free_only !== undefined ? Boolean(safeArgs.free_only) : true;
    const dofollowOnly = safeArgs.dofollow_only !== undefined ? Boolean(safeArgs.dofollow_only) : false;
    const categories = typeof safeArgs.category === 'string'
      ? safeArgs.category.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const types = typeof safeArgs.type === 'string'
      ? safeArgs.type.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const limit = Math.min(50, Math.max(1, Number(safeArgs.limit) || 15));

    const matches = filterDestinations(pool, {
      brandProfile,
      trackedRecords,brand,auditMap:observationMap(stateDir,brand),
      reviewOnly:safeArgs.review_only===true,minVerifiedDr:safeArgs.min_verified_dr,
      minDr,
      freeOnly,
      dofollowOnly,
      categories,
      types,
      query: typeof safeArgs.query === 'string' ? safeArgs.query : '',
      limit,
    });

    const candidates=matches.map(publicTarget);
    const lines=[
      'Research candidates '+candidates.length+'. Directory ratings and terms are unverified labels. Confirm evidence manually.',
      '| Name | Decision | Listed DR | Dated DR | Pricing | Observed link | Source |',
      '|---|---|---|---|---|---|---|',
      ...candidates.map(m=>'| '+[m.name,m.review.decision,m.domain_rating??'unknown',m.datedRating??'unknown',m.pricing,m.linkState,m.submission_url||m.website_url||'unknown'].join(' | ')+' |'),
    ];
    return {
      content: [{ type: 'text', text: lines.join('\n') }],
      structuredContent: {
        count: matches.length,
        usingStarterFallback,
        targets: candidates,
      },
      isError: false,
    };
  }

  if (name === 'check_90d_page_lock') {
    const action = String(safeArgs.action || 'check').toLowerCase();

    if (action === 'list') {
      const locks = loadPageLocks(stateDir);
      const summary = listPageLocks(locks);
      return {
        content: [{ type: 'text', text: formatLocksSummaryText(summary) }],
        structuredContent: summary,
        isError: false,
      };
    }

    const url = typeof safeArgs.url === 'string' ? safeArgs.url.trim() : '';
    if (!url) {
      throw new Error('Missing required parameter "url" for check_90d_page_lock.');
    }

    if (action === 'check') {
      const locks = loadPageLocks(stateDir);
      const status = checkPageLock(locks, url);
      return {
        content: [{ type: 'text', text: `[${status.status}] ${status.recommendation}` }],
        structuredContent: status,
        isError: false,
      };
    }

    if (action === 'unlock') {
      const removed = withLocksTransaction(stateDir, (current) => {
        const res = removePageLock(current, url);
        return {
          nextLocks: res.removed ? res.locks : null,
          result: res.removed,
        };
      });
      return {
        content: [
          {
            type: 'text',
            text: removed ? `[OK] Removed cooldown lock for ${url}` : `[SKIP] No lock was active for ${url}`,
          },
        ],
        structuredContent: { action: 'unlock', url, removed },
        isError: false,
      };
    }

    if (action === 'lock') {
      const days = safeArgs.days !== undefined ? Number(safeArgs.days) : 90;
      const reason = typeof safeArgs.reason === 'string' ? safeArgs.reason : '90-day editorial observation cooldown';
      const force = safeArgs.force === true;

      const res = withLocksTransaction(stateDir, (current) => {
        const reg = registerPageLock(current, { url, days, reason, force });
        return {
          nextLocks: reg.created ? reg.locks : null,
          result: {
            created: reg.created,
            alreadyLocked: reg.alreadyLocked,
            daysRemaining: reg.daysRemaining,
            lock: reg.lock,
          },
        };
      });

      const msg = res.alreadyLocked
        ? `[HOLD] ${res.lock.url} is ALREADY LOCKED (${res.daysRemaining}d left until ${res.lock.expires_at.slice(0, 10)}).`
        : `[OK] Locked ${res.lock.url} for ${res.lock.days} days (until ${res.lock.expires_at.slice(0, 10)}).`;
      return {
        content: [{ type: 'text', text: msg }],
        structuredContent: res,
        isError: false,
      };
    }

    throw new Error(`Unsupported action "${action}". Expected check, lock, unlock, or list.`);
  }

  return null;
}

function isValidJsonRpcId(id) {
  if (id === null) return true;
  if (typeof id === 'string') return true;
  if (typeof id === 'number' && Number.isFinite(id)) return true;
  return false;
}

export async function handleMcpMessage(message, context = {}) {
  if (Array.isArray(message)) {
    if (message.length === 0) {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request: empty batch' },
      };
    }
    const responses = await Promise.all(message.map((item) => handleMcpMessage(item, context)));
    const nonNull = responses.filter((r) => r !== null);
    return nonNull.length > 0 ? nonNull : null;
  }

  if (!message || typeof message !== 'object') {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
    };
  }

  const hasId = Object.prototype.hasOwnProperty.call(message, 'id');
  if (hasId && !isValidJsonRpcId(message.id)) {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 id (must be string, number, or null)' },
    };
  }

  const safeId = hasId ? message.id : null;
  if (message.jsonrpc !== '2.0' || typeof message.method !== 'string' || !message.method.trim()) {
    return {
      jsonrpc: '2.0',
      id: safeId,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 envelope' },
    };
  }

  const { method, params } = message;
  if (params !== undefined && (typeof params !== 'object' || params === null)) {
    if (!hasId) return null;
    return {
      jsonrpc: '2.0',
      id: safeId,
      error: { code: -32602, message: 'Invalid params: must be an object or array' },
    };
  }

  if (!hasId) {
    if (method === 'notifications/initialized' && context.session) {
      context.session.initialized = true;
    }
    return null;
  }

  if (method === 'initialize') {
    const requestedVersion = String(params?.protocolVersion || '');
    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
      ? requestedVersion
      : LATEST_PROTOCOL_VERSION;
    if (context.session) {
      context.session.initialized = true;
    }
    return {
      jsonrpc: '2.0',
      id: safeId,
      result: {
        protocolVersion: negotiated,
        capabilities: {
          tools: {},
        },
        serverInfo: MCP_SERVER_INFO,
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id: safeId, result: {} };
  }

  if (context.requireInitialize && context.session && !context.session.initialized) {
    return {
      jsonrpc: '2.0',
      id: safeId,
      error: { code: -32002, message: 'Server not initialized: call initialize first' },
    };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id: safeId,
      result: { tools: MCP_TOOLS },
    };
  }

  if (method === 'resources/list') {
    return { jsonrpc: '2.0', id: safeId, result: { resources: [] } };
  }

  if (method === 'prompts/list') {
    return { jsonrpc: '2.0', id: safeId, result: { prompts: [] } };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const known = MCP_TOOLS.some((t) => t.name === toolName);
    if (!toolName || typeof toolName !== 'string' || !known) {
      return {
        jsonrpc: '2.0',
        id: safeId,
        error: { code: -32602, message: `Unknown tool: ${toolName || '(missing)'}` },
      };
    }
    try {
      const result = await executeMcpTool(toolName, params?.arguments, context);
      return { jsonrpc: '2.0', id: safeId, result };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id: safeId,
        result: {
          content: [{ type: 'text', text: `Error: ${err.message}` }],
          isError: true,
        },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id: safeId,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

/**
 * Starts the MCP server over standard newline-delimited JSON stdio transport.
 */
export function startMcpServer({
  input = process.stdin,
  output = process.stdout,
  context = {},
} = {}) {
  let buffer = Buffer.alloc(0);
  const session = { initialized: false };
  const sessionContext = {
    requireInitialize: true,
    ...context,
    session,
  };

  const writeResponse = (payload) => {
    if (payload === null || payload === undefined) return;
    output.write(`${JSON.stringify(payload)}\n`);
  };

  const dispatchLine = async (rawLine) => {
    let parsed;
    try {
      parsed = JSON.parse(rawLine);
    } catch {
      writeResponse({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' },
      });
      return;
    }
    const response = await handleMcpMessage(parsed, sessionContext);
    writeResponse(response);
  };

  const processBuffer = () => {
    while (buffer.length > 0) {
      const nlIdx = buffer.indexOf(0x0a);
      if (nlIdx === -1) {
        if (buffer.length > MAX_STDIO_LINE_BYTES) {
          buffer = Buffer.alloc(0);
          writeResponse({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32600, message: 'Message exceeded maximum stdio frame size' },
          });
        }
        break;
      }
      const lineStr = buffer.subarray(0, nlIdx).toString('utf8').trim();
      buffer = buffer.subarray(nlIdx + 1);
      if (!lineStr) continue;
      dispatchLine(lineStr);
    }
  };

  input.on('data', (chunk) => {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
    buffer = Buffer.concat([buffer, buf]);
    processBuffer();
  });

  return {
    close: () => {
      input.removeAllListeners('data');
    },
  };
}
