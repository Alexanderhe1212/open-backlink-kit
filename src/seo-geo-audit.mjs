/**
 * Open Backlink Kit v2.0 - Zero-Dependency 12-Point SEO & GEO Page Auditor
 * + Viral Red/Green SVG Scorecard Generator
 *
 * Pure Node.js 18.13+ built-ins only. Shares scoring core with Chrome Extension.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  AI_AND_SEARCH_BOTS,
  AI_SEARCH_BOTS,
  AI_TRAINING_BOTS,
  SEARCH_ENGINE_BOTS,
  TTFB_AI_CLIFF_MS,
  buildPrioritizedJobs,
  countWords,
  decodeHtmlEntities,
  detectCloudflareEmailObfuscation,
  evaluateAiBotAccess,
  evaluateRobotsTxtForBots,
  evaluateSeoGeoCore,
  evaluateTtfbSignal,
  extractHreflangSignals,
  extractSnippetControls,
  parseAttributes,
  sanitizeUrlForDisplay,
  stripHtmlToText,
  stripXmlIllegalChars,
  weightedCharLength,
} from '../chrome-extension/seo-geo-core.js';

import {
  buildAiFixPrompt,
  buildAiGrowthPlanMarkdown,
  buildCheckFixSnippet,
  buildFixPackMarkdown,
  buildJobsFixPrompt,
} from '../chrome-extension/seo-geo-fixes.js';

export {
  AI_AND_SEARCH_BOTS,
  AI_SEARCH_BOTS,
  AI_TRAINING_BOTS,
  SEARCH_ENGINE_BOTS,
  TTFB_AI_CLIFF_MS,
  buildAiFixPrompt,
  buildAiGrowthPlanMarkdown,
  buildCheckFixSnippet,
  buildFixPackMarkdown,
  buildJobsFixPrompt,
  buildPrioritizedJobs,
  countWords,
  decodeHtmlEntities,
  detectCloudflareEmailObfuscation,
  evaluateAiBotAccess,
  evaluateRobotsTxtForBots,
  evaluateTtfbSignal,
  extractHreflangSignals,
  extractSnippetControls,
  parseAttributes,
  sanitizeUrlForDisplay,
  stripHtmlToText,
  stripXmlIllegalChars,
  weightedCharLength,
};

export function evaluateSeoGeoHtml(opts = {}) {
  return evaluateSeoGeoCore(opts);
}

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

async function fetchTextWithCap(url, { timeoutMs = 10000, maxBytes = 5 * 1024 * 1024 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const startedAt = performance.now();
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; OpenBacklinkKit-Auditor/3.3; +https://buyernova.com/tools)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
    });
    const ttfbMs = Math.max(0, Math.round(performance.now() - startedAt));
    const reader = res.body?.getReader?.();
    let text = '';
    if (reader) {
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      text = new TextDecoder('utf-8').decode(merged);
    } else {
      text = (await res.text()).slice(0, maxBytes);
    }
    return {
      ok: true,
      status: res.status,
      finalUrl: res.url || url,
      contentType: res.headers.get('content-type') || '',
      xRobotsTag: res.headers.get('x-robots-tag') || '',
      ttfbMs,
      text,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      finalUrl: url,
      contentType: '',
      xRobotsTag: '',
      ttfbMs: null,
      text: '',
      error: err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Audits either a live HTTP(S) URL or a local HTML file path.
 */
