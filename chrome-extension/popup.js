/**
 * SEO & GEO One-Click Auditor (Manifest V3 Popup)
 * Maintained by BuyerNova (https://buyernova.com/tools) | MIT License
 * Zero external dependencies. Shares scoring core with CLI & MCP Server.
 */
import {
  AI_AND_SEARCH_BOTS,
  countWords,
  evaluateRobotsTxtForBots,
  evaluateSeoGeoCore,
  sanitizeUrlForDisplay,
  weightedCharLength,
} from './seo-geo-core.js';
import {
  buildAiFixPrompt,
  buildAiGrowthPlanMarkdown,
  buildCheckFixSnippet,
  buildFixPackMarkdown,
  buildJobsFixPrompt,
} from './seo-geo-fixes.js';
import {
  aggregateSiteAudit,
  buildLlmsTxt,
  buildPlainLanguageSitePlan,
  extractSameOriginLinks,
  parseSitemapXml,
  renderSiteAuditHtmlReport,
  selectBalancedUrls,
} from './site-audit-core.js';

export {
  AI_AND_SEARCH_BOTS as AI_BOTS,
  buildAiFixPrompt,
  buildAiGrowthPlanMarkdown,
  buildCheckFixSnippet,
  buildFixPackMarkdown,
  buildJobsFixPrompt,
  countWords,
  evaluateRobotsTxtForBots as evaluateRobotsTxt,
  sanitizeUrlForDisplay,
  weightedCharLength as weightedLength,
};

export function auditPageSnapshot(snapshot) {
  return evaluateSeoGeoCore({
    html: snapshot?.rawHtml || '',
    url: snapshot?.url || '',
    status: Number(snapshot?.status) || 0,
    reachable: Boolean(snapshot?.reachable),
    isLocalFile: false,
    contentType: snapshot?.contentType ?? 'text/html',
    robotsTxt: snapshot?.robotsTxt || '',
    robotsTxtStatus: snapshot?.robotsTxtStatus !== undefined ? Number(snapshot.robotsTxtStatus) : 200,
    xRobotsTag: snapshot?.xRobotsTag || '',
    rawFetchFailed: Boolean(snapshot?.rawFetchFailed),
    domStats: snapshot?.domStats || null,
    ttfbMs: snapshot?.ttfbMs ?? null,
  });
}

