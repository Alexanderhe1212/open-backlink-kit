import { captureProblem, compareAnswers, publicReview, reviewFor } from './page-evidence.js';
/**
 * Open Backlink Kit v3.3 - Shared Pure Official Google & Microsoft SEO/GEO Core
 * Calibrated to Google Search Essentials, Google Mobile-First Indexing,
 * Microsoft Bing/Copilot Webmaster Guidelines, RFC 9309, and W3C WAI.
 * Zero dependencies, zero Node/Browser globals. Shared by CLI, MCP Server, and Chrome Extension.
 */
import {
  CHECK_STANDARDS,
  OFFICIAL_STANDARDS_VERIFIED_DATE,
  OFFICIAL_STANDARDS_VERSION,
} from './official-standards.js';

export const AI_AND_SEARCH_BOTS = [
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'PerplexityBot',
  'ClaudeBot',
];

export const SEARCH_ENGINE_BOTS = [
  'Googlebot',
  'Bingbot',
];

export const AI_SEARCH_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'Claude-SearchBot',
  'PerplexityBot',
];

export const AI_TRAINING_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
];

export const TTFB_AI_CLIFF_MS = 1800;

const SHARE_OR_AUTH_URL_PATTERNS = [
  /twitter\.com\/intent\//i,
  /x\.com\/intent\//i,
  /facebook\.com\/sharer/i,
  /linkedin\.com\/shareArticle/i,
  /linkedin\.com\/sharing\/share-offsite/i,
  /pinterest\.com\/pin\/create/i,
  /reddit\.com\/submit\?/i,
  /wa\.me\/\?text=/i,
  /t\.me\/share\/url/i,
  /\/(login|signin|sign-in|auth|oauth)(\/|\?|$)/i,
  /^https?:\/\/accounts\.google\.com\//i,
];

const RECOGNIZED_SCHEMA_TYPES = new Set([
  'faqpage',
  'product',
  'softwareapplication',
  'webapplication',
  'mobileapplication',
  'article',
  'newsarticle',
  'blogposting',
  'techarticle',
  'scholarlyarticle',
  'howto',
  'organization',
  'corporation',
  'localbusiness',
  'website',
  'webpage',
  'aboutpage',
  'contactpage',
  'collectionpage',
  'itemlist',
  'breadcrumblist',
  'service',
  'dataset',
  'course',
  'videoobject',
  'review',
]);

export function stripXmlIllegalChars(str) {
  if (!str) return '';
  // XML 1.0 valid chars: #x9 | #xA | #xD | [#x20-#xD7FF] | [#xE000-#xFFFD] | [#x10000-#x10FFFF]
  return String(str).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/g, '');
}

export function sanitizeUrlForDisplay(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '(inline-html)';
  const trimmed = stripXmlIllegalChars(rawUrl.trim());
  if (!/^https?:\/\//i.test(trimmed)) {
    return trimmed.split(/[?#]/)[0] || trimmed;
  }
  try {
    const u = new URL(trimmed);
    u.username = '';
    u.password = '';
    u.hash = '';
    if (u.search) {
      const keys = [...new Set([...u.searchParams.keys()])].filter(k=>/^(?:[a-zA-Z][\w.-]{0,39}|<[a-zA-Z]{1,16}>)$/.test(k));
      u.search = '';
      const queryHint = keys.length > 0 ? `?${keys.slice(0, 3).map((k) => `${k}=...`).join('&')}` : '';
      return `${u.origin}${u.pathname}${queryHint}`;
    }
    return `${u.origin}${u.pathname}`;
  } catch {
    return '(unverified URL)';
  }
}

function isValidXmlCodePoint(cp) {
  return (
    cp === 0x09 ||
    cp === 0x0a ||
    cp === 0x0d ||
    (cp >= 0x20 && cp <= 0xd7ff) ||
    (cp >= 0xe000 && cp <= 0xfffd) ||
    (cp >= 0x10000 && cp <= 0x10ffff)
  );
}

export function decodeHtmlEntities(input) {
  if (!input) return '';
  const decoded = String(input)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;|&mdash;/gi, '-')
    .replace(/&#x([0-9a-f]{1,6});/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return isValidXmlCodePoint(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d{1,7});/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return isValidXmlCodePoint(cp) ? String.fromCodePoint(cp) : '';
    });
  return stripXmlIllegalChars(decoded);
}

function isWideCodePoint(cp) {
  return (
    (cp >= 0x2e80 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xff01 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0xac00 && cp <= 0xd7af) ||
    (cp >= 0x3040 && cp <= 0x30ff)
  );
}

export function weightedCharLength(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  let total = 0;
  for (const ch of clean) {
    total += isWideCodePoint(ch.codePointAt(0) || 0) ? 2 : 1;
  }
  return total;
}

export function countWords(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 0;
  let cjkCount = 0;
  let nonCjk = '';
  for (const ch of clean) {
    if (isWideCodePoint(ch.codePointAt(0) || 0)) {
      cjkCount += 1;
      nonCjk += ' ';
    } else {
      nonCjk += ch;
    }
  }
  const matches = nonCjk.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return (matches ? matches.length : 0) + cjkCount;
}

export function parseAttributes(attrString) {
  const attrs = {};
  if (!attrString) return attrs;
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrString)) !== null) {
    const key = m[1].toLowerCase();
    const hasValue = m[2] !== undefined || m[3] !== undefined || m[4] !== undefined;
    const rawVal = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ''));
    attrs[key] = hasValue ? decodeHtmlEntities(rawVal) : '';
  }
  return attrs;
}

/**
 * Quote-aware HTML tag scanner so `>` inside attribute quotes (e.g. content="A > B")
 * never prematurely terminates tag parsing.
 */
export function scanStartTags(html, targetTagName) {
  const results = [];
  const src = String(html || '');
  const want = targetTagName ? targetTagName.toLowerCase() : null;
  let i = 0;
  const n = src.length;

  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt === -1 || lt + 1 >= n) break;
    const nextCh = src[lt + 1];
    if (nextCh === '/' || nextCh === '!' || nextCh === '?') {
      const gtSkip = src.indexOf('>', lt + 2);
      i = gtSkip === -1 ? n : gtSkip + 1;
      continue;
    }
    const nameMatch = src.slice(lt + 1, lt + 40).match(/^([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (!nameMatch) {
      i = lt + 1;
      continue;
    }
    const tagName = nameMatch[1].toLowerCase();
    let j = lt + 1 + tagName.length;
    let quote = null;
    while (j < n) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j++;
    }
    if (j >= n) break;
    if (!want || tagName === want) {
      const rawAttrs = src.slice(lt + 1 + tagName.length, j).replace(/\/\s*$/, '');
      results.push({
        tagName,
        attrs: parseAttributes(rawAttrs),
        start: lt,
        end: j + 1,
      });
    }
    i = j + 1;
  }
  return results;
}