export async function auditTarget(target, opts = {}) {
  if (!target || typeof target !== 'string') {
    throw new Error('Missing target URL or HTML file path');
  }
  const trimmed = target.trim();
  const isUrl = /^https?:\/\//i.test(trimmed);

  if (!isUrl) {
    const resolved = path.resolve(trimmed);
    if (!fs.existsSync(resolved)) {
      throw new Error(`HTML file not found: ${trimmed}`);
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      throw new Error(`Target path is not a file: ${trimmed}`);
    }
    if (opts.allowedRootDir) {
      assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Target HTML file');
      if (!/\.x?html?$/i.test(resolved)) {
        throw new Error('Local audit file must have an .html or .htm extension');
      }
    }
    const html = fs.readFileSync(resolved, 'utf8');
    let siblingRobots = '';
    const robotsCandidate = path.join(path.dirname(resolved), 'robots.txt');
    if (opts.robotsTxt !== undefined) {
      siblingRobots = opts.robotsTxt;
    } else if (fs.existsSync(robotsCandidate)) {
      siblingRobots = fs.readFileSync(robotsCandidate, 'utf8');
    }
    return evaluateSeoGeoCore({
      html,
      url: path.basename(resolved),
      status: 200,
      reachable: true,
      isLocalFile: true,
      contentType: 'text/html',
      robotsTxt: siblingRobots,
      robotsTxtStatus: 200,
      auditedAt: opts.auditedAt,
    });
  }

  const pageRes = await fetchTextWithCap(trimmed, { timeoutMs: opts.timeoutMs || 10000 });
  let robotsTxt = opts.robotsTxt || '';
  let robotsTxtStatus = opts.robotsTxt !== undefined ? 200 : 404;

  if (opts.robotsTxt === undefined && pageRes.ok) {
    try {
      const robotsUrl = new URL('/robots.txt', pageRes.finalUrl || trimmed).href;
      const robRes = await fetchTextWithCap(robotsUrl, { timeoutMs: 3000, maxBytes: 512 * 1024 });
      robotsTxtStatus = robRes.ok ? robRes.status : 0;
      if (robRes.ok && robRes.status >= 200 && robRes.status < 300) {
        robotsTxt = robRes.text;
      }
    } catch {
      robotsTxt = '';
      robotsTxtStatus = 0;
    }
  }

  return evaluateSeoGeoCore({
    html: pageRes.text,
    url: pageRes.finalUrl || trimmed,
    status: pageRes.status,
    reachable: pageRes.ok,
    isLocalFile: false,
    contentType: pageRes.contentType,
    robotsTxt,
    robotsTxtStatus,
    xRobotsTag: pageRes.xRobotsTag,
    ttfbMs: pageRes.ttfbMs,
    auditedAt: opts.auditedAt,
  });
}

