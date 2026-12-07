/**
 * Open Backlink Kit — Core Pure Utilities
 * Zero external dependencies (Node.js 18+ built-ins only).
 */

export const PLATFORM_DEFAULT_DR = {
  'github.com': 96,
  'reddit.com': 91,
  'dev.to': 91,
  'linkedin.com': 98,
  'medium.com': 95,
  'youtube.com': 100,
  'behance.net': 93,
  'pinterest.com': 94,
  'news.ycombinator.com': 91,
  'v2ex.com': 79,
  'producthunt.com': 91,
  'sourceforge.net': 92,
};

export function normalizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = u.pathname.replace(/\/+$/, '') || '/';
    return `${host}${pathname === '/' ? '' : pathname}`;
  } catch {
    return raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  }
}

export function normalizeDomain(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    return new URL(raw.trim()).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  }
}

export function inferDomainRating(dest) {
  const explicit = Number(dest?.domain_rating);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const dom = normalizeDomain(dest?.website_url || dest?.submission_url || dest?.url || '');
  return PLATFORM_DEFAULT_DR[dom] || 0;
}

export function isFreePricing(dest) {
  const p = String(dest?.pricing || '').toLowerCase().trim();
  if (p === 'free' || p === 'freemium') return true;
  const t = String(dest?.type || '').toLowerCase();
  if ((t === 'github' || t === 'subreddit') && (p === '' || p === 'unknown')) return true;
  return false;
}

export function mergeDestinationPools(brandDestinations = [], publicDestinations = [], usePublicPool = true) {
  const seen = new Set();
  const merged = [];
  const add = (list, origin) => {
    for (const d of list || []) {
      const key = normalizeUrl(d?.submission_url || d?.website_url || d?.slug);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...d, _origin: origin, domain_rating: inferDomainRating(d) });
    }
  };
  add(brandDestinations, 'brand');
  if (usePublicPool) add(publicDestinations, 'public');
  return merged;
}