function normalizeHost(rawUrl) {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Self-contained function serialized and injected into the active tab via chrome.scripting.
 * Uses unauthenticated fetch (`credentials: 'omit'`) with active streaming body cap and timeout
 * so results reflect what search/AI crawlers receive and never stall on streaming responses.
 */
export async function collectInPageSnapshot() {
  const countDomWords = (txt) => {
    const clean = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 0;
    let cjk = 0;
    let nonCjk = '';
    for (const ch of clean) {
      const cp = ch.codePointAt(0) || 0;
      if (
        (cp >= 0x2e80 && cp <= 0x9fff) ||
        (cp >= 0xf900 && cp <= 0xfaff) ||
        (cp >= 0xff01 && cp <= 0xff60) ||
        (cp >= 0xac00 && cp <= 0xd7af) ||
        (cp >= 0x3040 && cp <= 0x30ff)
      ) {
        cjk++;
        nonCjk += ' ';
      } else {
        nonCjk += ch;
      }
    }
    const m = nonCjk.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
    return (m ? m.length : 0) + cjk;
  };

  const readStreamCapped = async (res, maxBytes) => {
    const reader = res.body && res.body.getReader ? res.body.getReader() : null;
    if (!reader) {
      const t = await res.text();
      return t.slice(0, maxBytes);
    }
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
    return new TextDecoder('utf-8').decode(merged);
  };

  const canonicalEl = document.querySelector('head link[rel~="canonical"]');
  const domStats = {
    domTitle: document.title || '',
    domH1Count: document.querySelectorAll('h1').length,
    domWords: countDomWords(document.body ? document.body.innerText : ''),
    domTableCount: document.querySelectorAll('table').length,
    domJsonLdCount: document.querySelectorAll('script[type="application/ld+json"]').length,
    domCanonical: canonicalEl ? String(canonicalEl.getAttribute('href') || '').trim() : '',
  };

  let ttfbMs = null;
  try {
    const navEntries = performance.getEntriesByType('navigation');
    const nav = navEntries && navEntries[0];
    if (nav && Number.isFinite(nav.responseStart) && Number.isFinite(nav.requestStart) && nav.responseStart >= nav.requestStart) {
      ttfbMs = Math.round(nav.responseStart - nav.requestStart);
    }
  } catch {
    ttfbMs = null;
  }

  let rawHtml = '';
  let status = 0;
  let reachable = false;
  let contentType = '';
  let xRobotsTag = '';
  let rawFetchFailed = false;
  let usedSessionAuthFallback = false;

  if (/^https?:$/i.test(location.protocol)) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      let res = await fetch(location.href, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        signal: ctrl.signal,
        headers: { Accept: 'text/html,application/xhtml+xml' },
      });
      if (res.status === 401 || res.status === 403) {
        res = await fetch(location.href, {
          method: 'GET',
          cache: 'no-store',
          credentials: 'same-origin',
          signal: ctrl.signal,
          headers: { Accept: 'text/html,application/xhtml+xml' },
        });
        usedSessionAuthFallback = true;
      }
      status = res.status;
      reachable = res.status >= 200 && res.status < 300;
      contentType = res.headers.get('content-type') || '';
      xRobotsTag = res.headers.get('x-robots-tag') || '';
      rawHtml = await readStreamCapped(res, 2 * 1024 * 1024);
    } catch {
      rawFetchFailed = true;
      status = 0;
      reachable = false;
      rawHtml = '';
    } finally {
      clearTimeout(timer);
    }
  } else {
    rawFetchFailed = true;
  }

  let robotsTxt = '';
  let robotsTxtStatus = 404;
  if (/^https?:$/i.test(location.protocol) && !rawFetchFailed) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const robUrl = new URL('/robots.txt', location.origin).href;
      const robRes = await fetch(robUrl, {
        cache: 'no-store',
        credentials: 'omit',
        signal: ctrl.signal,
      });
      robotsTxtStatus = robRes.status;
      if (robRes.ok) {
        robotsTxt = await readStreamCapped(robRes, 256 * 1024);
      }
    } catch {
      robotsTxt = '';
      robotsTxtStatus = 0;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    url: location.href,
    rawHtml,
    status,
    reachable,
    contentType,
    xRobotsTag,
    robotsTxt,
    robotsTxtStatus,
    rawFetchFailed,
    usedSessionAuthFallback,
    domStats,
    ttfbMs,
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(str, maxChars) {
  const s = String(str || '').replace(/\s+/g, ' ').trim();
  return s.length <= maxChars ? s : `${s.slice(0, Math.max(0, maxChars - 3))}...`;
}

function renderScorecardPngDataUrl(report, usedSessionAuthFallback = false) {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090F1D';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 20, 20, 1040, 1310, 28);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1E293B';
  ctx.stroke();

  drawRoundedRect(ctx, 48, 48, 984, 192, 20);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#334155';
  ctx.stroke();

  drawRoundedRect(ctx, 76, 74, 300, 32, 16);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#38BDF8';
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SEO & GEO READINESS SCORECARD', 226, 95);

  const safeTarget = sanitizeUrlForDisplay(report.displayTarget || report.target);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 25px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(truncateText(safeTarget, 56), 76, 142);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  let ssrLine = `SSR Static HTML Verified (${report.staticWords} static words vs ${report.domWords} DOM words)`;
  if (report.rawFetchFailed) {
    ssrLine = 'Raw HTTP Fetch Unavailable (Static checks unverified)';
  } else if (report.csrRisk) {
    ssrLine = `CSR Hydration Gap Detected (${report.staticWords} static vs ${report.domWords} DOM words)`;
  } else if (usedSessionAuthFallback) {
    ssrLine = `Authenticated Session HTML (${report.staticWords} static words; public bots see 401/403)`;
  }
  ctx.fillText(ssrLine, 76, 176);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `Passed ${report.passedCount}/${report.totalChecks} checks  |  Audited ${report.auditedAt.slice(0, 10)}`,
    76,
    208,
  );

  const accent = report.score >= 80 ? '#10B981' : (report.score >= 55 ? '#F59E0B' : '#EF4444');
  const accentBg = report.score >= 80 ? '#064E3B' : (report.score >= 55 ? '#78350F' : '#7F1D1D');
  drawRoundedRect(ctx, 806, 72, 202, 144, 18);
  ctx.fillStyle = accentBg;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(String(report.score), 907, 136);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('OUT OF 100', 907, 164);

  ctx.fillStyle = accent;
  ctx.font = '800 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`GRADE ${report.grade}`, 907, 196);

  report.checks.forEach((c, idx) => {
    const y = 262 + idx * 76;
    const isPass = c.passed;

    drawRoundedRect(ctx, 48, y, 984, 66, 12);
    ctx.fillStyle = isPass ? '#0B221A' : '#241014';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isPass ? '#14532D' : '#7F1D1D';
    ctx.stroke();

    drawRoundedRect(ctx, 64, y + 15, 76, 36, 8);
    ctx.fillStyle = isPass ? '#10B981' : '#EF4444';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#06111C';
    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(isPass ? 'PASS' : 'FAIL', 102, y + 39);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 19px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const numStr = String(c.number).padStart(2, '0');
    ctx.fillText(`#${numStr}  ${truncateText(c.label, 40)}`, 160, y + 29);

    ctx.fillStyle = isPass ? '#86EFAC' : '#FCA5A5';
    ctx.font = '500 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const tierTag = c.tier === 'blocker' ? '[BLOCKER]' : '[GEO]';
    ctx.fillText(
      isPass ? `${tierTag} Earned +${c.weight} pts` : `${tierTag} ${truncateText(c.fix, 70)}`,
      160,
      y + 51,
    );

    drawRoundedRect(ctx, 788, y + 14, 228, 38, 8);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(truncateText(c.value, 26), 902, y + 38);
  });

  ctx.beginPath();
  ctx.moveTo(48, 1264);
  ctx.lineTo(1032, 1264);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1E293B';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('Audited with open-backlink-kit v3.3 · Free tools at buyernova.com/tools', 540, 1300);

  return canvas.toDataURL('image/png');
}