export function escapeXml(val) {
  return stripXmlIllegalChars(String(val ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateDisplay(str, maxLen) {
  const clean = stripXmlIllegalChars(String(str || '')).replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 3))}...`;
}

/**
 * Renders a high-contrast 1080x1350 Red/Green SEO & GEO Scorecard SVG.
 * Zero external fonts or assets. Safe XML escaping + query redaction throughout.
 */
export function renderScorecardSvg(report) {
  const width = 1080;
  const height = 1350;
  const score = Math.max(0, Math.min(100, Math.round(Number(report?.score) || 0)));
  const accent = score >= 80 ? '#10B981' : (score >= 55 ? '#F59E0B' : '#EF4444');
  const accentBg = score >= 80 ? '#064E3B' : (score >= 55 ? '#78350F' : '#7F1D1D');
  const safeTarget = sanitizeUrlForDisplay(report?.displayTarget || report?.target || 'Unknown target');
  const targetDisplay = escapeXml(truncateDisplay(safeTarget, 62));
  const dateDisplay = escapeXml(String(report?.auditedAt || new Date().toISOString()).slice(0, 10));
  const passedCount = Math.max(0, Math.round(Number(report?.passedCount) || 0));
  const totalChecks = Math.max(1, Math.round(Number(report?.totalChecks) || 12));
  const grade = escapeXml(report?.grade || 'C');

  const rowsSvg = (report?.checks || []).map((c, idx) => {
    const y = 262 + idx * 76;
    const isPass = Boolean(c.passed);
    const rowStroke = isPass ? '#14532D' : '#7F1D1D';
    const rowFill = isPass ? '#0B221A' : '#241014';
    const badgeFill = isPass ? '#10B981' : '#EF4444';
    const badgeText = isPass ? 'PASS' : 'FAIL';
    const numStr = escapeXml(String(Number(c.number) || idx + 1).padStart(2, '0'));
    const labelStr = escapeXml(truncateDisplay(c.label, 42));
    const valueStr = escapeXml(truncateDisplay(c.value, 32));
    const weightVal = Math.max(0, Math.round(Number(c.weight) || 0));
    const tierTag = c.tier === 'blocker' ? '[BLOCKER]' : '[GEO]';
    const subline = isPass
      ? `${tierTag} Earned +${weightVal} pts (${truncateDisplay(c.standard || 'Official Standard', 48)})`
      : `${tierTag} ${truncateDisplay(c.fix, 76)}`;

    return [
      `  <g transform="translate(48, ${y})">`,
      `    <rect x="0" y="0" width="984" height="66" rx="12" fill="${rowFill}" stroke="${rowStroke}" stroke-width="1.5" />`,
      `    <rect x="16" y="15" width="76" height="36" rx="8" fill="${badgeFill}" />`,
      `    <text x="54" y="39" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="800" fill="#06111C">${badgeText}</text>`,
      `    <text x="112" y="29" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="19" font-weight="700" fill="#F8FAFC">#${numStr}  ${labelStr}</text>`,
      `    <text x="112" y="51" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="13.5" font-weight="500" fill="${isPass ? '#86EFAC' : '#FCA5A5'}">${escapeXml(subline)}</text>`,
      `    <rect x="740" y="14" width="228" height="38" rx="8" fill="#0F172A" stroke="#334155" stroke-width="1" />`,
      `    <text x="854" y="38" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14.5" font-weight="600" fill="#E2E8F0">${valueStr}</text>`,
      `  </g>`,
    ].join('\n');
  }).join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="SEO and GEO Readiness Scorecard">`,
    `  <rect width="${width}" height="${height}" fill="#090F1D" />`,
    `  <rect x="20" y="20" width="1040" height="1310" rx="28" fill="#0F172A" stroke="#1E293B" stroke-width="3" />`,
    `  <g transform="translate(48, 48)">`,
    `    <rect x="0" y="0" width="984" height="192" rx="20" fill="#1E293B" stroke="#334155" stroke-width="1.5" />`,
    `    <rect x="28" y="26" width="286" height="32" rx="16" fill="#0F172A" stroke="#38BDF8" stroke-width="1.2" />`,
    `    <text x="171" y="47" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1.2" fill="#38BDF8">SEO &amp; GEO READINESS SCORECARD</text>`,
    `    <text x="28" y="96" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="26" font-weight="800" fill="#F8FAFC">${targetDisplay}</text>`,
    `    <text x="28" y="132" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="17" font-weight="500" fill="#94A3B8">Zero-JS Static HTML + Bing/Copilot Grounding + AI Crawler Check</text>`,
    `    <text x="28" y="164" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="15" font-weight="600" fill="#CBD5E1">Passed ${passedCount}/${totalChecks} checks  |  Audited ${dateDisplay}</text>`,
    `    <rect x="758" y="24" width="202" height="144" rx="18" fill="${accentBg}" stroke="${accent}" stroke-width="2.5" />`,
    `    <text x="859" y="88" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="56" font-weight="900" fill="#FFFFFF">${score}</text>`,
    `    <text x="859" y="116" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="700" fill="#E2E8F0">OUT OF 100</text>`,
    `    <text x="859" y="148" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="16" font-weight="800" fill="${accent}">GRADE ${grade}</text>`,
    `  </g>`,
    rowsSvg,
    `  <g transform="translate(48, 1264)">`,
    `    <line x1="0" y1="0" x2="984" y2="0" stroke="#1E293B" stroke-width="2" />`,
    `    <text x="492" y="36" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="17" font-weight="600" fill="#94A3B8">Audited with open-backlink-kit v3.3 · Free tools at buyernova.com/tools</text>`,
    `  </g>`,
    `</svg>`,
    '',
  ].join('\n');
}

