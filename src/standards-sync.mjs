/**
 * Live Official Google Search Central & Microsoft Bing Webmaster Feed Sync (v2.4.0)
 * Pure Node.js 18+ built-ins only (zero dependencies).
 * Fetches official RSS/Atom feeds so audits and 30-Day AI Growth Plans stay aligned
 * with the latest Google & Microsoft search engine updates.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  OFFICIAL_FEED_SOURCES,
  OFFICIAL_STANDARDS_VERIFIED_DATE,
  OFFICIAL_STANDARDS_VERSION,
} from '../chrome-extension/official-standards.js';

function decodeXmlText(raw = '') {
  return String(raw)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  return m ? decodeXmlText(m[1]) : '';
}

function extractAtomLink(block) {
  const alt = block.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (alt) return alt[1].trim();
  const anyHref = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (anyHref) return anyHref[1].trim();
  return extractTag(block, 'link');
}

/**
 * Parses either Atom (<entry>) or RSS 2.0 (<item>) XML into normalized official update entries.
 */
export function parseOfficialFeedXml(xmlText, source = {}) {
  const xml = String(xmlText || '');
  const items = [];
  const blockRe = /<(entry|item)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = blockRe.exec(xml)) !== null) {
    const block = m[2];
    const title = extractTag(block, 'title');
    const link = m[1].toLowerCase() === 'entry' ? extractAtomLink(block) : extractTag(block, 'link');
    const rawDate =
      extractTag(block, 'updated') ||
      extractTag(block, 'published') ||
      extractTag(block, 'pubDate') ||
      extractTag(block, 'dc:date');
    let publishedAt = '';
    if (rawDate) {
      const parsed = Date.parse(rawDate);
      publishedAt = Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : rawDate.slice(0, 10);
    }
    if (title && /^https?:\/\//i.test(link)) {
      items.push({
        vendor: source.vendor || 'Official',
        sourceId: source.id || 'feed',
        sourceName: source.name || 'Official Search Feed',
        title: title.slice(0, 140),
        url: link,
        publishedAt,
      });
    }
  }
  return items;
}

export function loadCachedOfficialUpdates(stateDir) {
  if (!stateDir) return null;
  const p = path.join(stateDir, 'official-standards-feed.json');
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export async function syncOfficialStandards({
  stateDir,
  sources = OFFICIAL_FEED_SOURCES,
  timeoutMs = 7000,
  fetchImpl = globalThis.fetch,
} = {}) {
  const results = [];
  const allEntries = [];

  for (const src of sources) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(src.url, {
        redirect: 'follow',
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'OpenBacklinkKit-StandardsSync/2.4 (+https://buyernova.com/tools)',
          Accept: 'application/atom+xml,application/rss+xml,application/xml,text/xml,*/*;q=0.8',
        },
      });
      if (!res.ok) {
        results.push({ id: src.id, vendor: src.vendor, ok: false, status: res.status, count: 0 });
        continue;
      }
      const xml = await res.text();
      const parsed = parseOfficialFeedXml(xml, src).slice(0, 6);
      allEntries.push(...parsed);
      results.push({ id: src.id, vendor: src.vendor, ok: true, status: res.status, count: parsed.length });
    } catch (err) {
      results.push({ id: src.id, vendor: src.vendor, ok: false, status: 0, error: err.message, count: 0 });
    } finally {
      clearTimeout(timer);
    }
  }

  // Deduplicate by URL and sort newest first
  const seen = new Set();
  const updates = allEntries
    .filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    })
    .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
    .slice(0, 12);

  const payload = {
    standardsVersion: OFFICIAL_STANDARDS_VERSION,
    standardsVerifiedDate: OFFICIAL_STANDARDS_VERIFIED_DATE,
    syncedAt: new Date().toISOString(),
    sources: results,
    updates,
  };

  if (stateDir) {
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(path.join(stateDir, 'official-standards-feed.json'), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }

  return payload;
}