function stripHiddenElements(html) {
  // Attribute tokens only. A class like "visually-hidden-mobile" is not an HTML hidden attribute.
  const input=String(html || '');
  const tag=/<(\/?)([\w:-]+)\b((?:[^"'>]|"[^"]*"|'[^']*')*)>/g;
  const voids=/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
  let m, hidden='', depth=0, start=0, out='';
  while ((m=tag.exec(input))) {
    const name=m[2].toLowerCase();
    if (hidden) {
      if (name===hidden) {
        depth+=m[1]?-1:1;
        if (!depth) {hidden='';start=tag.lastIndex;}
      }
      continue;
    }
    if (m[1] || !/hidden|style/i.test(m[3])) continue;
    const attrs=parseAttributes(m[3]);
    if (!Object.hasOwn(attrs,'hidden') && String(attrs['aria-hidden']).toLowerCase()!=='true' &&
        !/(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i.test(attrs.style||'')) continue;
    out+=input.slice(start,m.index)+' ';
    start=tag.lastIndex;
    if (!voids.test(name) && !/\/\s*$/.test(m[3])) {hidden=name;depth=1;}
  }
  return out+(hidden?'':input.slice(start));
}

export function stripHtmlToText(fragment) {
  if (!fragment) return '';
  const withoutHidden = stripHiddenElements(
    String(fragment)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' '),
  )
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|tr|td|th|h[1-6]|section|article|header|footer|blockquote)>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withoutHidden).replace(/\s+/g, ' ').trim();
}

function hasSchemaOrgContext(ctx) {
  if (!ctx) return false;
  if (typeof ctx === 'string') {
    return /^https?:\/\/(www\.)?schema\.org\/?$/i.test(ctx.trim());
  }
  if (Array.isArray(ctx)) {
    return ctx.some(hasSchemaOrgContext);
  }
  if (typeof ctx === 'object') {
    const vocab = ctx['@vocab'] || '';
    return typeof vocab === 'string' && /^https?:\/\/(www\.)?schema\.org\/?$/i.test(vocab.trim());
  }
  return false;
}

export function extractJsonLdSchemas(rawHtml) {
  const withoutComments = String(rawHtml || '').replace(/<!--[\s\S]*?-->/g, '');
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  const recognizedInSchemaOrg = [];
  const faqItems = [];
  let validBlocks = 0;
  let invalidBlocks = 0;
  let hasSchemaContext = false;
  let hasOrganization = false;
  let orgHasLogo = false;
  let orgHasSameAs = false;
  let orgSameAsCount = 0;

  const isValidHttpUrl = (val) => typeof val === 'string' && /^https?:\/\/.+/i.test(val.trim());

  const inspectOrgNode = (node) => {
    hasOrganization = true;
    const logo = node.logo;
    if (isValidHttpUrl(logo)) {
      orgHasLogo = true;
    } else if (logo && typeof logo === 'object' && (isValidHttpUrl(logo.url) || isValidHttpUrl(logo.contentUrl))) {
      orgHasLogo = true;
    }
    const sameAs = node.sameAs;
    if (isValidHttpUrl(sameAs)) {
      orgHasSameAs = true;
      orgSameAsCount = Math.max(orgSameAsCount, 1);
    } else if (Array.isArray(sameAs)) {
      const validUrls = sameAs.filter(isValidHttpUrl);
      if (validUrls.length > 0) {
        orgHasSameAs = true;
        orgSameAsCount = Math.max(orgSameAsCount, validUrls.length);
      }
    }
  };

  const walk = (node, inheritedSchemaCtx) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, inheritedSchemaCtx);
      return;
    }
    const localHasCtx = Object.prototype.hasOwnProperty.call(node, '@context')
      ? hasSchemaOrgContext(node['@context'])
      : inheritedSchemaCtx;
    if (localHasCtx) hasSchemaContext = true;

    if (localHasCtx && node['@type']) {
      const rawTypes = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      for (const t of rawTypes) {
        if (typeof t === 'string' && t.trim()) {
          const cleanType = t.trim().replace(/^https?:\/\/(www\.)?schema\.org\//i, '');
          const lowerType = cleanType.toLowerCase();
          if (lowerType==='faqpage') {
            const entries=Array.isArray(node.mainEntity)?node.mainEntity:[node.mainEntity];
            for (const entry of entries) faqItems.push(entry || null);
          }
          if (RECOGNIZED_SCHEMA_TYPES.has(lowerType)) {
            recognizedInSchemaOrg.push(cleanType);
          }
          if (lowerType === 'organization' || lowerType === 'corporation' || lowerType === 'localbusiness') {
            inspectOrgNode(node);
          }
        }
      }
    }

    if (Array.isArray(node['@graph'])) {
      for (const g of node['@graph']) walk(g, localHasCtx);
    }
    if (node.mainEntity) walk(node.mainEntity, localHasCtx);
    if (node.publisher) walk(node.publisher, localHasCtx);
    if (node.author) walk(node.author, localHasCtx);
  };

  let m;
  while ((m = scriptRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(m[1]);
    const typeAttr = String(attrs.type || '').toLowerCase().split(';')[0].trim();
    if (typeAttr !== 'application/ld+json') continue;
    const content = m[2].trim();
    if (!content) continue;
    try {
      const parsed = JSON.parse(content);
      validBlocks += 1;
      walk(parsed, false);
    } catch {
      invalidBlocks += 1;
    }
  }

  return {
    validBlocks,
    invalidBlocks,
    faqItems,
    hasSchemaContext,
    recognizedTypes: [...new Set(recognizedInSchemaOrg)],
    entity: {
      hasOrganization,
      orgHasLogo,
      orgHasSameAs,
      orgSameAsCount,
    },
  };
}

function matchRobotsPattern(pathAndQuery, pattern) {
  if (!pattern) return false;
  let regexStr = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') regexStr += '.*';
    else if (ch === '$' && i === pattern.length - 1) regexStr += '$';
    else regexStr += ch.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  try {
    return new RegExp(regexStr).test(pathAndQuery);
  } catch {
    return pathAndQuery.startsWith(pattern);
  }
}

export function evaluateRobotsTxtForBots(robotsTxt, targetPath = '/', bots = AI_AND_SEARCH_BOTS) {
  if (!robotsTxt || typeof robotsTxt !== 'string') {
    return { blockedBots: [], allowedBots: [...bots] };
  }
  const groups = [];
  let currentGroup = null;
  let seenRuleInGroup = false;

  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === 'user-agent') {
      if (!currentGroup || seenRuleInGroup) {
        currentGroup = { agents: [], rules: [] };
        groups.push(currentGroup);
        seenRuleInGroup = false;
      }
      if (value) {
        // Normalize trailing wildcard like `Googlebot*` -> `googlebot` (unless `*` itself)
        const token = value === '*' ? '*' : value.toLowerCase().replace(/\*+$/, '').trim();
        if (token) currentGroup.agents.push(token);
      }
    } else if ((field === 'allow' || field === 'disallow') && currentGroup) {
      seenRuleInGroup = true;
      currentGroup.rules.push({ type: field, pattern: value });
    }
  }

  const blockedBots = [];
  const allowedBots = [];
  const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;

  for (const bot of bots) {
    const botLower = bot.toLowerCase();
    const specificGroups = groups.filter((g) =>
      g.agents.some((a) => a !== '*' && (a === botLower || botLower.startsWith(a))),
    );
    const applicableGroups = specificGroups.length > 0
      ? specificGroups
      : groups.filter((g) => g.agents.includes('*'));

    const rules = applicableGroups.flatMap((g) => g.rules);
    let bestRule = null;
    let bestLen = -1;

    for (const rule of rules) {
      if (!rule.pattern) continue;
      if (matchRobotsPattern(normalizedPath, rule.pattern)) {
        const len = rule.pattern.length;
        if (len > bestLen || (len === bestLen && rule.type === 'allow')) {
          bestRule = rule;
          bestLen = len;
        }
      }
    }

    if (bestRule && bestRule.type === 'disallow') blockedBots.push(bot);
    else allowedBots.push(bot);
  }

  return { blockedBots, allowedBots };
}

export function evaluateXRobotsTagHeader(xRobotsTag, bots = AI_AND_SEARCH_BOTS) {
  if (!xRobotsTag || typeof xRobotsTag !== 'string') return [];
  const botSet = new Set(bots.map((b) => b.toLowerCase()));
  const hits = [];
  // X-Robots-Tag can have comma-separated directives or `botname: directive1, directive2`
  // Split segments by newline or semicolon, and inspect `agent: rules` prefixes
  const segments = xRobotsTag.split(/[\r\n;]+/).map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    const colonIdx = seg.indexOf(':');
    if (colonIdx !== -1) {
      const agent = seg.slice(0, colonIdx).trim().toLowerCase();
      const rest = seg.slice(colonIdx + 1).toLowerCase();
      if ((agent === 'all' || agent === '*' || botSet.has(agent)) && /\b(noindex|none)\b/.test(rest)) {
        hits.push(`x-robots-tag(${agent}):noindex`);
      }
    } else if (/\b(noindex|none)\b/i.test(seg)) {
      hits.push('x-robots-tag:noindex');
    }
  }
  return hits;
}

export function evaluateAiBotAccess(robotsTxt, targetPath = '/') {
  const searchEval = evaluateRobotsTxtForBots(robotsTxt, targetPath, SEARCH_ENGINE_BOTS);
  const aiSearchEval = evaluateRobotsTxtForBots(robotsTxt, targetPath, AI_SEARCH_BOTS);
  const aiTrainingEval = evaluateRobotsTxtForBots(robotsTxt, targetPath, AI_TRAINING_BOTS);
  return {
    searchEngines: {
      blocked: searchEval.blockedBots,
      allowed: searchEval.allowedBots,
    },
    aiSearch: {
      blocked: aiSearchEval.blockedBots,
      allowed: aiSearchEval.allowedBots,
    },
    aiTraining: {
      blocked: aiTrainingEval.blockedBots,
      allowed: aiTrainingEval.allowedBots,
      infoOnly: true,
    },
  };
}