function initPopupUi() {
  const targetUrlEl = document.getElementById('target-url');
  const summaryLineEl = document.getElementById('summary-line');
  const dualScoresRowEl = document.getElementById('dual-scores-row');
  const seoHealthPillEl = document.getElementById('seo-health-pill');
  const aiVisibilityPillEl = document.getElementById('ai-visibility-pill');
  const ttfbPillEl = document.getElementById('ttfb-pill');
  const hydrationBadgeEl = document.getElementById('hydration-badge');
  const edgeBadgeEl = document.getElementById('edge-badge');
  const deltaBadgeEl = document.getElementById('delta-badge');
  const scoreBoxEl = document.getElementById('score-box');
  const scoreValueEl = document.getElementById('score-value');
  const scoreSubEl = document.getElementById('score-sub');
  const toolbarEl = document.getElementById('toolbar');
  const contextBarEl = document.getElementById('context-bar');
  const businessGoalInput = document.getElementById('business-goal-input');
  const langToggleBtn = document.getElementById('lang-toggle-btn');
  const siteLimitSelect = document.getElementById('site-limit-select');
  const scanSiteBtn = document.getElementById('scan-site-btn');
  const jobsPanelEl = document.getElementById('jobs-panel');
  const sitePanelEl = document.getElementById('site-panel');
  const checksListEl = document.getElementById('checks-list');
  const downloadBtn = document.getElementById('download-png-btn');
  const copyAiPromptBtn = document.getElementById('copy-ai-prompt-btn');
  const downloadFixPromptBtn = document.getElementById('download-fix-prompt-btn');
  const downloadGrowthBtn = document.getElementById('download-growth-btn');
  const downloadFixPackBtn = document.getElementById('download-fixpack-btn');
  const rerunBtn = document.getElementById('rerun-btn');

  let latestReport = null;
  let latestAuthFallback = false;
  let uiLang = 'en';
  try {
    const savedLang = localStorage.getItem('obk_lang');
    if (savedLang === 'zh' || savedLang === 'en') uiLang = savedLang;
    const savedGoal = localStorage.getItem('obk_goal');
    if (savedGoal && businessGoalInput) businessGoalInput.value = savedGoal;
    const savedLimit = localStorage.getItem('obk_site_limit');
    if (savedLimit && siteLimitSelect && ['10', '25', '50', '100'].includes(savedLimit)) {
      siteLimitSelect.value = savedLimit;
    }
  } catch {
    // Ignore storage restriction
  }

  const UI_STRINGS = {
    en: {
      toggleLang: '中文',
      scanSite: '🌐 Scan Site',
      scanningSite: 'Scanning...',
      rerun: 'Re-scan',
      copyPrompt: '✨ Copy AI Fix Prompt',
      downloadFixPrompt: '📥 Download fix-prompt.txt',
      growthPlan: '🚀 30d AI Growth Plan',
      fixPack: 'Fix Pack (.md)',
      cardPng: 'Card (PNG)',
      fixCode: 'Fix Code',
      hide: 'Hide',
      copyCode: 'Copy Code',
      copied: 'Copied!',
      goalPlaceholder: 'Optional: Your product / target buyer (customizes AI plan)...',
    },
    zh: {
      toggleLang: 'EN',
      scanSite: '🌐 扫描全站',
      scanningSite: '扫描中...',
      rerun: '重新体检',
      copyPrompt: '✨ 复制 AI 修复提示词',
      downloadFixPrompt: '📥 下载 fix-prompt.txt',
      growthPlan: '🚀 30天AI增长方案',
      fixPack: '修复包 (.md)',
      cardPng: '体检卡 (PNG)',
      fixCode: '修复代码',
      hide: '收起',
      copyCode: '复制代码',
      copied: '已复制!',
      goalPlaceholder: '选填：一句话描述你的业务/目标客户 (自动定制 AI 增长方案)...',
    },
  };

  function applyUiLanguage() {
    const t = UI_STRINGS[uiLang];
    if (langToggleBtn) langToggleBtn.textContent = t.toggleLang;
    if (scanSiteBtn) scanSiteBtn.textContent = t.scanSite;
    if (rerunBtn) rerunBtn.textContent = t.rerun;
    if (copyAiPromptBtn) copyAiPromptBtn.textContent = t.copyPrompt;
    if (downloadFixPromptBtn) downloadFixPromptBtn.textContent = t.downloadFixPrompt;
    if (downloadGrowthBtn) downloadGrowthBtn.textContent = t.growthPlan;
    if (downloadFixPackBtn) downloadFixPackBtn.textContent = t.fixPack;
    if (downloadBtn) downloadBtn.textContent = t.cardPng;
    if (businessGoalInput) businessGoalInput.placeholder = t.goalPlaceholder;
  }
  applyUiLanguage();

  async function copyTextWithFeedback(text, btn, defaultLabel) {
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = UI_STRINGS[uiLang].copied;
      setTimeout(() => {
        btn.textContent = defaultLabel;
      }, 1400);
    } catch {
      btn.textContent = 'Error';
    }
  }

  function renderReport(report, usedSessionAuthFallback) {
    latestReport = report;
    latestAuthFallback = Boolean(usedSessionAuthFallback);
    targetUrlEl.textContent = report.displayTarget || sanitizeUrlForDisplay(report.target);
    summaryLineEl.textContent = report.blockerFailedCount > 0
      ? (uiLang === 'zh'
        ? `通过 ${report.passedCount}/${report.totalChecks} · ⚠️ ${report.blockerFailedCount} 项收录红线失败`
        : `Passed ${report.passedCount}/${report.totalChecks} · ${report.blockerFailedCount} Indexing Blocker(s)`)
      : (uiLang === 'zh'
        ? `通过 ${report.passedCount}/${report.totalChecks} 项官方信号 (等级 ${report.grade})`
        : `Passed ${report.passedCount}/${report.totalChecks} signals (Grade ${report.grade})`);

    scoreValueEl.textContent = String(report.score);
    scoreSubEl.textContent = `GRADE ${report.grade}`;
    scoreBoxEl.className = `score-box ${
      report.score >= 80 ? 'score-green' : (report.score >= 55 ? 'score-amber' : 'score-red')
    }`;

    const pillClass = (val) => (val >= 80 ? 'dual-pill dual-pill-green' : (val >= 55 ? 'dual-pill dual-pill-amber' : 'dual-pill dual-pill-red'));
    if (dualScoresRowEl && seoHealthPillEl && aiVisibilityPillEl) {
      dualScoresRowEl.classList.remove('hidden');
      const seoSc = Number.isFinite(report.seoHealthScore) ? report.seoHealthScore : report.score;
      const aiSc = Number.isFinite(report.aiVisibilityScore) ? report.aiVisibilityScore : report.score;
      seoHealthPillEl.textContent = `SEO ${seoSc}/100`;
      seoHealthPillEl.className = pillClass(seoSc);
      aiVisibilityPillEl.textContent = `AI ${aiSc}/100`;
      aiVisibilityPillEl.className = pillClass(aiSc);
      if (ttfbPillEl) {
        const ttfb = report.edgeSignals?.ttfb;
        if (ttfb && ttfb.measured) {
          ttfbPillEl.classList.remove('hidden');
          ttfbPillEl.textContent = `TTFB ${ttfb.ms}ms`;
          ttfbPillEl.className = ttfb.overAiCliff
            ? 'dual-pill dual-pill-red'
            : (ttfb.status === 'warn' ? 'dual-pill dual-pill-amber' : 'dual-pill dual-pill-green');
        } else {
          ttfbPillEl.classList.add('hidden');
        }
      }
    }

    hydrationBadgeEl.classList.remove('hidden', 'hydration-ok', 'hydration-warn');
    if (report.rawFetchFailed) {
      hydrationBadgeEl.classList.add('hydration-warn');
      hydrationBadgeEl.textContent = 'Raw HTTP fetch unavailable (static checks marked unverified)';
    } else if (usedSessionAuthFallback) {
      hydrationBadgeEl.classList.add('hydration-warn');
      hydrationBadgeEl.textContent = 'Auth-gated page (public crawlers see 401/403; audited with session cookies)';
    } else if (report.parity?.csrStarvation || report.csrRisk) {
      hydrationBadgeEl.classList.add('hydration-warn');
      const pct = report.parity ? ` (${report.parity.wordParityPct}% parity)` : '';
      hydrationBadgeEl.textContent = `CSR Parity Risk: ${report.staticWords} raw vs ${report.domWords} DOM words${pct}`;
    } else {
      hydrationBadgeEl.classList.add('hydration-ok');
      const pct = report.parity ? ` · ${report.parity.wordParityPct}% parity` : '';
      hydrationBadgeEl.textContent = `Raw vs DOM Verified: ${report.staticWords}/${report.domWords} words${pct}`;
    }

    if (edgeBadgeEl) {
      const edgeAlerts = [];
      if (report.edgeSignals?.cloudflareEmailObfuscation?.detected) {
        edgeAlerts.push(uiLang === 'zh' ? 'Cloudflare 邮箱混淆 (/cdn-cgi/)' : 'CF Email Obfuscation (/cdn-cgi/)');
      }
      if (report.edgeSignals?.ttfb?.overAiCliff) {
        edgeAlerts.push(`TTFB ${report.edgeSignals.ttfb.ms}ms >= 1800ms AI Cliff`);
      }
      if (report.edgeSignals?.snippetControls?.hasNosnippet || report.edgeSignals?.snippetControls?.hasMaxSnippetZero) {
        edgeAlerts.push('nosnippet active');
      }
      if (edgeAlerts.length > 0) {
        edgeBadgeEl.classList.remove('hidden');
        edgeBadgeEl.textContent = `Edge/AI Alert: ${edgeAlerts.join(' | ')}`;
      } else {
        edgeBadgeEl.classList.add('hidden');
      }
    }

    if (jobsPanelEl) {
      const jobs = Array.isArray(report.jobs) ? report.jobs : [];
      if (jobs.length > 0) {
        jobsPanelEl.classList.remove('hidden');
        jobsPanelEl.textContent = '';
        const jHead = document.createElement('div');
        jHead.className = 'jobs-panel-head';
        jHead.textContent = uiLang === 'zh'
          ? `🎯 优先级修复任务 (${jobs.length} 项 · 按业务影响排序)`
          : `🎯 Prioritized Impact Jobs (${jobs.length} · ranked by impact)`;
        jobsPanelEl.appendChild(jHead);
        for (const j of jobs.slice(0, 3)) {
          const item = document.createElement('div');
          item.className = 'job-item';
          const pill = document.createElement('span');
          pill.className = `job-id-pill ${j.severity === 'critical' ? 'job-sev-critical' : (j.severity === 'high' ? 'job-sev-high' : '')}`;
          pill.textContent = j.id;
          const title = document.createElement('span');
          title.textContent = j.title;
          item.appendChild(pill);
          item.appendChild(title);
          jobsPanelEl.appendChild(item);
        }
      } else {
        jobsPanelEl.classList.add('hidden');
      }
    }

    if (deltaBadgeEl && report.target && /^https?:\/\//i.test(report.target)) {
      try {
        const histKey = 'obk_score_history_v1';
        const hist = JSON.parse(localStorage.getItem(histKey) || '{}');
        const cleanKey = report.displayTarget || report.target;
        const prev = hist[cleanKey];
        if (prev && Number.isFinite(prev.firstScore)) {
          const diff = report.score - prev.firstScore;
          if (diff > 0) {
            deltaBadgeEl.className = 'hydration-badge hydration-ok';
            deltaBadgeEl.textContent = uiLang === 'zh'
              ? `🎉 整改生效：+${diff} 分 (${prev.firstScore} → ${report.score})`
              : `🎉 Improved +${diff} pts (${prev.firstScore} -> ${report.score})`;
          } else if (diff < 0) {
            deltaBadgeEl.className = 'hydration-badge hydration-warn';
            deltaBadgeEl.textContent = uiLang === 'zh'
              ? `⚠️ 较首次下降 ${diff} 分 (${prev.firstScore} → ${report.score})`
              : `Score ${diff} pts vs baseline (${prev.firstScore} -> ${report.score})`;
          } else {
            deltaBadgeEl.className = 'hydration-badge hydration-ok';
            deltaBadgeEl.textContent = uiLang === 'zh'
              ? `📌 已存基线 ${prev.firstScore} 分 · 修复后点重新体检看提升`
              : `Baseline ${prev.firstScore}/100 saved · fix & re-scan to track delta`;
          }
          prev.lastScore = report.score;
          prev.lastAt = new Date().toISOString();
        } else {
          hist[cleanKey] = { firstScore: report.score, lastScore: report.score, firstAt: new Date().toISOString() };
          const keys = Object.keys(hist);
          if (keys.length > 100) delete hist[keys[0]];
          deltaBadgeEl.className = 'hydration-badge hydration-ok';
          deltaBadgeEl.textContent = uiLang === 'zh'
            ? `📌 已记录首次基线 ${report.score} 分 · 整改后点重新体检对比提升`
            : `Baseline ${report.score}/100 saved · fix & re-scan to see progress`;
        }
        localStorage.setItem(histKey, JSON.stringify(hist));
      } catch {
        deltaBadgeEl.classList.add('hidden');
      }
    }

    if (contextBarEl) contextBarEl.classList.remove('hidden');
    toolbarEl.classList.remove('hidden');
    checksListEl.textContent = '';

    for (const c of report.checks) {
      const row = document.createElement('div');
      row.className = `check-row ${c.passed ? 'check-pass' : 'check-fail'}`;

      const top = document.createElement('div');
      top.className = 'check-top';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'check-title-wrap';

      const pill = document.createElement('span');
      pill.className = `status-pill ${c.passed ? 'pill-pass' : 'pill-fail'}`;
      pill.textContent = c.passed ? 'PASS' : 'FAIL';

      const label = document.createElement('span');
      label.className = 'check-label';
      label.textContent = `#${String(c.number).padStart(2, '0')} ${c.label}`;

      titleWrap.appendChild(pill);
      titleWrap.appendChild(label);

      const val = document.createElement('span');
      val.className = 'check-value';
      val.textContent = c.value;

      top.appendChild(titleWrap);
      top.appendChild(val);
      row.appendChild(top);

      if (!c.passed) {
        const snippet = buildCheckFixSnippet(c, report);
        const fixRow = document.createElement('div');
        fixRow.className = 'check-fix-row';

        const fixTxt = document.createElement('div');
        fixTxt.className = 'check-fix-text';
        const tierPrefix = c.tier === 'blocker'
          ? (uiLang === 'zh' ? '[收录红线] ' : '[BLOCKER] ')
          : '[GEO] ';
        fixTxt.textContent = `${tierPrefix}${c.fix} (${c.standard || 'Google & Bing Official'})`;

        const drawer = document.createElement('div');
        drawer.className = 'fix-drawer hidden';

        const drawerHead = document.createElement('div');
        drawerHead.className = 'fix-drawer-head';
        const howTo = document.createElement('span');
        howTo.textContent = snippet.howToApply;
        const copyCodeBtn = document.createElement('button');
        copyCodeBtn.type = 'button';
        copyCodeBtn.className = 'copy-fix-btn';
        copyCodeBtn.textContent = UI_STRINGS[uiLang].copyCode;
        copyCodeBtn.addEventListener('click', () => {
          copyTextWithFeedback(snippet.code, copyCodeBtn, UI_STRINGS[uiLang].copyCode);
        });
        drawerHead.appendChild(howTo);
        drawerHead.appendChild(copyCodeBtn);

        const pre = document.createElement('pre');
        pre.className = 'fix-code-pre';
        pre.textContent = snippet.code;

        drawer.appendChild(drawerHead);
        drawer.appendChild(pre);

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'copy-fix-btn';
        toggleBtn.textContent = UI_STRINGS[uiLang].fixCode;
        toggleBtn.addEventListener('click', () => {
          const isHidden = drawer.classList.toggle('hidden');
          toggleBtn.textContent = isHidden ? UI_STRINGS[uiLang].fixCode : UI_STRINGS[uiLang].hide;
        });

        fixRow.appendChild(fixTxt);
        fixRow.appendChild(toggleBtn);
        row.appendChild(fixRow);
        row.appendChild(drawer);
      }

      checksListEl.appendChild(row);
    }
  }

  function renderError(message) {
    if (contextBarEl) contextBarEl.classList.add('hidden');
    if (dualScoresRowEl) dualScoresRowEl.classList.add('hidden');
    if (edgeBadgeEl) edgeBadgeEl.classList.add('hidden');
    if (jobsPanelEl) jobsPanelEl.classList.add('hidden');
    toolbarEl.classList.add('hidden');
    hydrationBadgeEl.classList.add('hidden');
    scoreBoxEl.className = 'score-box score-neutral';
    scoreValueEl.textContent = '--';
    scoreSubEl.textContent = 'N/A';
    summaryLineEl.textContent = 'Cannot inspect this tab';
    checksListEl.textContent = '';
    const msg = document.createElement('div');
    msg.className = 'state-msg';
    msg.textContent = message;
    checksListEl.appendChild(msg);
  }

  async function runActiveTabAudit() {
    checksListEl.textContent = '';
    const loading = document.createElement('div');
    loading.className = 'state-msg';
    loading.textContent = 'Comparing raw server HTML vs live DOM...';
    checksListEl.appendChild(loading);

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id || !tab.url) {
        renderError('Open any http:// or https:// webpage and click the extension icon to audit.');
        return;
      }
      targetUrlEl.textContent = sanitizeUrlForDisplay(tab.url);
      if (/^(chrome|chrome-extension|edge|about|view-source):/i.test(tab.url) || tab.url.includes('chromewebstore.google.com')) {
        renderError('Browser internal pages and Chrome Web Store restrict extension scripts. Open any regular website to audit.');
        return;
      }

      const injected = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: collectInPageSnapshot,
      });
      const snapshot = injected && injected[0] && injected[0].result;
      if (!snapshot) {
        renderError('Unable to read page snapshot. Reload the webpage and try again.');
        return;
      }
      const report = auditPageSnapshot(snapshot);
      renderReport(report, snapshot.usedSessionAuthFallback);
    } catch (err) {
      renderError(`Audit blocked on this page: ${err.message || 'Unknown error'}`);
    }
  }

  downloadBtn.addEventListener('click', () => {
    if (!latestReport) return;
    const dataUrl = renderScorecardPngDataUrl(latestReport, latestAuthFallback);
    const host = normalizeHost(latestReport.target) || 'page';
    const safeHost = host.replace(/[^a-z0-9.-]/gi, '-');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `seo-geo-scorecard-${safeHost}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  if (businessGoalInput) {
    businessGoalInput.addEventListener('input', () => {
      try {
        localStorage.setItem('obk_goal', businessGoalInput.value);
      } catch {
        // Ignore storage restriction
      }
    });
  }

  if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
      uiLang = uiLang === 'en' ? 'zh' : 'en';
      try {
        localStorage.setItem('obk_lang', uiLang);
      } catch {
        // Ignore storage restriction
      }
      applyUiLanguage();
      if (latestReport) renderReport(latestReport, latestAuthFallback);
    });
  }

  copyAiPromptBtn.addEventListener('click', () => {
    if (!latestReport) return;
    const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
    const promptText = buildJobsFixPrompt(latestReport, { lang: uiLang, businessGoal: goal });
    copyTextWithFeedback(promptText, copyAiPromptBtn, UI_STRINGS[uiLang].copyPrompt);
  });

  if (downloadFixPromptBtn) {
    downloadFixPromptBtn.addEventListener('click', () => {
      if (!latestReport) return;
      const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
      const txt = buildJobsFixPrompt(latestReport, { lang: uiLang, businessGoal: goal });
      const host = normalizeHost(latestReport.target) || 'page';
      const safeHost = host.replace(/[^a-z0-9.-]/gi, '-');
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fix-prompt-${safeHost}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      copyTextWithFeedback(txt, downloadFixPromptBtn, UI_STRINGS[uiLang].downloadFixPrompt);
    });
  }

  downloadGrowthBtn.addEventListener('click', () => {
    if (!latestReport) return;
    const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
    const md = buildAiGrowthPlanMarkdown(latestReport, { lang: uiLang, businessGoal: goal });
    const host = normalizeHost(latestReport.target) || 'page';
    const safeHost = host.replace(/[^a-z0-9.-]/gi, '-');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seo-geo-30d-growth-plan-${safeHost}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    copyTextWithFeedback(md, downloadGrowthBtn, UI_STRINGS[uiLang].growthPlan);
  });

  downloadFixPackBtn.addEventListener('click', () => {
    if (!latestReport) return;
    const md = buildFixPackMarkdown(latestReport);
    const host = normalizeHost(latestReport.target) || 'page';
    const safeHost = host.replace(/[^a-z0-9.-]/gi, '-');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seo-geo-fix-pack-${safeHost}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  rerunBtn.addEventListener('click', () => {
    if (sitePanelEl) sitePanelEl.classList.add('hidden');
    runActiveTabAudit();
  });

  async function runWholeSiteScan() {
    if (!sitePanelEl || !scanSiteBtn) return;
    const requestedLimit = Math.min(100, Math.max(5, Number(siteLimitSelect?.value) || 10));
    scanSiteBtn.textContent = UI_STRINGS[uiLang].scanningSite;
    scanSiteBtn.disabled = true;
    sitePanelEl.classList.remove('hidden');
    sitePanelEl.textContent = uiLang === 'zh'
      ? `正在读取 sitemap.xml 并并发扫描整站（上限 ${requestedLimit} 页）...`
      : `Reading sitemap.xml & scanning up to ${requestedLimit} pages concurrently...`;

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
        sitePanelEl.textContent = uiLang === 'zh' ? '请先打开一个 http/https 网站。' : 'Open an http/https website first.';
        return;
      }
      const injected = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: async () => {
          const origin = location.origin;
          const fetchSafe = async (u, ms = 5000) => {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), ms);
            try {
              const r = await fetch(u, { credentials: 'omit', signal: ctrl.signal });
              const text = (await r.text()).slice(0, 1024 * 1024);
              return { ok: true, status: r.status, url: r.url || u, contentType: r.headers.get('content-type') || '', xRobotsTag: r.headers.get('x-robots-tag') || '', text };
            } catch {
              return { ok: false, status: 0, url: u, contentType: '', xRobotsTag: '', text: '' };
            } finally {
              clearTimeout(t);
            }
          };
          const [rob, sm, llms, home] = await Promise.all([
            fetchSafe(`${origin}/robots.txt`, 3000),
            fetchSafe(`${origin}/sitemap.xml`, 4000),
            fetchSafe(`${origin}/llms.txt`, 3000),
            fetchSafe(`${origin}/`, 5000),
          ]);
          return { origin, rob, sm, llms, home };
        },
      });
      const base = injected && injected[0] && injected[0].result;
      if (!base) throw new Error('Unable to read site origin');

      const robotsTxt = base.rob.ok && base.rob.status >= 200 && base.rob.status < 300 ? base.rob.text : '';
      const robotsTxtStatus = base.rob.ok ? base.rob.status : 0;
      const hasSitemap = Boolean(base.sm.ok && base.sm.status >= 200 && base.sm.status < 300 && /<(urlset|sitemapindex)\b/i.test(base.sm.text));
      const hasLlmsTxt = Boolean(base.llms && base.llms.ok && base.llms.status >= 200 && base.llms.status < 300 && base.llms.text.trim().length > 20 && !/<html\b/i.test(base.llms.text));
      let urls = hasSitemap ? parseSitemapXml(base.sm.text, base.origin).urls : [];
      const sitemapUrlCount = urls.length;
      if (base.home.ok && base.home.text) {
        urls.push(...extractSameOriginLinks(base.home.text, base.origin));
      }
      const sampleUrls = selectBalancedUrls(urls, base.origin, requestedLimit);
      const fetchedPages = [];
      const batchSize = 5;
      for (let i = 0; i < sampleUrls.length; i += batchSize) {
        const chunk = sampleUrls.slice(i, i + batchSize);
        sitePanelEl.textContent = uiLang === 'zh'
          ? `正在并发扫描整站页面：${Math.min(i + chunk.length, sampleUrls.length)} / ${sampleUrls.length} 页...`
          : `Scanning whole site: ${Math.min(i + chunk.length, sampleUrls.length)} / ${sampleUrls.length} pages...`;
        const batch = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          args: [chunk],
          func: async (targetUrls) => {
            const fetchOne = async (u) => {
              const ctrl = new AbortController();
              const t = setTimeout(() => ctrl.abort(), 5000);
              try {
                const r = await fetch(u, { credentials: 'omit', signal: ctrl.signal });
                const text = (await r.text()).slice(0, 1024 * 1024);
                return { ok: true, status: r.status, url: r.url || u, contentType: r.headers.get('content-type') || '', xRobotsTag: r.headers.get('x-robots-tag') || '', text };
              } catch {
                return { ok: false, status: 0, url: u, contentType: '', xRobotsTag: '', text: '' };
              } finally {
                clearTimeout(t);
              }
            };
            return Promise.all(targetUrls.map(fetchOne));
          },
        });
        fetchedPages.push(...((batch && batch[0] && batch[0].result) || []));
      }
      const reports = fetchedPages.map((p) =>
        evaluateSeoGeoCore({
          html: p.text,
          url: p.url,
          status: p.status,
          reachable: p.ok,
          isLocalFile: false,
          contentType: p.contentType,
          robotsTxt,
          robotsTxtStatus,
          xRobotsTag: p.xRobotsTag,
        }),
      );
      const summary = aggregateSiteAudit(base.origin, reports, { hasSitemap, sitemapUrlCount, hasLlmsTxt });

      sitePanelEl.textContent = '';
      const head = document.createElement('div');
      head.className = 'site-panel-head';
      head.textContent = uiLang === 'zh'
        ? `🌐 整站 5 维体检 (${summary.pagesCrawled} 页)：${summary.overallScore}/100 (${summary.grade})`
        : `🌐 Whole-Site 5D Audit (${summary.pagesCrawled} pages): ${summary.overallScore}/100 (${summary.grade})`;
      sitePanelEl.appendChild(head);

      for (const d of summary.dimensions) {
        const row = document.createElement('div');
        row.className = 'site-dim-row';
        const top = document.createElement('div');
        top.className = 'site-dim-top';
        const lbl = document.createElement('span');
        lbl.textContent = uiLang === 'zh' ? d.labelZh : d.labelEn;
        const sc = document.createElement('span');
        sc.textContent = `${d.score}/100`;
        top.appendChild(lbl);
        top.appendChild(sc);
        const bg = document.createElement('div');
        bg.className = 'site-bar-bg';
        const fill = document.createElement('div');
        fill.className = 'site-bar-fill';
        fill.style.width = `${d.score}%`;
        fill.style.background = d.score >= 85 ? '#10b981' : (d.score >= 65 ? '#f59e0b' : '#ef4444');
        bg.appendChild(fill);
        row.appendChild(top);
        row.appendChild(bg);
        sitePanelEl.appendChild(row);
      }

      const actions = document.createElement('div');
      actions.className = 'site-panel-actions';
      const copySitePlanBtn = document.createElement('button');
      copySitePlanBtn.type = 'button';
      copySitePlanBtn.className = 'primary-btn growth-btn';
      const sitePlanLabel = uiLang === 'zh' ? '✨ 整站 AI 增长方案' : '✨ Whole-Site AI Plan';
      copySitePlanBtn.textContent = sitePlanLabel;
      copySitePlanBtn.addEventListener('click', () => {
        const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
        const md = buildPlainLanguageSitePlan(summary, { lang: uiLang, businessGoal: goal });
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `whole-site-growth-plan-${summary.host.replace(/[^a-z0-9.-]/gi, '-')}.md`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        copyTextWithFeedback(md, copySitePlanBtn, sitePlanLabel);
      });

      const dlHtmlBtn = document.createElement('button');
      dlHtmlBtn.type = 'button';
      dlHtmlBtn.className = 'secondary-btn';
      dlHtmlBtn.textContent = uiLang === 'zh' ? '📊 整站大屏 (.html)' : '📊 HTML Dashboard';
      dlHtmlBtn.addEventListener('click', () => {
        const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
        const htmlDoc = renderSiteAuditHtmlReport(summary, { lang: uiLang, businessGoal: goal });
        const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `whole-site-audit-${summary.host.replace(/[^a-z0-9.-]/gi, '-')}.html`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      actions.appendChild(copySitePlanBtn);
      actions.appendChild(dlHtmlBtn);
      sitePanelEl.appendChild(actions);

      const siteFixPromptBtn = document.createElement('button');
      siteFixPromptBtn.type = 'button';
      siteFixPromptBtn.className = 'primary-btn prompt-dl-btn';
      const siteFixLabel = uiLang === 'zh' ? '📥 下载整站 fix-prompt.txt' : '📥 Download fix-prompt.txt';
      siteFixPromptBtn.textContent = siteFixLabel;
      siteFixPromptBtn.addEventListener('click', () => {
        const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
        const txt = buildJobsFixPrompt(summary, { lang: uiLang, businessGoal: goal });
        const safeHost = summary.host.replace(/[^a-z0-9.-]/gi, '-');
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fix-prompt-${safeHost}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        copyTextWithFeedback(txt, siteFixPromptBtn, siteFixLabel);
      });
      sitePanelEl.appendChild(siteFixPromptBtn);

      const llmsBtn = document.createElement('button');
      llmsBtn.type = 'button';
      llmsBtn.className = 'secondary-btn';
      const llmsLabel = hasLlmsTxt
        ? (uiLang === 'zh' ? '✅ 已检测到 /llms.txt · 点击导出新版' : '✅ /llms.txt Found · Export Updated')
        : (uiLang === 'zh' ? '📄 缺 /llms.txt · 一键生成下载' : '📄 Missing /llms.txt · Generate 1-Click');
      llmsBtn.textContent = llmsLabel;
      llmsBtn.addEventListener('click', () => {
        const goal = businessGoalInput ? businessGoalInput.value.trim() : '';
        const txt = buildLlmsTxt(summary, { businessGoal: goal });
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'llms.txt';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        copyTextWithFeedback(txt, llmsBtn, llmsLabel);
      });
      sitePanelEl.appendChild(llmsBtn);
    } catch (err) {
      sitePanelEl.textContent = `Site scan error: ${err.message}`;
    } finally {
      scanSiteBtn.disabled = false;
      scanSiteBtn.textContent = UI_STRINGS[uiLang].scanSite;
    }
  }

  if (siteLimitSelect) {
    siteLimitSelect.addEventListener('change', () => {
      try {
        localStorage.setItem('obk_site_limit', siteLimitSelect.value);
      } catch {
        // Ignore storage restriction
      }
    });
  }

  if (scanSiteBtn) {
    scanSiteBtn.addEventListener('click', () => {
      runWholeSiteScan();
    });
  }

  runActiveTabAudit();
}

if (typeof document !== 'undefined' && typeof chrome !== 'undefined' && chrome?.tabs) {
  initPopupUi();
}