export function scoreDestination(dest, brandProfile) {
  const dr = inferDomainRating(dest);
  const traffic = Number(dest?.monthly_traffic) || 0;
  const linkBonus = String(dest?.link_type || '').toLowerCase() === 'dofollow' ? 15 : 0;
  const freeBonus = String(dest?.pricing || '').toLowerCase() === 'free' ? 12 : (isFreePricing(dest) ? 6 : 0);
  const originBonus = dest?._origin === 'brand' ? 18 : 0;

  let relevance = 0;
  if (brandProfile) {
    const cats = (dest?.categories || []).map((c) => String(c).toLowerCase());
    const prefCats = new Set((brandProfile.preferred_categories || []).map((c) => c.toLowerCase()));
    for (const c of cats) {
      if (prefCats.has(c)) relevance += 8;
    }
    const haystack = [
      dest?.name,
      dest?.description,
      dest?.audience,
      dest?.eligibility,
      ...(dest?.categories || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    for (const kw of brandProfile.keywords || []) {
      if (haystack.includes(kw.toLowerCase())) relevance += 4;
    }
    if ((brandProfile.default_types || []).includes(dest?.type)) {
      relevance += 5;
    }
  }

  const trafficScore = traffic > 0 ? Math.min(20, Math.log10(traffic) * 3) : 0;
  return Math.round((dr + linkBonus + freeBonus + originBonus + relevance + trafficScore) * 10) / 10;
}

export function filterDestinations(destinations, opts = {}) {
  const {
    brandProfile = null,
    trackedRecords = [],
    minDr = 0,
    freeOnly = false,
    dofollowOnly = false,
    types = [],
    categories = [],
    query = '',
    includeTracked = false,
    limit = 20,
  } = opts;

  const trackedUrls = new Set();
  const trackedDomains = new Set();
  const sharedHosts = new Set(['github.com', 'reddit.com', 'dev.to', 'medium.com', 'linkedin.com']);
  for (const r of trackedRecords) {
    if (r?.url) {
      trackedUrls.add(normalizeUrl(r.url));
      const dom = normalizeDomain(r.url);
      if (!sharedHosts.has(dom)) trackedDomains.add(dom);
      const ghMatch = normalizeUrl(r.url).match(/^github\.com\/([^/]+\/[^/]+)/);
      if (ghMatch) trackedUrls.add(`github.com/${ghMatch[1]}`);
    }
    if (r?.submission_url) trackedUrls.add(normalizeUrl(r.submission_url));
  }

  const typeSet = new Set(
    (types.length ? types : (brandProfile?.default_types || [])).map((t) => String(t).toLowerCase()),
  );
  const catSet = new Set(categories.map((c) => String(c).toLowerCase()));
  const q = String(query || '').trim().toLowerCase();

  const matched = [];
  for (const d of destinations || []) {
    const dr = inferDomainRating(d);
    if (minDr > 0 && dr < minDr) continue;
    if (freeOnly && !isFreePricing(d)) continue;
    if (dofollowOnly && String(d?.link_type || '').toLowerCase() !== 'dofollow') continue;
    if (typeSet.size > 0 && !typeSet.has(String(d?.type || '').toLowerCase())) continue;

    if (catSet.size > 0) {
      const dcats = (d?.categories || []).map((c) => String(c).toLowerCase());
      if (!dcats.some((c) => catSet.has(c))) continue;
    }

    if (q) {
      const hay = [d?.name, d?.slug, d?.description, d?.audience, d?.website_url, ...(d?.categories || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) continue;
    }

    const subNorm = normalizeUrl(d?.submission_url || d?.website_url);
    const webNorm = normalizeUrl(d?.website_url);
    const domNorm = normalizeDomain(d?.website_url || d?.submission_url);
    if (!includeTracked && (trackedUrls.has(subNorm) || trackedUrls.has(webNorm) || (!sharedHosts.has(domNorm) && trackedDomains.has(domNorm)))) {
      continue;
    }

    matched.push({
      ...d,
      domain_rating: dr,
      _score: scoreDestination(d, brandProfile),
    });
  }

  matched.sort((a, b) => {
    if (b._score !== a._score) return b._score - a._score;
    const drDiff = (Number(b.domain_rating) || 0) - (Number(a.domain_rating) || 0);
    if (drDiff !== 0) return drDiff;
    return (Number(b.monthly_traffic) || 0) - (Number(a.monthly_traffic) || 0);
  });

  return limit > 0 ? matched.slice(0, limit) : matched;
}

export function checkBrandIsolation(text, brandSlug, brandsMap) {
  const violations = [];
  const lower = String(text || '').toLowerCase();
  const current = brandsMap?.[brandSlug];
  if (!current) {
    return { ok: false, violations: [`Unknown brand profile: ${brandSlug}`] };
  }

  for (const term of current.isolation_terms || []) {
    if (term && lower.includes(term.toLowerCase())) {
      violations.push(`Brand isolation hit (${brandSlug} must not contain "${term}")`);
    }
  }

  for (const [otherSlug, other] of Object.entries(brandsMap || {})) {
    if (otherSlug === brandSlug) continue;
    if (other?.domain && lower.includes(other.domain.toLowerCase())) {
      violations.push(`Cross-brand domain leak (${brandSlug} contains ${otherSlug} domain "${other.domain}")`);
    }
  }

  for (const term of current.forbidden_copy_terms || []) {
    if (term && lower.includes(term.toLowerCase())) {
      violations.push(`Forbidden compliance term for ${brandSlug}: "${term}"`);
    }
  }

  return { ok: violations.length === 0, violations };
}

export function upsertTrackerRecord(records, entry) {
  const list = Array.isArray(records) ? [...records] : [];
  const norm = normalizeUrl(entry.url);
  const now = new Date().toISOString();
  const idx = list.findIndex((r) => normalizeUrl(r.url) === norm);
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      ...entry,
      updated_at: now,
    };
  } else {
    list.push({
      url: entry.url,
      name: entry.name || normalizeDomain(entry.url),
      status: entry.status || 'ready',
      type: entry.type || 'directory',
      domain_rating: entry.domain_rating ?? inferDomainRating({ url: entry.url }),
      target_url: entry.target_url || '',
      anchor: entry.anchor || '',
      note: entry.note || '',
      created_at: now,
      updated_at: now,
    });
  }
  return list;
}

export function auditAnchorProfile(records, brandName = '') {
  const warnings = [];
  const anchorToTargets = new Map();
  let totalWithAnchor = 0;
  let exactOrCommercial = 0;
  const brandLower = String(brandName || '').toLowerCase();

  for (const r of records || []) {
    if (r?.status !== 'published' && r?.status !== 'submitted') continue;
    const anchor = String(r?.anchor || '').trim().toLowerCase();
    const target = normalizeUrl(r?.target_url || '');
    if (!anchor) continue;
    totalWithAnchor++;
    if (target) {
      if (!anchorToTargets.has(anchor)) anchorToTargets.set(anchor, new Set());
      anchorToTargets.get(anchor).add(target);
    }
    const isBrandOrUrl =
      (brandLower && anchor.includes(brandLower)) ||
      anchor.includes('.com') ||
      anchor.includes('http');
    if (!isBrandOrUrl) exactOrCommercial++;
  }

  for (const [anchor, targets] of anchorToTargets.entries()) {
    if (targets.size > 1) {
      warnings.push(`Same anchor "${anchor}" points to ${targets.size} different target URLs (cannibalization risk)`);
    }
  }

  const exactRatio = totalWithAnchor > 0 ? exactOrCommercial / totalWithAnchor : 0;
  if (totalWithAnchor >= 5 && exactRatio > 0.4) {
    warnings.push(`Exact/commercial anchor ratio is ${Math.round(exactRatio * 100)}% (>40% risks anchor-spam penalties); mix in more brand/URL anchors`);
  }

  return {
    ok: warnings.length === 0,
    totalWithAnchor,
    exactRatio: Math.round(exactRatio * 100),
    warnings,
  };
}

export function summarizeTracker(records, rdTarget = 50) {
  const byStatus = { ready: 0, submitted: 0, published: 0, skipped: 0, other: 0 };
  const publishedDomains = new Set();
  let dr60Plus = 0;
  for (const r of records || []) {
    const s = String(r?.status || 'other').toLowerCase();
    if (s in byStatus) byStatus[s] += 1;
    else byStatus.other += 1;
    if ((Number(r?.domain_rating) || 0) >= 60) dr60Plus += 1;
    if (s === 'published' && r?.url) publishedDomains.add(normalizeDomain(r.url));
  }
  return {
    total: (records || []).length,
    byStatus,
    dr60Plus,
    publishedReferringDomains: publishedDomains.size,
    rdTarget,
  };
}

export function parseCompetitorCsv(csvText) {
  const lines = String(csvText || '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const splitRow = (line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const urlIdx = headers.findIndex((h) => h.includes('source url') || h.includes('referring page') || h === 'url' || h.includes('backlink'));
  const drIdx = headers.findIndex((h) => h === 'dr' || h.includes('domain rating') || h.includes('authority'));
  if (urlIdx === -1) return [];

  const seenDomains = new Set();
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitRow(lines[i]);
    const url = cols[urlIdx];
    if (!url || !/^https?:\/\//i.test(url)) continue;
    const dom = normalizeDomain(url);
    if (!dom || seenDomains.has(dom)) continue;
    seenDomains.add(dom);
    rows.push({
      url,
      domain: dom,
      domain_rating: drIdx >= 0 ? (Number(cols[drIdx]) || inferDomainRating({ url })) : inferDomainRating({ url }),
    });
  }
  return rows;
}

function escapeMdCell(val) {
  return String(val ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function sortByDrDesc(list) {
  return [...list].sort((a, b) => {
    const drDiff = (Number(b?.domain_rating) || 0) - (Number(a?.domain_rating) || 0);
    if (drDiff !== 0) return drDiff;
    return String(a?.name || a?.url || '').localeCompare(String(b?.name || b?.url || ''));
  });
}

export function formatTrackerMarkdown(records, brandProfile = {}, opts = {}) {
  const rdTarget = Number(brandProfile?.rd_milestone_target) || 50;
  const s = summarizeTracker(records, rdTarget);
  const pct = Math.min(100, Math.round((s.publishedReferringDomains / s.rdTarget) * 100));
  const anchorAudit = auditAnchorProfile(records, brandProfile?.name || '');
  const brandName = brandProfile?.name || opts.brandSlug || 'Unknown Brand';
  const domain = brandProfile?.domain || '';
  const dateStr = (opts.generatedAt ? new Date(opts.generatedAt) : new Date()).toISOString().slice(0, 10);

  const published = sortByDrDesc((records || []).filter((r) => String(r?.status || '').toLowerCase() === 'published'));
  const pending = sortByDrDesc((records || []).filter((r) => String(r?.status || '').toLowerCase() === 'submitted'));

  const lines = [
    `# Backlink Progress Report — ${brandName}${domain ? ` (${domain})` : ''}`,
    '',
    `- **Generated**: ${dateStr}`,
    `- **${s.rdTarget} RD Milestone**: ${s.publishedReferringDomains}/${s.rdTarget} Referring Domains (${pct}%)`,
    `- **Funnel**: total=${s.total} | published=${s.byStatus.published} | submitted=${s.byStatus.submitted} | ready=${s.byStatus.ready} | skipped=${s.byStatus.skipped} | DR60+=${s.dr60Plus} | anchorGuard=${anchorAudit.ok ? 'OK' : 'WARN'}`,
    '',
    `## Published (${published.length})`,
    '',
  ];

  if (!published.length) {
    lines.push('_None yet._');
  } else {
    lines.push('| DR | Name | Type | Target URL | Anchor | Live URL |');
    lines.push('| :-: | :--- | :--- | :--- | :--- | :--- |');
    for (const r of published) {
      lines.push(
        `| ${r.domain_rating || '-'} | ${escapeMdCell(r.name || normalizeDomain(r.url))} | ${escapeMdCell(r.type || '-')} | ${escapeMdCell(r.target_url || '-')} | ${escapeMdCell(r.anchor || '-')} | ${escapeMdCell(r.url)} |`,
      );
    }
  }

  lines.push('', `## Pending / In-Review (${pending.length})`, '');

  if (!pending.length) {
    lines.push('_None pending._');
  } else {
    lines.push('| DR | Name | Type | Target URL | Anchor | Submission URL |');
    lines.push('| :-: | :--- | :--- | :--- | :--- | :--- |');
    for (const r of pending) {
      lines.push(
        `| ${r.domain_rating || '-'} | ${escapeMdCell(r.name || normalizeDomain(r.url))} | ${escapeMdCell(r.type || '-')} | ${escapeMdCell(r.target_url || '-')} | ${escapeMdCell(r.anchor || '-')} | ${escapeMdCell(r.url)} |`,
      );
    }
  }

  return `${lines.join('\n')}\n`;
}