export function writeScorecardSvg(report, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.svg')) {
    throw new Error('Scorecard output path must end with .svg');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Scorecard SVG output');
  }
  const svg = renderScorecardSvg(report);
  fs.writeFileSync(resolved, svg, 'utf8');
  return resolved;
}

export function writeFixPackMarkdown(report, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.md')) {
    throw new Error('Fix pack output path must end with .md');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Fix pack Markdown output');
  }
  const md = buildFixPackMarkdown(report);
  fs.writeFileSync(resolved, md, 'utf8');
  return resolved;
}

export function writeGrowthPlanMarkdown(report, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.md')) {
    throw new Error('Growth plan output path must end with .md');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Growth plan Markdown output');
  }
  const md = buildAiGrowthPlanMarkdown(report, {
    businessGoal: opts.businessGoal,
    targetAudience: opts.targetAudience,
    lang: opts.lang,
    officialUpdates: opts.officialUpdates,
  });
  fs.writeFileSync(resolved, md, 'utf8');
  return resolved;
}

export function writeFixPromptTxt(report, outputPath, opts = {}) {
  const resolved = path.resolve(String(outputPath || '').trim());
  if (!resolved.toLowerCase().endsWith('.txt')) {
    throw new Error('Fix prompt output path must end with .txt');
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (opts.allowedRootDir) {
    assertWithinWorkspaceIfRequired(resolved, opts.allowedRootDir, 'Fix prompt output');
  }
  const txt = buildJobsFixPrompt(report, {
    lang: opts.lang,
    businessGoal: opts.businessGoal,
  });
  fs.writeFileSync(resolved, txt, 'utf8');
  return resolved;
}

export function formatAuditReportText(report) {
  const displayTarget = report.displayTarget || sanitizeUrlForDisplay(report.target);
  const ttfbText = report.edgeSignals?.ttfb?.measured ? ` | TTFB: ${report.edgeSignals.ttfb.ms}ms` : '';
  const dualText = Number.isFinite(report.seoHealthScore) && Number.isFinite(report.aiVisibilityScore)
    ? `SEO Health: ${report.seoHealthScore}/100 (${report.seoHealthGrade}) | AI Visibility: ${report.aiVisibilityScore}/100 (${report.aiVisibilityGrade})${ttfbText}`
    : '';
  const lines = [
    `=== SEO & GEO 12-Point Audit: ${displayTarget} ===`,
    `Score: ${report.score}/100 (Grade ${report.grade}) | Passed: ${report.passedCount}/${report.totalChecks} | Audited: ${String(report.auditedAt).slice(0, 19)}Z`,
    ...(dualText ? [dualText] : []),
    '',
  ];
  for (const c of report.checks) {
    const statusTag = c.passed ? '[PASS]' : '[FAIL]';
    const num = String(c.number).padStart(2, '0');
    lines.push(`${statusTag} #${num} ${c.label.padEnd(33)} | ${c.value}`);
    if (!c.passed) {
      lines.push(`       Fix: ${c.fix}`);
    }
  }
  if (Array.isArray(report.jobs) && report.jobs.length > 0) {
    lines.push('', `Prioritized Business-Impact Jobs (${report.jobs.length}):`);
    for (const j of report.jobs.slice(0, 5)) {
      lines.push(`- ${j.id} [${j.severity.toUpperCase()}] ${j.title} (Owner: ${j.owner}, Priority: ${j.priorityScore})`);
    }
  }
  if (report.failedCount === 0 && (!report.jobs || report.jobs.length === 0)) {
    lines.push('', 'All SEO & GEO signals passed. Ready for search indexing and AI citations.');
  } else {
    lines.push('', `Action required: fix ${report.failedCount} failed signal(s) above, then lock the URL for 90 days.`);
  }
  return lines.join('\n');
}