export function detectCloudflareEmailObfuscation(rawHtml) {
  const src = String(rawHtml || '');
  const linkMatches = src.match(/\/cdn-cgi\/l\/email-protection(?:[#?"'\s>]|$)/gi) || [];
  const placeholderMatches = src.match(/\[email(?:\s|&#160;|&nbsp;)+protected\]/gi) || [];
  const detected = linkMatches.length > 0 || placeholderMatches.length > 0;
  return {
    detected,
    linkCount: linkMatches.length,
    placeholderCount: placeholderMatches.length,
  };
}

export function extractSnippetControls(allMetas = [], xRobotsTag = '', rawHtml = '') {
  const directives = new Set();
  for (const m of allMetas) {
    const name = String(m.name || '').toLowerCase();
    if (!['robots', 'googlebot', 'bingbot', 'oai-searchbot', 'perplexitybot', 'chatgpt-user', 'claude-searchbot'].includes(name)) {
      continue;
    }
    const content = String(m.content || '').toLowerCase();
    if (/\bnosnippet\b/.test(content)) directives.add(`${name}:nosnippet`);
    if (/\bmax-snippet\s*:\s*0\b/.test(content)) directives.add(`${name}:max-snippet:0`);
    if (/\bnoarchive\b/.test(content)) directives.add(`${name}:noarchive`);
  }
  const headerLower = String(xRobotsTag || '').toLowerCase();
  if (/\bnosnippet\b/.test(headerLower)) directives.add('x-robots-tag:nosnippet');
  if (/\bmax-snippet\s*:\s*0\b/.test(headerLower)) directives.add('x-robots-tag:max-snippet:0');
  if (/\bnoarchive\b/.test(headerLower)) directives.add('x-robots-tag:noarchive');

  const dataNosnippetMatches = String(rawHtml || '').match(/\bdata-nosnippet\b/gi) || [];
  const directiveList = [...directives];
  return {
    hasNosnippet: directiveList.some((d) => d.endsWith(':nosnippet')),
    hasMaxSnippetZero: directiveList.some((d) => d.endsWith(':max-snippet:0')),
    hasNoarchive: directiveList.some((d) => d.endsWith(':noarchive')),
    dataNosnippetCount: dataNosnippetMatches.length,
    directives: directiveList,
  };
}

export function extractHreflangSignals(headHtml = '', url = '', canonicalHref = '') {
  const links = scanStartTags(headHtml, 'link')
    .map((t) => t.attrs)
    .filter((a) => String(a.rel || '').toLowerCase().split(/\s+/).includes('alternate') && a.hreflang);

  const count = links.length;
  if (count === 0) {
    return {
      count: 0,
      hasHreflang: false,
      hasXDefault: false,
      hasInvalidCodes: false,
      hasRelativeHrefs: false,
      hasSelfReference: true,
      consistent: true,
      issues: [],
    };
  }

  const bcp47Re = /^(x-default|[a-z]{2,3}(?:-[a-z0-9]{2,8})*)$/i;
  let hasXDefault = false;
  let hasInvalidCodes = false;
  let hasRelativeHrefs = false;
  let hasSelfReference = false;
  const pageKey = normalizeComparablePageUrl(canonicalHref || url);

  for (const l of links) {
    const code = String(l.hreflang || '').trim();
    const href = String(l.href || '').trim();
    if (code.toLowerCase() === 'x-default') hasXDefault = true;
    if (!bcp47Re.test(code)) hasInvalidCodes = true;
    if (!/^https?:\/\/.+/i.test(href)) hasRelativeHrefs = true;
    if (pageKey && /^https?:\/\/.+/i.test(href) && normalizeComparablePageUrl(href) === pageKey) {
      hasSelfReference = true;
    }
  }
  if (!pageKey) hasSelfReference = true;

  const issues = [];
  if (hasInvalidCodes) issues.push('invalid hreflang language/region code');
  if (hasRelativeHrefs) issues.push('relative hreflang URL (must be absolute https://)');
  if (!hasSelfReference) issues.push('missing self-referencing hreflang entry');
  if (count >= 2 && !hasXDefault) issues.push('missing x-default fallback');

  return {
    count,
    hasHreflang: true,
    hasXDefault,
    hasInvalidCodes,
    hasRelativeHrefs,
    hasSelfReference,
    consistent: issues.length === 0,
    issues,
  };
}

export function evaluateTtfbSignal(ttfbMs) {
  const valid = ttfbMs !== null && ttfbMs !== undefined && Number.isFinite(Number(ttfbMs)) && Number(ttfbMs) >= 0;
  if (!valid) {
    return {
      ms: null,
      measured: false,
      overAiCliff: false,
      thresholdMs: TTFB_AI_CLIFF_MS,
      status: 'unmeasured',
    };
  }
  const ms = Math.round(Number(ttfbMs));
  const overAiCliff = ms >= TTFB_AI_CLIFF_MS;
  const status = overAiCliff ? 'cliff' : (ms >= 800 ? 'warn' : 'fast');
  return {
    ms,
    measured: true,
    overAiCliff,
    thresholdMs: TTFB_AI_CLIFF_MS,
    status,
  };
}

function scoreToGrade(val) {
  return val >= 95 ? 'A+' : (val >= 85 ? 'A' : (val >= 70 ? 'B' : (val >= 50 ? 'C' : 'D')));
}

export function buildPrioritizedJobs(report) {
  if (!report || typeof report !== 'object') return [];
  const rawJobs = [];
  const pageUrl = report.displayTarget || report.target || '(page)';
  const checkById = new Map((report.checks || []).map((c) => [c.id, c]));

  const related = {
    http_access:['http_status'], ai_search_bots_blocked:['ai_crawler_robots'],
    csr_rendering_gap:['static_word_count'], snippet_restrictions:['ai_crawler_robots'],
    canonical_hreflang:['canonical_tag'], schema_entity_consistency:['schema_json_ld'],
    mobile_viewport:['mobile_viewport'],
  };
  const addJob = ({ key, checkIds=related[key] || [], title, severity, owner, impact, reach, effort, evidence, steps, doneWhen, affectedUrls }) => {
    const safeEffort = Math.max(1, Number(effort) || 1);
    const priorityScore = Math.round((((Number(impact) || 1) * (Number(reach) || 1)) / safeEffort) * 10) / 10;
    rawJobs.push({
      key, checkIds,
      title,
      severity,
      owner,
      impact,
      reach,
      effort: safeEffort,
      priorityScore,
      evidence,
      affectedUrls: affectedUrls && affectedUrls.length ? affectedUrls : [pageUrl],
      steps,
      doneWhen,
    });
  };

  // 1. HTTP Access / Reachability
  const httpCheck = checkById.get('http_status');
  if (httpCheck && !httpCheck.passed) {
    addJob({
      key: 'http_access',
      title: 'Restore HTTP 200 HTML response for crawlers',
      severity: 'critical',
      owner: 'DevOps / CDN',
      impact: 10,
      reach: 10,
      effort: 2,
      evidence: `Observed ${httpCheck.value} on ${pageUrl}.`,
      steps: [
        'Inspect origin server logs and CDN/WAF rules blocking unauthenticated crawler requests.',
        'Ensure the canonical URL returns HTTP 200 OK with Content-Type: text/html; charset=utf-8.',
      ],
      doneWhen: 'Unauthenticated curl/fetch to the URL returns HTTP 200 text/html.',
    });
  }

  // 2. AI Search Bot & Search Engine Blocking (separated from training bots)
  const botAccess = report.aiBotAccess;
  const robotsCheck = checkById.get('ai_crawler_robots');
  const blockedSearch = botAccess?.searchEngines?.blocked || [];
  const blockedAiSearch = botAccess?.aiSearch?.blocked || [];
  const hasMetaNoindex = robotsCheck && !robotsCheck.passed && /noindex/i.test(String(robotsCheck.value || ''));
  if (hasMetaNoindex || blockedSearch.length > 0 || blockedAiSearch.length > 0) {
    const blockedList = [...blockedSearch, ...blockedAiSearch];
    addJob({
      key: 'ai_search_bots_blocked',
      title: 'Review intended search and AI retrieval policies',
      severity: 'critical',
      owner: 'Engineering / SEO',
      impact: 10,
      reach: 9,
      effort: 1,
      evidence: hasMetaNoindex
        ? `Page has noindex directive (${robotsCheck.value}).`
        : `robots.txt blocks retrieval bots: ${blockedList.join(', ')}.`,
      steps: [
        'Check whether this URL is intended to be public and indexed.',
        'Confirm crawler-specific policy with the site owner. Preserve intentional restrictions.',
        'Verify the public robots and page headers for this path.',
      ],
      doneWhen: 'The observed rules match the access and indexing policy approved for this URL.',
    });
  }

  // 3. Raw HTML vs Rendered DOM Parity / CSR Starvation
  const wordsCheck = checkById.get('static_word_count');
  const parity = report.parity;
  if ((parity && parity.csrStarvation) || (wordsCheck && !wordsCheck.passed)) {
    const evParts = [];
    if (parity && parity.available) {
      evParts.push(`Raw HTML has ${parity.rawWords} words vs ${parity.domWords} rendered DOM words (${parity.wordParityPct}% parity)`);
      if (parity.h1?.missingInRaw) evParts.push('H1 missing in raw HTML');
      if (parity.canonical?.missingInRaw) evParts.push('canonical missing in raw HTML');
      if (parity.jsonLd?.missingInRaw) evParts.push('JSON-LD missing in raw HTML');
    } else {
      evParts.push(`Static HTML word count is ${report.staticWords} (target >= 300 words without JS)`);
    }
    addJob({
      key: 'csr_rendering_gap',
      title: 'Compare the primary answer before and after JavaScript',
      severity: 'critical',
      owner: 'Engineering',
      impact: 9,
      reach: 9,
      effort: 4,
      evidence: `${evParts.join('; ')}.`,
      steps: [
        'Check whether the initial HTML contains all the facts needed for this task. Avoid padding the text.',
        'Avoid hydrating critical headings, product specs, or schema blocks exclusively on client-side mount.',
      ],
      doneWhen: 'The main answer and necessary constraints are understandable in the source and the rendered page.',
    });
  }

  // 4. TTFB >= 1800ms AI Retrieval Cliff
  const ttfb = report.edgeSignals?.ttfb;
  if (ttfb && ttfb.overAiCliff) {
    addJob({
      key: 'ttfb_ai_cliff',
      title: 'Repeat the first-byte measurement under comparable conditions',
      severity: 'high',
      owner: 'DevOps / CDN',
      impact: 8,
      reach: 9,
      effort: 3,
      evidence: `Observed ${ttfb.ms} ms. The ${ttfb.thresholdMs} ms review threshold is a toolkit heuristic.`,
      steps: [
        'Repeat on comparable routes and networks. Exclude private or personalized responses from shared caching.',
        'Optimize slow origin database queries, cold-start serverless functions, or blocking middleware.',
        'Ensure gzip/brotli compression and HTTP/2 or HTTP/3 are active at the edge.',
      ],
      doneWhen: 'Record median first-byte time and range over equivalent requests before and after a change.',
    });
  }

  // 5. Cloudflare Email Obfuscation Pitfall
  const cfEmail = report.edgeSignals?.cloudflareEmailObfuscation;
  if (cfEmail && cfEmail.detected) {
    addJob({
      key: 'cloudflare_email_obfuscation',
      title: 'Check the contact path with email protection enabled',
      severity: 'high',
      owner: 'DevOps / CDN',
      impact: 7,
      reach: 8,
      effort: 1,
      evidence: `Detected ${cfEmail.linkCount} /cdn-cgi/l/email-protection link(s) and ${cfEmail.placeholderCount} [email protected] token(s) in raw HTML.`,
      steps: [
        'Preserve obfuscation. Inspect the public link text and destination with scripts enabled and disabled.',
        'If needed, add a route to the approved contact form. Keep private addresses hidden.',
      ],
      doneWhen: 'A visitor can locate the intended contact path without exposing a private address.',
    });
  }

  // 6. Snippet & Archive Restrictions
  const snip = report.edgeSignals?.snippetControls;
  if (snip && (snip.hasNosnippet || snip.hasMaxSnippetZero || snip.hasNoarchive || snip.dataNosnippetCount > 0)) {
    const flags = [...snip.directives, ...(snip.dataNosnippetCount > 0 ? [`data-nosnippet(${snip.dataNosnippetCount})`] : [])];
    addJob({
      key: 'snippet_restrictions',
      title: 'Confirm snippet controls match the page policy',
      severity: snip.hasNosnippet || snip.hasMaxSnippetZero ? 'high' : 'medium',
      owner: 'Engineering / SEO',
      impact: snip.hasNosnippet || snip.hasMaxSnippetZero ? 9 : 6,
      reach: 7,
      effort: 1,
      evidence: `Detected snippet restriction(s): ${flags.join(', ')}.`,
      steps: [
        'Compare meta, headers and data-nosnippet with the approved policy.',
        'Keep intentional exclusions and private information protected.',
      ],
      doneWhen: 'The owner can verify the intended preview restrictions on this URL.',
    });
  }

  // 7. Canonical & Hreflang Consistency
  const canonCheck = checkById.get('canonical_tag');
  const hreflang = report.hreflang;
  if ((canonCheck && !canonCheck.passed) || (hreflang && !hreflang.consistent)) {
    const parts = [];
    if (canonCheck && !canonCheck.passed) parts.push(`Canonical: ${canonCheck.value}`);
    if (hreflang && !hreflang.consistent) parts.push(`Hreflang: ${hreflang.issues.join(', ')}`);
    addJob({
      key: 'canonical_hreflang',
      title: 'Fix canonical tag and hreflang consistency in <head>',
      severity: 'high',
      owner: 'Engineering / SEO',
      impact: 8,
      reach: 8,
      effort: 2,
      evidence: `${parts.join('; ')}.`,
      steps: [
        ...(canonCheck && !canonCheck.passed ? ['Place exactly one self-referencing absolute <link rel="canonical" href="https://..."> inside <head>.'] : []),
        ...(hreflang && !hreflang.consistent ? ['Ensure every <link rel="alternate" hreflang="..."> uses valid BCP-47 codes, absolute https:// URLs, includes a self-referencing entry, and declares x-default.'] : []),
      ],
      doneWhen: 'Single absolute canonical in <head> and 100% consistent hreflang declarations (or none for single-locale sites).',
    });
  }

  // 8. Schema.org & Organization Entity Consistency (logo + sameAs)
  const schemaCheck = checkById.get('schema_json_ld');
  const entity = report.entity;
  const entityIncomplete = entity && entity.hasOrganization && (!entity.orgHasLogo || !entity.orgHasSameAs);
  if ((schemaCheck && !schemaCheck.passed) || entityIncomplete) {
    const missingEntity = [];
    if (entityIncomplete && !entity.orgHasLogo) missingEntity.push('Organization.logo');
    if (entityIncomplete && !entity.orgHasSameAs) missingEntity.push('Organization.sameAs');
    addJob({
      key: 'schema_entity_consistency',
      title: 'Review structured data and visible facts',
      severity: schemaCheck && !schemaCheck.passed ? 'high' : 'medium',
      owner: 'Engineering / SEO',
      impact: 8,
      reach: 7,
      effort: 2,
      evidence: schemaCheck && !schemaCheck.passed
        ? `JSON-LD status: ${schemaCheck.value}.`
        : `Organization JSON-LD is missing ${missingEntity.join(' and ')}.`,
      steps: [
        'Embed valid <script type="application/ld+json"> with "@context": "https://schema.org" and an accurate page "@type".',
        'Include identity or profile links only when verified and relevant.',
      ],
      doneWhen: 'Relevant JSON-LD parses and its claims match visible evidence.',
    });
  }

  // 9. Core On-Page Metadata & H1
  const metaFailures = ['title_length', 'meta_description', 'single_h1']
    .map((id) => checkById.get(id))
    .filter((c) => c && !c.passed);
  if (metaFailures.length > 0) {
    addJob({
      key: 'indexing_metadata',
      checkIds: metaFailures.map(c=>c.id),
      title: 'Review '+ metaFailures.map(c=>c.label).join(', '),
      severity: 'medium',
      owner: 'SEO / Content',
      impact: 7,
      reach: 8,
      effort: 2,
      evidence: metaFailures.map((c) => `${c.label}: ${c.value}`).join('; '),
      steps: metaFailures.map(c => c.review?.change || c.fix),
      doneWhen: metaFailures.map(c=>c.review?.retest || c.label).join(' '),
    });
  }

  // 10. GEO Answer-First Intro & Semantic Table Structure
  const geoFailures = ['answer_first_intro', 'semantic_table']
    .map((id) => checkById.get(id))
    .filter((c) => c && !c.passed);
  if (geoFailures.length > 0) {
    addJob({
      key: 'geo_answer_structure',
      checkIds: geoFailures.map(c=>c.id),
      title: 'Review '+ geoFailures.map(c=>c.label).join(', '),
      severity: 'medium',
      owner: 'SEO / Content',
      impact: 7,
      reach: 7,
      effort: 2,
      evidence: geoFailures.map((c) => `${c.label}: ${c.value}`).join('; '),
      steps: geoFailures.map(c => c.review?.change || c.fix),
      doneWhen: geoFailures.map(c=>c.review?.retest || c.label).join(' '),
    });
  }

  // 11. Mobile Viewport
  const vpCheck = checkById.get('mobile_viewport');
  if (vpCheck && !vpCheck.passed) {
    addJob({
      key: 'mobile_viewport',
      title: 'Add responsive mobile-first viewport meta tag',
      severity: 'high',
      owner: 'Engineering',
      impact: 8,
      reach: 9,
      effort: 1,
      evidence: `Viewport meta status: ${vpCheck.value}.`,
      steps: ['Add <meta name="viewport" content="width=device-width, initial-scale=1"> inside <head>.'],
      doneWhen: '<meta name="viewport" content="width=device-width, initial-scale=1"> is present in raw HTML <head>.',
    });
  }

  // 12. Internal/External Citations & Image Alt Coverage
  const mediaFailures = ['citations_links', 'image_alt_coverage']
    .map((id) => checkById.get(id))
    .filter((c) => c && !c.passed);
  if (mediaFailures.length > 0) {
    addJob({
      key: 'links_and_media',
      checkIds: mediaFailures.map(c=>c.id),
      title: 'Review '+ mediaFailures.map(c=>c.label).join(', '),
      severity: 'low',
      owner: 'SEO / Content',
      impact: 5,
      reach: 6,
      effort: 2,
      evidence: mediaFailures.map((c) => `${c.label}: ${c.value}`).join('; '),
      steps: mediaFailures.map(c => c.review?.change || c.fix),
      doneWhen: mediaFailures.map(c=>c.review?.retest || c.label).join(' '),
    });
  }

  rawJobs.sort((a, b) => b.priorityScore - a.priorityScore || b.impact - a.impact);
  return rawJobs.map((job, idx) => ({
    id: `J${String(idx + 1).padStart(2, '0')}`,
    ...job,
  }));
}

function normalizeHostSimple(rawUrl) {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeComparablePageUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const p = u.pathname.replace(/\/+$/, '') || '/';
    return `${host}${p}${u.search}`;
  } catch {
    return '';
  }
}

function classifyBodyLinks(bodyHtml, baseUrl) {
  const baseHost = baseUrl ? normalizeHostSimple(baseUrl) : '';
  const selfKey = baseUrl ? normalizeComparablePageUrl(baseUrl) : '';
  const aTags = scanStartTags(bodyHtml, 'a');
  let internalCount = 0;
  let externalCount = 0;

  for (const tag of aTags) {
    const href = String(tag.attrs.href || '').trim();
    if (!href || href.startsWith('#') || /^(javascript|mailto|tel|data|blob):/i.test(href)) continue;
    if (SHARE_OR_AUTH_URL_PATTERNS.some((re) => re.test(href))) continue;

    if (/^https?:\/\//i.test(href) || href.startsWith('//')) {
      const fullUrl = href.startsWith('//') ? `https:${href}` : href;
      if (SHARE_OR_AUTH_URL_PATTERNS.some((re) => re.test(fullUrl))) continue;
      if (selfKey && normalizeComparablePageUrl(fullUrl) === selfKey) continue;
      const linkHost = normalizeHostSimple(fullUrl);
      if (!linkHost) continue;
      const sameSite =
        baseHost &&
        (linkHost === baseHost ||
          linkHost.endsWith(`.${baseHost}`) ||
          baseHost.endsWith(`.${linkHost}`));
      if (sameSite) internalCount += 1;
      else externalCount += 1;
    } else {
      if (baseUrl) {
        try {
          const resolved = new URL(href, baseUrl).href;
          if (selfKey && normalizeComparablePageUrl(resolved) === selfKey) continue;
        } catch {
          // keep relative link
        }
      }
      internalCount += 1;
    }
  }

  return { internalCount, externalCount };
}

function findAnswerFirstParagraph(bodyHtml) {
  // Scope to <main> or <article> when present, and strip <footer>/<nav>/<aside>
  const mainMatch = bodyHtml.match(/<(main|article)\b[^>]*>([\s\S]*?)<\/\1>/i);
  const scoped = (mainMatch ? mainMatch[2] : bodyHtml).replace(
    /<(footer|nav|aside)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ' ',
  );
  const h1Match = /<h1\b[^>]*>[\s\S]*?<\/h1>/i.exec(scoped);
  if (!h1Match) {
    return { foundH1: false, words: 0 };
  }
  const afterH1 = scoped.slice(h1Match.index + h1Match[0].length);
  // Match <p> closed either by </p> or by the next block-level tag (HTML5 optional </p>)
  const pRe = /<p\b[^>]*>([\s\S]*?)(?=<\/p>|<p\b|<h[1-6]\b|<div\b|<table\b|<ul\b|<ol\b|<section\b|<article\b|<blockquote\b|$)/gi;
  let firstNonEmptyWords = 0;
  let m;
  while ((m = pRe.exec(afterH1)) !== null) {
    const txt = stripHtmlToText(m[1]);
    if (!txt) continue;
    const words = countWords(txt);
    if (words === 0) continue;
    if (!firstNonEmptyWords) firstNonEmptyWords = words;
    if (words >= 8) {
      return { foundH1: true, words };
    }
  }
  return { foundH1: true, words: firstNonEmptyWords };
}

export function evaluateSeoGeoCore({
  html = '',
  url = '',
  status = 200,
  reachable = true,
  isLocalFile = false,
  contentType = 'text/html',
  robotsTxt = '',
  robotsTxtStatus = 200,
  xRobotsTag = '',
  rawFetchFailed = false,
  truncated = false,
  captureReason = null,
  domStats = null,
  ttfbMs = null,
  auditedAt = new Date().toISOString(),
} = {}) {
  const reason = captureProblem({
    html:String(html || ''),status,reachable,contentType,rawFetchFailed,truncated,captureReason,
  });
  rawFetchFailed = Boolean(reason);
  const rawHtml = reason ? '' : String(html || '');
  if (reason) {domStats=null; robotsTxt=''; xRobotsTag='';}
  const noComments = rawHtml.replace(/<!--[\s\S]*?-->/g, ' ');
  const noScriptsStyles = noComments.replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  const headMatch = noScriptsStyles.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch ? headMatch[1] : noScriptsStyles.replace(/<body\b[^>]*>[\s\S]*?<\/body>/gi, ' ');
  const bodyMatch = noScriptsStyles.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : noScriptsStyles.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ');

  // 1. HTTP 200 / Reachable HTML (10 pts)
  const isHtmlMime = !contentType || /\b(text\/html|application\/xhtml\+xml)\b/i.test(contentType);
  const httpPassed =
    !rawFetchFailed &&
    Boolean(reachable) &&
    status >= 200 &&
    status < 300 &&
    isHtmlMime &&
    rawHtml.trim().length > 0;
  let statusLabel = isLocalFile
    ? (httpPassed ? 'Local HTML OK' : 'Unreadable file')
    : (rawFetchFailed ? 'Raw fetch failed' : (reachable ? (isHtmlMime ? `HTTP ${status}` : 'Non-HTML MIME') : 'Unreachable'));

  // 2. <title> length 30-60 weighted chars (8 pts)
  const titleMatch = headHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || noScriptsStyles.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? stripHtmlToText(titleMatch[1]) : '';
  const titleLen = weightedCharLength(titleText);
  const titlePassed = !rawFetchFailed && titleLen >= 30 && titleLen <= 60;
  let titleFix = 'OK';
  if (rawFetchFailed) {
    titleFix = 'Verify <title> over an HTTP(S) page response (raw server HTML could not be fetched).';
  } else if (!titleText) {
    titleFix = 'Add a descriptive <title> tag between 30 and 60 weighted characters.';
  } else if (titleLen < 30) {
    titleFix = `Expand <title> from ${titleLen} to 30-60 weighted chars with primary topic and brand.`;
  } else if (titleLen > 60) {
    titleFix = `Trim <title> from ${titleLen} to 30-60 weighted chars to prevent SERP truncation.`;
  }

  // 3. Single descriptive <h1> (8 pts)
  const visibleBodyHtml = stripHiddenElements(bodyHtml);
  const h1Matches = [...visibleBodyHtml.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Texts = h1Matches.map((m) => stripHtmlToText(m[1])).filter(Boolean);
  const h1Count = h1Matches.length;
  const primaryH1 = h1Texts[0] || '';
  const primaryH1Len = weightedCharLength(primaryH1);
  const h1Passed = !rawFetchFailed && h1Count === 1 && primaryH1Len >= 10;
  let h1Fix = 'OK';
  if (rawFetchFailed) {
    h1Fix = 'Raw server HTML fetch failed; verify static <h1> directly via HTTP.';
  } else if (h1Count === 0) {
    h1Fix = domStats && domStats.domH1Count > 0
      ? '<h1> only exists in client JS DOM. Server-render a single descriptive <h1> in static HTML.'
      : 'Add exactly one descriptive <h1> tag (>=10 chars) matching page search intent.';
  } else if (h1Count > 1) {
    h1Fix = `Demote ${h1Count - 1} extra <h1> tag(s) to <h2> so the page has a single primary <h1>.`;
  } else if (primaryH1Len < 10) {
    h1Fix = `Make <h1> more descriptive (currently ${primaryH1Len} weighted chars; aim for >=10).`;
  }

  // 4. Meta description 70-160 chars (8 pts) - quote-aware tag scanning!
  const headMetas = scanStartTags(headHtml, 'meta').map((t) => t.attrs);
  const descMeta = headMetas.find((a) => String(a.name || '').toLowerCase() === 'description');
  const metaDesc = descMeta ? String(descMeta.content || '').replace(/\s+/g, ' ').trim() : '';
  const metaDescLen = weightedCharLength(metaDesc);
  const metaDescPassed = !rawFetchFailed && metaDescLen >= 70 && metaDescLen <= 160;
  let metaDescFix = 'OK';
  if (rawFetchFailed) {
    metaDescFix = 'Raw server HTML fetch failed; verify <meta name="description"> over HTTP.';
  } else if (!metaDesc) {
    metaDescFix = 'Add <meta name="description" content="..."> summarizing value in 70-160 characters.';
  } else if (metaDescLen < 70) {
    metaDescFix = `Expand meta description from ${metaDescLen} to 70-160 weighted chars.`;
  } else if (metaDescLen > 160) {
    metaDescFix = `Shorten meta description from ${metaDescLen} to 70-160 weighted chars.`;
  }

  // 5. Canonical tag present in <head> (single, absolute https?://) (8 pts)
  const headCanonicals = scanStartTags(headHtml, 'link')
    .map((t) => t.attrs)
    .filter((a) => String(a.rel || '').toLowerCase().split(/\s+/).includes('canonical'));
  const bodyCanonicals = headMatch
    ? scanStartTags(bodyHtml, 'link')
        .map((t) => t.attrs)
        .filter((a) => String(a.rel || '').toLowerCase().split(/\s+/).includes('canonical'))
    : [];
  const canonicalHref = headCanonicals[0] ? String(headCanonicals[0].href || '').trim() : '';
  let canonicalIsAbsolute = false;
  try {
    const c=new URL(canonicalHref);
    canonicalIsAbsolute=/^https?:\/\//i.test(canonicalHref) && !c.username && !c.password;
  } catch {}
  const canonicalPassed =
    !rawFetchFailed &&
    headCanonicals.length === 1 &&
    bodyCanonicals.length === 0 &&
    canonicalIsAbsolute;
  let canonicalValue = 'Missing';
  let canonicalFix = 'OK';
  if (rawFetchFailed) {
    canonicalValue = 'Unverified';
    canonicalFix = 'Raw server HTML fetch failed; verify <link rel="canonical"> over HTTP.';
  } else if (headCanonicals.length > 1 || bodyCanonicals.length > 0) {
    canonicalValue = headCanonicals.length > 1 ? `${headCanonicals.length} canonicals` : 'In <body> (invalid)';
    canonicalFix = 'Keep exactly one <link rel="canonical" href="https://..."> inside <head> (remove body or duplicate canonicals).';
  } else if (!canonicalHref) {
    canonicalValue = 'Missing';
    canonicalFix = 'Add <link rel="canonical" href="https://yourdomain.com/path"> inside <head>.';
  } else if (!canonicalIsAbsolute) {
    canonicalValue = 'Relative URL';
    canonicalFix = `Convert relative canonical "${canonicalHref}" to an absolute https:// URL.`;
  } else {
    canonicalValue = 'Absolute URL';
  }

  // 6. Server-side static HTML body word count (>=300 words without JS) (10 pts)
  const staticWords = countWords(stripHtmlToText(visibleBodyHtml));
  const domWords = domStats && Number.isFinite(Number(domStats.domWords)) ? Number(domStats.domWords) : staticWords;
  const wordsPassed = !rawFetchFailed && staticWords >= 300;
  const jsOnlyGap = !rawFetchFailed && domStats && domWords >= 300 && staticWords < 300;
  let wordsValue = rawFetchFailed
    ? 'Unverified (no raw)'
    : (domStats ? `${staticWords} raw / ${domWords} DOM` : `${staticWords} static words`);
  let wordsFix = 'OK';
  if (rawFetchFailed) {
    wordsFix = 'Raw HTTP fetch unavailable on this tab; run `npx open-backlink-kit audit-url <url>` to verify static word count.';
  } else if (jsOnlyGap) {
    wordsFix = `CSR Gap: Live DOM has ${domWords} words, but Raw HTML has only ${staticWords}. Pre-render >=300 static words for AI crawlers.`;
  } else if (!wordsPassed) {
    wordsFix = `Render core copy in static server HTML (found ${staticWords} words; need >=300 so AI crawlers without JS can index it).`;
  }

  // 7. Semantic Structure (<table> with <th> OR >=2 <h2> headings + structured <ul>/<ol>/<dl>) (6 pts)
  const tables = [...visibleBodyHtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)];
  const tablesWithRows = tables.filter((m) => /<tr\b/i.test(m[1]) && /<(th|td)\b/i.test(m[1]));
  const tablesWithTh = tablesWithRows.filter((m) => /<th\b/i.test(m[1]));
  const h2Count = (visibleBodyHtml.match(/<h2\b[^>]*>/gi) || []).length;
  const structuredLists = (visibleBodyHtml.match(/<(ul|ol|dl)\b[^>]*>[\s\S]*?<(li|dt)\b/gi) || []).length;
  const hasSemanticHierarchy = h2Count >= 2 && structuredLists >= 1;
  const tablePassed = !rawFetchFailed && (tablesWithTh.length >= 1 || hasSemanticHierarchy);
  let tableFix = 'OK';
  if (rawFetchFailed) {
    tableFix = 'Raw HTTP fetch unavailable; verify semantic structure over HTTP.';
  } else if (tablesWithRows.length > 0 && tablesWithTh.length === 0) {
    tableFix = 'Add <th> column header cells inside <thead> so Bing/Copilot and Google extract table rows accurately.';
  } else if (!tablePassed) {
    tableFix = 'Add a semantic <table> (<thead>/<th>) for specs/comparisons, or clear <h2> sections with structured <ul>/<ol> lists for Bing/Copilot grounding.';
  }

  // 8. Schema.org JSON-LD present (10 pts)
  const schema = extractJsonLdSchemas(rawHtml.replace(/<(?:template|noscript)\b[^>]*>[\s\S]*?<\/(?:template|noscript)>/gi,' '));
  const schemaPassed =
    !rawFetchFailed &&
    schema.validBlocks >= 1 &&
    schema.invalidBlocks === 0 &&
    schema.hasSchemaContext &&
    schema.recognizedTypes.length >= 1;
  let schemaFix = 'OK';
  if (rawFetchFailed) {
    schemaFix = 'Raw HTTP fetch unavailable; verify static JSON-LD over HTTP.';
  } else if (schema.invalidBlocks > 0) {
    schemaFix = `Fix syntax error in ${schema.invalidBlocks} malformed <script type="application/ld+json"> block(s).`;
  } else if (schema.validBlocks === 0) {
    schemaFix = 'Add Schema.org JSON-LD (<script type="application/ld+json">) using Article, FAQPage, Product, or SoftwareApplication.';
  } else if (!schema.hasSchemaContext) {
    schemaFix = 'Set "@context": "https://schema.org" inside your JSON-LD structured data.';
  } else if (schema.recognizedTypes.length === 0) {
    schemaFix = 'Include a standard Schema.org "@type" (e.g. Article, FAQPage, Product, SoftwareApplication, Organization).';
  }

  // 9. Internal & external citations present (8 pts)
  const effectiveBaseUrl = /^https?:\/\//i.test(url) ? url : (canonicalIsAbsolute ? canonicalHref : '');
  const linksInfo = classifyBodyLinks(visibleBodyHtml, effectiveBaseUrl);
  const linksPassed = !rawFetchFailed && linksInfo.internalCount >= 1 && linksInfo.externalCount >= 1;
  let linksFix = 'OK';
  if (rawFetchFailed) {
    linksFix = 'Raw HTTP fetch unavailable; verify static links over HTTP.';
  } else if (linksInfo.internalCount === 0 && linksInfo.externalCount === 0) {
    linksFix = 'Add internal hub/spoke links and at least 1 external citation to an authoritative primary source.';
  } else if (linksInfo.internalCount === 0) {
    linksFix = 'Add at least 1 internal <a href="..."> link connecting this page to related topic pages.';
  } else if (linksInfo.externalCount === 0) {
    linksFix = 'Cite at least 1 authoritative external source (<a href="https://...">) to strengthen E-E-A-T and GEO trust.';
  }

  // 10. Images alt attribute coverage (6 pts)
  // Per W3C WAI: explicit empty alt="" marks decorative images; missing alt attribute or whitespace-only alt="  " fails.
  const imgTags = scanStartTags(visibleBodyHtml, 'img').map((t) => t.attrs);
  let totalImgs = 0;
  let validAltImgs = 0;
  for (const img of imgTags) {
    totalImgs += 1;
    const hasAltAttr = Object.prototype.hasOwnProperty.call(img, 'alt');
    if (!hasAltAttr) continue;
    const rawAlt = String(img.alt);
    // Valid if explicitly decorative `alt=""` OR non-empty trimmed descriptive text
    if (rawAlt === '' || rawAlt.trim().length > 0) {
      validAltImgs += 1;
    }
  }
  const altRatio = totalImgs === 0 ? 100 : Math.round((validAltImgs / totalImgs) * 100);
  const altPassed = !rawFetchFailed && (totalImgs === 0 ? true : (totalImgs < 10 ? validAltImgs === totalImgs : altRatio >= 90));
  const missingAlt = totalImgs - validAltImgs;
  const altFix = rawFetchFailed
    ? 'Raw HTTP fetch unavailable; verify <img> alt attributes over HTTP.'
    : (altPassed
      ? 'OK'
      : `Add descriptive alt="..." (or explicit alt="" for purely decorative graphics) to ${missingAlt} image(s) (${validAltImgs}/${totalImgs} covered).`);

  // 11. robots meta / X-Robots-Tag / robots.txt AI crawler friendliness (8 pts)
  const botMetaNames = new Set(['robots', ...AI_AND_SEARCH_BOTS.map((b) => b.toLowerCase())]);
  const allMetas = scanStartTags(noScriptsStyles, 'meta').map((t) => t.attrs);
  const metaBlocked = [];
  for (const m of allMetas) {
    const name = String(m.name || '').toLowerCase();
    if (!botMetaNames.has(name)) continue;
    if (/\b(noindex|none)\b/i.test(String(m.content || ''))) {
      metaBlocked.push(name === 'robots' ? 'meta:noindex' : `${name}:noindex`);
    }
  }
  metaBlocked.push(...evaluateXRobotsTagHeader(xRobotsTag, AI_AND_SEARCH_BOTS));

  let targetPath = '/';
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsedUrl = new URL(url);
      targetPath = `${parsedUrl.pathname || '/'}${parsedUrl.search || ''}`;
    } catch {
      targetPath = '/';
    }
  }

  // RFC 9309: 2xx = parse rules; 4xx (except 429) = allow all; 5xx / 429 / 0 (network error on live URL) = unverified/unreachable!
  const robotsFetchUnverified =
    !isLocalFile &&
    !rawFetchFailed &&
    (![200,404,410].includes(robotsTxtStatus) ||
      (robotsTxtStatus===200 && /<(?:html|head|body|title|form)\b/i.test(robotsTxt)));

  if (robotsFetchUnverified || robotsTxtStatus!==200) robotsTxt='';
  const robotsEval = evaluateRobotsTxtForBots(robotsTxt, targetPath, AI_AND_SEARCH_BOTS);
  const robotsPassed =
    !rawFetchFailed &&
    !robotsFetchUnverified &&
    metaBlocked.length === 0 &&
    robotsEval.blockedBots.length === 0;

  let robotsValue = `${robotsEval.allowedBots.length}/${AI_AND_SEARCH_BOTS.length} bots allowed`;
  let robotsFix = 'OK';
  if (rawFetchFailed) {
    robotsValue = 'Unverified';
    robotsFix = 'Raw HTTP fetch unavailable; verify robots directives over HTTP.';
  } else if (metaBlocked.length > 0) {
    robotsValue = `Blocked (${metaBlocked[0]})`;
    robotsFix = 'Confirm whether this page should be public and indexed. Preserve intentional noindex directives.';
  } else if (robotsFetchUnverified) {
    robotsValue = robotsTxtStatus ? `robots.txt HTTP ${robotsTxtStatus}` : 'robots.txt unreachable';
    robotsFix = 'Verify the full robots.txt response and intended access policy before suggesting changes.';
  } else if (robotsEval.blockedBots.length > 0) {
    robotsValue = `Blocked: ${robotsEval.blockedBots.slice(0, 3).join(', ')}`;
    robotsFix = 'Check the listed agents against your intended search and training policies. Keep intentional limits.';
  }

  // 12. Answer-First opening paragraph length (25-120 words after H1) (6 pts)
  const intro = findAnswerFirstParagraph(visibleBodyHtml);
  const introPassed = !rawFetchFailed && intro.foundH1 && intro.words >= 25 && intro.words <= 120;
  let introFix = 'OK';
  if (rawFetchFailed) {
    introFix = 'Raw HTTP fetch unavailable; verify opening paragraph over HTTP.';
  } else if (!intro.foundH1) {
    introFix = 'Add an <h1> followed immediately by a 25-120 word Answer-First summary <p>.';
  } else if (intro.words === 0) {
    introFix = 'Place a 25-120 word direct-answer <p> paragraph right after <h1> for Google AI Overviews and Copilot extraction.';
  } else if (intro.words < 25) {
    introFix = `Expand opening <p> after <h1> from ${intro.words} to 25-120 words so it stands alone as a citable answer.`;
  } else if (intro.words > 120) {
    introFix = `Tighten opening <p> after <h1> from ${intro.words} to 25-120 words; split supporting details into a second paragraph.`;
  }

  // 13. Mobile-First Indexing Viewport (<meta name="viewport" content="width=device-width...">) (6 pts)
  const viewportMeta = headMetas.find((a) => String(a.name || '').toLowerCase() === 'viewport');
  const viewportContent = viewportMeta ? String(viewportMeta.content || '').trim() : '';
  const viewportPassed = !rawFetchFailed && /width\s*=\s*device-width/i.test(viewportContent);
  let viewportValue = rawFetchFailed
    ? 'Unverified'
    : (viewportPassed ? 'device-width OK' : (viewportContent ? 'Non-responsive' : 'Missing'));
  let viewportFix = 'OK';
  if (rawFetchFailed) {
    viewportFix = 'Raw HTTP fetch unavailable; verify <meta name="viewport"> over HTTP.';
  } else if (!viewportContent) {
    viewportFix = 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> in <head> for Google Mobile-First Indexing.';
  } else if (!viewportPassed) {
    viewportFix = 'Set width=device-width in <meta name="viewport"> so mobile search crawlers render the page cleanly.';
  }

  const rawChecks = [
    {
      number: 1,
      id: 'http_status',
      label: 'HTTP 200 / Reachable',
      passed: httpPassed,
      weight: 10,
      earned: httpPassed ? 10 : 0,
      value: statusLabel,
      fix: httpPassed ? 'OK' : `Ensure target URL returns HTTP 200 OK with text/html payload (got ${statusLabel}).`,
    },
    {
      number: 2,
      id: 'title_length',
      label: '<title> Length (30-60 chars)',
      passed: titlePassed,
      weight: 8,
      earned: titlePassed ? 8 : 0,
      value: rawFetchFailed ? 'Unverified' : (titleText ? `${titleLen} weighted chars` : 'Missing'),
      fix: titleFix,
    },
    {
      number: 3,
      id: 'single_h1',
      label: 'Single Descriptive <h1>',
      passed: h1Passed,
      weight: 8,
      earned: h1Passed ? 8 : 0,
      value: rawFetchFailed
        ? 'Unverified'
        : (h1Count === 1
          ? `1 H1 (${primaryH1Len} chars)`
          : (domStats ? `${h1Count} raw / ${domStats.domH1Count ?? h1Count} DOM` : `${h1Count} H1 tags`)),
      fix: h1Fix,
    },
    {
      number: 4,
      id: 'meta_description',
      label: 'Meta Description (70-160 chars)',
      passed: metaDescPassed,
      weight: 6,
      earned: metaDescPassed ? 6 : 0,
      value: rawFetchFailed ? 'Unverified' : (metaDesc ? `${metaDescLen} weighted chars` : 'Missing'),
      fix: metaDescFix,
    },
    {
      number: 5,
      id: 'canonical_tag',
      label: 'Canonical Tag Present',
      passed: canonicalPassed,
      weight: 8,
      earned: canonicalPassed ? 8 : 0,
      value: canonicalValue,
      fix: canonicalFix,
    },
    {
      number: 6,
      id: 'static_word_count',
      label: 'Server-Side HTML Words (>=300)',
      passed: wordsPassed,
      weight: 10,
      earned: wordsPassed ? 10 : 0,
      value: wordsValue,
      fix: wordsFix,
    },
    {
      number: 7,
      id: 'semantic_table',
      label: 'Semantic Structure (Bing/Copilot)',
      passed: tablePassed,
      weight: 6,
      earned: tablePassed ? 6 : 0,
      value: rawFetchFailed
        ? 'Unverified'
        : (tablesWithTh.length >= 1
          ? `${tablesWithTh.length} structured table(s)`
          : (hasSemanticHierarchy
            ? `${h2Count} <h2> + ${structuredLists} list(s)`
            : (tablesWithRows.length > 0 ? 'Missing <th> headers' : 'Flat text'))),
      fix: tableFix,
    },
    {
      number: 8,
      id: 'schema_json_ld',
      label: 'Schema.org JSON-LD Present',
      passed: schemaPassed,
      weight: 10,
      earned: schemaPassed ? 10 : 0,
      value: rawFetchFailed
        ? 'Unverified'
        : (schema.recognizedTypes.length > 0
          ? schema.recognizedTypes.slice(0, 3).join(', ')
          : (schema.invalidBlocks > 0 ? 'Malformed JSON-LD' : 'Missing')),
      fix: schemaFix,
    },
    {
      number: 9,
      id: 'citations_links',
      label: 'Internal & External Citations',
      passed: linksPassed,
      weight: 6,
      earned: linksPassed ? 6 : 0,
      value: rawFetchFailed ? 'Unverified' : `${linksInfo.internalCount} int / ${linksInfo.externalCount} ext`,
      fix: linksFix,
    },
    {
      number: 10,
      id: 'image_alt_coverage',
      label: 'Image alt Attribute Coverage',
      passed: altPassed,
      weight: 6,
      earned: altPassed ? 6 : 0,
      value: rawFetchFailed
        ? 'Unverified'
        : (totalImgs === 0 ? '0 imgs (clean)' : `${validAltImgs}/${totalImgs} (${altRatio}%)`),
      fix: altFix,
    },
    {
      number: 11,
      id: 'ai_crawler_robots',
      label: 'AI & Search Crawler Access',
      passed: robotsPassed,
      weight: 10,
      earned: robotsPassed ? 10 : 0,
      value: robotsValue,
      fix: robotsFix,
    },
    {
      number: 12,
      id: 'answer_first_intro',
      label: 'Answer-First Intro (25-120w)',
      passed: introPassed,
      weight: 6,
      earned: introPassed ? 6 : 0,
      value: rawFetchFailed ? 'Unverified' : (intro.foundH1 ? `${intro.words} words after H1` : 'No H1 anchor'),
      fix: introFix,
    },
    {
      number: 13,
      id: 'mobile_viewport',
      label: 'Mobile-First Viewport',
      passed: viewportPassed,
      weight: 6,
      earned: viewportPassed ? 6 : 0,
      value: viewportValue,
      fix: viewportFix,
    },
  ];

  const checks = rawChecks.map((c) => {
    const unknown = reason || (c.id==='ai_crawler_robots' && robotsFetchUnverified && !metaBlocked.length);
    const std = CHECK_STANDARDS[c.id] || {};
    return {
      ...c,
      state:unknown?'unknown':c.passed?'pass':'fail',
      review:reviewFor(c.id),
      ...(reason?{passed:false,earned:0,value:'Unverified ('+reason+')',fix:'Check the public response before changing this page.'}:{}),
      tier: std.tier || 'geo',
      standard: std.authority || 'Google Search Essentials & Bing Webmaster Guidelines',
      standardUrl: std.url || 'https://developers.google.com/search/docs/essentials',
    };
  });

  const score = checks.reduce((sum, c) => sum + c.earned, 0);
  const passedCount = checks.filter((c) => c.passed).length;
  const unknownCount = checks.filter(c=>c.state==="unknown").length;
  const failedCount = checks.length - passedCount - unknownCount;
  const blockerChecks = checks.filter((c) => c.tier === 'blocker');
  const blockerCount = blockerChecks.length;
  const blockerFailedCount = blockerChecks.filter(c=>c.state==='fail').length;
  const grade = reason?'?':score >= 95 ? 'A+' : (score >= 85 ? 'A' : (score >= 70 ? 'B' : (score >= 50 ? 'C' : 'D')));

  const csrRisk = Boolean(
    !rawFetchFailed &&
      domStats &&
      ((domWords >= 300 && staticWords < 300) ||
        (domWords - staticWords > 180 && domWords > staticWords * 1.8) ||
        (domStats.domH1Count > 0 && h1Count === 0)),
  );

  // v3.3.0: Separated AI Search vs AI Training bot access, Cloudflare/Edge pitfalls, Parity, Hreflang, Entity, Dual Scores & Jobs
  const aiBotAccess = evaluateAiBotAccess(robotsTxt, targetPath);
  aiBotAccess.verified=!robotsFetchUnverified && !rawFetchFailed;
  if (!aiBotAccess.verified) {
    for (const key of ['searchEngines','aiSearch','aiTraining']) {
      if (aiBotAccess[key]) {aiBotAccess[key].allowed=[];aiBotAccess[key].blocked=[];}
    }
  }
  const cloudflareEmailObfuscation = detectCloudflareEmailObfuscation(rawHtml);
  const snippetControls = extractSnippetControls(allMetas, xRobotsTag, rawHtml);
  const ttfb = evaluateTtfbSignal(ttfbMs);
  const hreflang = extractHreflangSignals(headHtml, url, canonicalHref);
  const entity = schema.entity || {
    hasOrganization: false,
    orgHasLogo: false,
    orgHasSameAs: false,
    orgSameAsCount: 0,
  };

  const wordParityPct = domWords > 0 ? Math.min(100, Math.round((staticWords / domWords) * 100)) : 100;
  const parityAvailable = Boolean(!rawFetchFailed && domStats);
  const h1MissingInRaw = Boolean(parityAvailable && Number(domStats.domH1Count || 0) > 0 && h1Count === 0);
  const canonicalMissingInRaw = Boolean(parityAvailable && domStats.domCanonical && !canonicalHref);
  const jsonLdMissingInRaw = Boolean(parityAvailable && Number(domStats.domJsonLdCount || 0) > 0 && schema.validBlocks === 0);
  const csrStarvation = Boolean(
    parityAvailable &&
      (csrRisk || (wordParityPct < 50 && domWords >= 100) || h1MissingInRaw || canonicalMissingInRaw || jsonLdMissingInRaw),
  );
  const parity = {
    available: parityAvailable,
    rawWords: staticWords,
    domWords,
    wordParityPct,
    h1: {
      raw: h1Count,
      dom: domStats && Number.isFinite(Number(domStats.domH1Count)) ? Number(domStats.domH1Count) : h1Count,
      missingInRaw: h1MissingInRaw,
    },
    canonical: {
      rawPresent: Boolean(canonicalHref),
      domPresent: domStats && domStats.domCanonical !== undefined ? Boolean(domStats.domCanonical) : Boolean(canonicalHref),
      missingInRaw: canonicalMissingInRaw,
      conflict: Boolean(parityAvailable && canonicalHref && domStats.domCanonical &&
        normalizeComparablePageUrl(canonicalHref)!==normalizeComparablePageUrl(domStats.domCanonical)),
    },
    jsonLd: {
      rawCount: schema.validBlocks,
      domCount: domStats && Number.isFinite(Number(domStats.domJsonLdCount)) ? Number(domStats.domJsonLdCount) : schema.validBlocks,
      missingInRaw: jsonLdMissingInRaw,
    },
    csrStarvation,
  };

  // Independent Score 1: SEO Health (0-100)
  let seoHealthScore = 0;
  if (!rawFetchFailed) {
    const seoAccess = httpPassed ? 15 : 0;
    const seoIndexable = !robotsFetchUnverified && metaBlocked.length === 0 && aiBotAccess.searchEngines.blocked.length === 0 ? 15 : 0;
    const seoCanonical = canonicalPassed ? 10 : 0;
    const seoMeta = (titlePassed ? 6 : 0) + (metaDescPassed ? 6 : 0);
    const seoStructure = (h1Passed ? 6 : 0) + (viewportPassed ? 6 : 0);
    const seoLinksAlt = (linksInfo.internalCount >= 1 ? 5 : 0) + (altPassed ? 5 : 0);
    const seoHreflang = hreflang.consistent ? 6 : 0;
    const seoSchema = schemaPassed ? 10 : 0;
    let seoEdge = 10;
    if (cloudflareEmailObfuscation.detected) seoEdge -= 5;
    if (ttfb.overAiCliff) seoEdge -= 5;
    else if (ttfb.status === 'warn') seoEdge -= 2;
    seoHealthScore = Math.max(
      0,
      Math.min(100, seoAccess + seoIndexable + seoCanonical + seoMeta + seoStructure + seoLinksAlt + seoHreflang + seoSchema + Math.max(0, seoEdge)),
    );
  }

  // Independent Score 2: AI Visibility Readiness (0-100)
  let aiVisibilityScore = 0;
  if (!rawFetchFailed) {
    const aiBotPoints =
      metaBlocked.length > 0 || robotsFetchUnverified
        ? 0
        : Math.round((aiBotAccess.aiSearch.allowed.length / AI_SEARCH_BOTS.length) * 25);

    let aiParityPoints = 0;
    if (wordsPassed && !csrStarvation) aiParityPoints = 20;
    else if (staticWords >= 150 && !csrStarvation) aiParityPoints = 10;
    else if (!csrStarvation && staticWords >= 50) aiParityPoints = 5;

    let aiSnippetPoints = 15;
    if (snippetControls.hasNosnippet || snippetControls.hasMaxSnippetZero) {
      aiSnippetPoints = 0;
    } else {
      if (snippetControls.hasNoarchive) aiSnippetPoints -= 5;
      if (snippetControls.dataNosnippetCount > 0) aiSnippetPoints -= 3;
      if (cloudflareEmailObfuscation.detected) aiSnippetPoints -= 4;
      aiSnippetPoints = Math.max(0, aiSnippetPoints);
    }

    const aiExtractPoints = (introPassed ? 9 : 0) + (tablePassed ? 9 : 0);

    let aiEntityPoints = schemaPassed ? 6 : 0;
    if (entity.hasOrganization) {
      aiEntityPoints += (entity.orgHasLogo ? 3 : 0) + (entity.orgHasSameAs ? 3 : 0);
    } else if (schemaPassed) {
      aiEntityPoints += 3;
    }

    const aiTtfbPoints = !ttfb.measured || ttfb.status === 'fast' ? 10 : (ttfb.status === 'warn' ? 6 : 0);

    aiVisibilityScore = Math.max(
      0,
      Math.min(100, aiBotPoints + aiParityPoints + aiSnippetPoints + aiExtractPoints + aiEntityPoints + aiTtfbPoints),
    );
  }

  const seoHealthGrade = scoreToGrade(seoHealthScore);
  const aiVisibilityGrade = scoreToGrade(aiVisibilityScore);

  const answers=reason?null:compareAnswers(schema.faqItems,stripHtmlToText(visibleBodyHtml),intro,stripHtmlToText);
  const holds=[];
  if (reason) holds.push(reason);
  if (robotsFetchUnverified) holds.push('robots_unverified');
  if (metaBlocked.length) holds.push('index_policy');
  if (parity.canonical.conflict || headCanonicals.length>1 || bodyCanonicals.length) holds.push('canonical_conflict');
  if (answers?.faq.review) holds.push('faq_copy_unconfirmed');
  if (schema.invalidBlocks) holds.push('invalid_structured_data');
  if (csrStarvation) holds.push('source_dom_gap');
  if (isLocalFile) holds.push('local_snapshot');
  const scoreStatus=reason?'unknown':unknownCount?'partial':'measured';
  const report = {
    target: sanitizeUrlForDisplay(url || '(inline-html)'),
    // Keep legacy numeric fields for 3.x clients. Gate every presentation on scoreStatus.
    scoreStatus, verifiedScore:scoreStatus==='measured'?score:null, unknownCount, answers,
    capture:{source:isLocalFile?'local_file':'anonymous_html',status:Number(status)||null,reason,
      complete:!reason,truncated:Boolean(truncated),robotsStatus:robotsTxtStatus},
    reviewGate:{holds,canPublish:null,pageLock:'unknown',factualSupport:null,brandConfirmed:null,
      indexed:null,citations:null,qualifiedInquiries:null},
    displayTarget: sanitizeUrlForDisplay(url || '(inline-html)'),
    auditedAt: stripXmlIllegalChars(auditedAt),
    standardsVersion: OFFICIAL_STANDARDS_VERSION,
    standardsVerifiedDate: OFFICIAL_STANDARDS_VERIFIED_DATE,
    score,
    maxScore: 100,
    grade,
    seoHealthScore,
    seoHealthGrade,
    aiVisibilityScore,
    aiVisibilityGrade,
    dualScores: {
      seoHealth: seoHealthScore,
      seoHealthGrade,
      aiVisibility: aiVisibilityScore,
      aiVisibilityGrade,
    },
    passedCount,
    failedCount,
    totalChecks: checks.length,
    blockerCount,
    blockerFailedCount,
    rawFetchFailed: Boolean(rawFetchFailed),
    staticWords,
    domWords,
    csrRisk,
    aiBotAccess,
    edgeSignals: {
      cloudflareEmailObfuscation,
      ttfb,
      snippetControls,
    },
    parity,
    hreflang,
    entity,
    metadata: {
      title: titleText,
      h1: primaryH1,
      canonical: canonicalHref ? sanitizeUrlForDisplay(canonicalHref) : '',
      staticWordCount: staticWords,
      schemaTypes: schema.recognizedTypes,
      internalLinks: linksInfo.internalCount,
      externalLinks: linksInfo.externalCount,
    },
    checks,
  };

  report.jobs = publicReview(report) || buildPrioritizedJobs(report);
  if (robotsFetchUnverified) report.jobs=report.jobs.filter(j=>j.key!=='ai_search_bots_blocked');
  return report;
}
