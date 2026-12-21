import { evidenceNote, displayLabel, displayReason, reviewFor, jobTitle } from './page-evidence.js';
import { collectInPageSnapshot, robotResponseStatus } from './public-capture.js';
export { collectInPageSnapshot };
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
  coverageNote,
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
    captureReason: snapshot?.usedSessionAuthFallback ? 'session_response' : snapshot?.captureReason,
    truncated: Boolean(snapshot?.truncated),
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

function renderScorecardPngDataUrl(report) {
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
  let ssrLine = `Public HTML sample (${report.staticWords} static words vs ${report.domWords} DOM words)`;
  if (report.rawFetchFailed) {
    ssrLine = 'Raw HTTP Fetch Unavailable (Static checks unverified)';
  } else if (report.csrRisk) {
    ssrLine = `CSR Hydration Gap Detected (${report.staticWords} static vs ${report.domWords} DOM words)`;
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
    ctx.fillText(c.state==='unknown'?'?':isPass?'PASS':'FAIL', 102, y + 39);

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
  ctx.fillText('Audited with open-backlink-kit v3.4 · Free tools at buyernova.com/tools', 540, 1300);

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
  let uiLang = /^zh/i.test(navigator.language || '')?'zh':'en';
  try {
    const savedLang = localStorage.getItem('obk_lang');
    if (savedLang === 'zh' || savedLang === 'en') uiLang = savedLang;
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
      scanSite: 'Scan Site',
      scanningSite: 'Scanning...',
      rerun: 'Re-scan',
      copyPrompt: 'Copy AI Fix Prompt',
      downloadFixPrompt: 'Download fix-prompt.txt',
      growthPlan: '30d AI Growth Plan',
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
      scanSite: '抽查全站',
      scanningSite: '扫描中...',
      rerun: '重新体检',
      copyPrompt: '复制 AI 修复提示词',
      downloadFixPrompt: '下载 fix-prompt.txt',
      growthPlan: '30天AI增长方案',
      fixPack: '修复包 (.md)',
      cardPng: '体检卡 (PNG)',
      fixCode: '查看示例',
      hide: '收起',
      copyCode: '复制代码',
      copied: '已复制!',
      goalPlaceholder: '选填：一句话描述你的业务/目标客户 (自动定制 AI 增长方案)...',
    },
  };

  const app = document.querySelector('.app');
  const $ = id=>document.getElementById(id);
  const switchers=Array.from(document.querySelectorAll('[data-switch]'));
  const compare=$('compare-panel');
  const study=$('study-panel');
  const labels={
    en:['Review','13 checks','Compare','Export','Site'],
    zh:['证据','13 项检查','对照','导出','全站'],
  };
  const modes=['review','checks','compare','export','site'];
  const say=(en,zh)=>uiLang==='zh'?zh:en;
  const el=(name,text,cls='')=>{
    const element=document.createElement(name);
    if (text) element.textContent=text;
    if (cls) element.className=cls;
    return element;
  };
  function show(mode) {
    app.dataset.view=mode;
    for (const b of switchers) b.setAttribute('aria-pressed',String(b.dataset.switch===mode));
  }
  for (const b of switchers) b.addEventListener('click',()=>show(b.dataset.switch));
  function reviewLink(parent,report,id,label){
    const b=el('button',label,'proof-link');
    b.type='button';
    b.addEventListener('click',()=>{
      show('checks');
      const d=$('observed-'+id);
      if(d){d.open=true;d.querySelector('summary')?.focus();d.scrollIntoView({block:'nearest'});}
    });
    parent.append(b);
  }
  function reviewPanel(report) {
    study.replaceChildren();
    const a=report.answers;
    const note=el('p',evidenceNote(report,uiLang),'proof-note');
    if (a) {
      const list=el('div','','proof-grid');
      for (const [label,value,id] of [
        [say('Opening words','开篇字数'),a.opening.foundH1?String(a.opening.words):'?', 'answer_first_intro'],
        [say('FAQ text matches','问答原文匹配'),a.faq.total?a.faq.matched+'/'+a.faq.total:say('None','无标记'), 'schema_json_ld'],
        [say('Source / DOM H1','源码与页面 H1'),report.parity.h1.raw+' / '+(report.parity.available?report.parity.h1.dom:'?'),'single_h1'],
      ]) {
        const box=el('div','','proof-item');
        box.append(el('strong',value));
        reviewLink(box,report,id,label);
        list.append(box);
      }
      study.append(list);
      if (a.faq.review) study.append(el('p',say('Review FAQ items ','复核问答条目 ')+a.faq.mismatched.slice(0,8).map(i=>i.item).join(', '),'review-hold'));
    }
    study.append(note);
    if (report.reviewGate.holds.includes('canonical_conflict')) {
      reviewLink(study,report,'canonical_tag',say('Review canonical conflict','查看规范网址冲突'));
    }
    if (report.unknownCount) reviewLink(study,report,report.capture.reason?'http_status':'ai_crawler_robots',say('Review missing evidence','定位缺失证据'));
    if (report.scoreStatus!=='unknown') {
      study.append(el('p',say('Answer first. Show constraints, the original source, uncertainty and a next step.',
        '先回答问题，再给出适用条件、原始依据、未确认项和下一步。'),'proof-caption'));
    }
  }
  function checkDetails(c,report){
    const review=reviewFor(c.id,uiLang);
    const d=el('details','','signal-proof');
    d.id='observed-'+c.id;
    d.append(el('summary',say('Evidence and retest','证据与复测')+' · '+review.where));
    const model=c.id==='canonical_tag'?report.metadata.canonical:c.id==='title_length'?report.metadata.title:
      c.id==='single_h1'?report.metadata.h1:c.id==='schema_json_ld'?report.metadata.schemaTypes.join(', '):'';
    if (model) d.append(el('p',String(model).slice(0,200),'proof-observed'));
    if (c.id==='schema_json_ld' && report.answers?.faq.review) {
      d.append(el('p',report.answers.faq.mismatched.slice(0,8).map(i=>'#'+i.item+' '+displayReason(i.reason,uiLang)).join(' · ')));
    }
    for (const key of ['impact','limit','change','retest','rollback']) {
      if (c.state==='unknown' && key==='change') continue;
      const names={impact:['Impact','影响'],limit:['Limit','限制'],change:['Option','可选修改'],retest:['Retest','复测'],rollback:['Undo','撤回']};
      const line=el('p');
      line.append(el('strong',say(...names[key])+'  '),document.createTextNode(review[key]));
      d.append(line);
    }
    if (/^https:\/\//.test(c.standardUrl)) {
      const link=el('a',say('Open source guidance','打开规则来源'),'proof-link');
      link.target='_blank';link.rel='noopener noreferrer';link.href=c.standardUrl;
      d.append(link);
    }
    return d;
  }
  // Saving is explicit. A digest keys this device's local baseline. No URL, HTML or goal is saved.
  let comparisonGeneration=0;
  let undoRecord=null;
  async function comparison(report) {
    const seq=++comparisonGeneration;
    compare.replaceChildren();
    deltaBadgeEl.classList.add('hidden');
    const note=text=>compare.append(el('p',text,'proof-note'));
    const buttons=el('div','','compare-actions');
    const action=(label,task)=>{
      const button=el('button',label,'secondary-btn');
      button.type='button';
      button.addEventListener('click',()=>{
        if (latestReport!==report||seq!==comparisonGeneration) return;
        try {task();comparison(report);} catch {note(say('Storage unavailable.','本地存储不可用。'));}
      });
      buttons.append(button);
    };
    try {
      if (localStorage.getItem('obk_score_history_v1') || localStorage.getItem('obk_goal')) {
        action(say('Clear v3.3 history & goal','清除旧版记录及目标'),()=>{
          if (confirm(say('Remove legacy scores and saved goal?','删除旧版分数和目标记录？'))) {
            localStorage.removeItem('obk_score_history_v1');localStorage.removeItem('obk_goal');
          }
        });
      }
      note(say('Only the score, rule outcomes, date and a page digest are saved on this device.',
        '仅在本机保存分数、各项结果、日期和页面摘要值。'));
      if(!report || report.scoreStatus!=='measured' || report.target.includes('?')) {
        note(say('A complete public URL without query parameters is required to compare versions.','请打开不带查询参数、证据完整的公开页面再保存对照。'));
        compare.append(buttons);
        return;
      }
      const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(report.target));
      if (seq!==comparisonGeneration || latestReport!==report) return;
      const key='obk_compare_v34_'+Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('');
      const stored=localStorage.getItem(key);
      const prev=stored && JSON.parse(stored);
      const state=report.checks.map(c=>c.state);
      if (prev && Number.isFinite(prev.score) && Array.isArray(prev.state)) {
        const diff=report.score-prev.score;
        const text=prev.date+'   ·   '+prev.score+' → '+report.score+'  ('+(diff>0?'+':'')+diff+')';
        deltaBadgeEl.textContent=text;
        deltaBadgeEl.className='hydration-badge hydration-ok';
        compare.append(el('strong',text,'compare-score'));
        const changes=report.checks.filter((c,i)=>prev.state[i]!==state[i]);
        for(const c of changes) reviewLink(compare,report,c.id,displayLabel(c,uiLang)+' · '+say(c.state,{pass:'通过',unknown:'待核',fail:'复核'}[c.state]));
        if (!changes.length) note(say('No signal changed since this baseline.','与对照版本相比，各项结果没有变化。'));
      } else note(say('No baseline saved for this page.','本页还没有已保存的对照。'));
      const update=value=>{
        if (localStorage.getItem(key)!==stored) throw Error('Updated in another tab');
        if (value==null) localStorage.removeItem(key);else localStorage.setItem(key,value);
        undoRecord={key,before:stored,after:value};
      };
      action(stored?say('Replace baseline','更新对照'):say('Save baseline','保存对照'),()=>{
        update(JSON.stringify({date:report.auditedAt.slice(0,10),score:report.score,state}));
      });
      if (stored) action(say('Clear baseline','清除对照'),()=>update(null));
      if (undoRecord?.key===key && stored===undoRecord.after) action(say('Undo','撤回'),()=>{
        update(undoRecord.before);undoRecord=null;
      });
      note(say('A score change is a diagnostic. Verify outcomes with the same period, market and control page.',
        '分数反映技术变化。用相同时段、市场和对照页验证实际效果。'));
    } catch {note(say('Local storage is unavailable.','本地存储不可用。'));}
    compare.append(buttons);
  }

  function applyUiLanguage() {
    const t = UI_STRINGS[uiLang];
    document.documentElement.lang=uiLang==='zh'?'zh-CN':'en';
    document.querySelector('.brand-title').textContent=say('Page audit','页面诊断');
    $('site-hint').textContent=say('Use Scan Site to check a sample of public pages on this origin.','点击顶部的抽查全站，抽查当前站点的公开页面。');
    $('export-hint').textContent=say('Local drafts only. Review all facts before sharing. The optional goal stays in this popup.',
      '文件只在本地生成。分享前逐项核实，选填内容仅在本次弹窗内生效。');
    for (const b of switchers) b.textContent=labels[uiLang][modes.indexOf(b.dataset.switch)];
    const footer=document.querySelectorAll('footer .footer-link');
    if (footer[0]) footer[0].textContent=say('Domain & SPF/DMARC tools','域名与邮件检查工具');
    if (footer[1]) footer[1].textContent=say('BuyerNova local CRM →','BuyerNova 本地客户管理 →');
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

  function renderReport(report) {
    latestReport = report;
    $('site-hint').classList.toggle('hidden',!sitePanelEl.classList.contains('hidden'));
    targetUrlEl.textContent = report.displayTarget || sanitizeUrlForDisplay(report.target);
    summaryLineEl.textContent = report.blockerFailedCount > 0
      ? (uiLang === 'zh'
        ? `通过 ${report.passedCount}/${report.totalChecks} · ${report.blockerFailedCount} 项技术问题待核`
        : `Passed ${report.passedCount}/${report.totalChecks} · ${report.blockerFailedCount} technical checks to review`)
      : (uiLang === 'zh'
        ? `通过 ${report.passedCount}/${report.totalChecks} 项页面检查 (等级 ${report.grade})`
        : `Passed ${report.passedCount}/${report.totalChecks} signals (Grade ${report.grade})`);

    scoreValueEl.textContent = String(report.score);
    scoreSubEl.textContent = say('GRADE ','等级 ')+report.grade;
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
      aiVisibilityPillEl.textContent = `GEO ${aiSc}/100`;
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
      hydrationBadgeEl.textContent = say('Source unavailable. Static checks pending.','源码暂时不可查，静态检查待核。');
    } else if (report.parity?.csrStarvation || report.csrRisk) {
      hydrationBadgeEl.classList.add('hydration-warn');
      const pct = report.parity ? ` (${report.parity.wordParityPct}% parity)` : '';
      hydrationBadgeEl.textContent = say('Review source and DOM · ','复核源码与渲染页 · ')+report.staticWords+' / '+(report.parity?.available?report.domWords:'?')+say(' words',' 字词');
    } else {
      hydrationBadgeEl.classList.add('hydration-ok');
      const pct = report.parity ? ` · ${report.parity.wordParityPct}% parity` : '';
      hydrationBadgeEl.textContent = say('Source / DOM · ','源码与渲染页 · ')+report.staticWords+' / '+(report.parity?.available?report.domWords:'?')+say(' words',' 字词');
    }

    if (edgeBadgeEl) {
      const edgeAlerts = [];
      if (report.edgeSignals?.cloudflareEmailObfuscation?.detected) {
        edgeAlerts.push(uiLang === 'zh' ? 'Cloudflare 邮箱混淆 (/cdn-cgi/)' : 'CF Email Obfuscation (/cdn-cgi/)');
      }
      if (report.edgeSignals?.ttfb?.overAiCliff) {
        edgeAlerts.push(say('Repeat TTFB sample','复测首字节耗时')+' '+report.edgeSignals.ttfb.ms+' ms');
      }
      if (report.edgeSignals?.snippetControls?.hasNosnippet || report.edgeSignals?.snippetControls?.hasMaxSnippetZero) {
        edgeAlerts.push(say('Snippet policy','核对摘要策略'));
      }
      if (edgeAlerts.length > 0) {
        edgeBadgeEl.classList.remove('hidden');
        edgeBadgeEl.textContent = edgeAlerts.join(' · ');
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
          ? `优先复核 (${jobs.length} 项 · 按规则估算排序)`
          : `Review first (${jobs.length} · estimated priority)`;
        jobsPanelEl.appendChild(jHead);
        for (const j of jobs.slice(0, 3)) {
          const item = document.createElement('div');
          item.className = 'job-item';
          const pill = document.createElement('span');
          pill.className = `job-id-pill ${j.severity === 'critical' ? 'job-sev-critical' : (j.severity === 'high' ? 'job-sev-high' : '')}`;
          pill.textContent = j.id;
          item.appendChild(pill);
          const label=jobTitle(j,uiLang);
          if (j.checkIds?.length) {
            for (const id of j.checkIds) {
              const check=report.checks.find(c=>c.id===id);
              if (!check) continue;
              reviewLink(item,report,id,j.checkIds.length===1?label:displayLabel(check,uiLang));
            }
          } else {
            const details=el('details');
            details.append(el('summary',label));
            const hint=j.key==='ttfb_ai_cliff'
              ? '一次请求不足以代表性能。按相同设备和网络重复采样，比较中位数与波动范围。'
              : '保留邮箱保护，用开启和关闭脚本的两种环境分别核实公开联系入口。';
            details.append(el('p',say(j.doneWhen,hint)));
            item.append(details);
          }
          jobsPanelEl.appendChild(item);
        }
      } else {
        jobsPanelEl.classList.add('hidden');
      }
    }

    reviewPanel(report);
    comparison(report);
    if(report.scoreStatus==='unknown') {
      scoreValueEl.textContent='?';
      scoreBoxEl.className='score-box score-neutral';
      scoreSubEl.textContent=say('UNKNOWN','数据不足');
      summaryLineEl.textContent=say('No complete public response','没有可核验的完整页面');
      dualScoresRowEl.classList.add('hidden');
      hydrationBadgeEl.textContent=displayReason(report.capture.reason,uiLang);
    } else if (report.scoreStatus==='partial'){
      scoreValueEl.textContent='?';
      dualScoresRowEl.classList.add('hidden');
      scoreSubEl.textContent=say('PARTIAL','部分可查');
      scoreBoxEl.className='score-box score-neutral';
      summaryLineEl.textContent=say('Unverified checks ','未核实项目 ')+report.unknownCount+' / '+report.totalChecks;
    }
    downloadBtn.disabled=report.scoreStatus!=='measured';
    if (contextBarEl) contextBarEl.classList.remove('hidden');
    toolbarEl.classList.remove('hidden');
    checksListEl.textContent = '';

    const order={fail:0,unknown:1,pass:2};
    for (const c of [...report.checks].sort((a,b)=>order[a.state]-order[b.state])) {
      const row = document.createElement('div');
      row.className='check-row check-'+c.state;

      const top = document.createElement('div');
      top.className = 'check-top';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'check-title-wrap';

      const pill = document.createElement('span');
      pill.className='status-pill pill-'+c.state;
      pill.textContent = c.state==='unknown'?say('CHECK','待核'):c.passed?say('PASS','通过'):say('REVIEW','复核');

      const label = document.createElement('span');
      label.className = 'check-label';
      label.textContent = `#${String(c.number).padStart(2, '0')} ${displayLabel(c,uiLang)}`;

      titleWrap.appendChild(pill);
      titleWrap.appendChild(label);

      const val = document.createElement('span');
      val.className = 'check-value';
      val.textContent = uiLang==='zh' ? String(c.value)
        .replace(/unverified/ig,'待核').replace(/not found/ig,'未找到').replace(/missing/ig,'缺失')
        .replace(/weighted chars?/ig,'加权字符').replace(/chars?/ig,'字符').replace(/words?/ig,'字词')
        .replace(/bots allowed/ig,'个爬虫可访问').replace(/no images/ig,'无图片')
        .replace(/\bvalid\b/ig,'有效').replace(/\binternal\b/ig,'站内').replace(/\bexternal\b/ig,'站外') : c.value;

      top.appendChild(titleWrap);
      top.appendChild(val);
      row.appendChild(top);

      row.append(checkDetails(c,report));
      if (c.state==='fail') {
        const snippet = buildCheckFixSnippet(c, report);
        const fixRow = document.createElement('div');
        fixRow.className = 'check-fix-row';

        const fixTxt = document.createElement('div');
        fixTxt.className = 'check-fix-text';
        const tierPrefix = c.tier === 'blocker'
          ? (uiLang === 'zh' ? '[技术复核] ' : '[TECHNICAL] ')
          : '[GEO] ';
        fixTxt.textContent = tierPrefix+reviewFor(c.id,uiLang).change;

        const drawer = document.createElement('div');
        drawer.className = 'fix-drawer hidden';

        const drawerHead = document.createElement('div');
        drawerHead.className = 'fix-drawer-head';
        const howTo = document.createElement('span');
        howTo.textContent = say(snippet.howToApply,reviewFor(c.id,uiLang).retest);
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
    latestReport=null;
    show('checks');
    study.textContent=message;
    compare.replaceChildren();
    deltaBadgeEl.classList.add('hidden');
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
    latestReport=null;
    rerunBtn.disabled=true;
    scanSiteBtn.disabled=true;
    toolbarEl.classList.add('hidden');
    contextBarEl.classList.add('hidden');
    deltaBadgeEl.classList.add('hidden');
    compare.replaceChildren();
    study.replaceChildren();
    jobsPanelEl.classList.add('hidden');
    show('checks');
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
      renderReport(report);
      show('review');
    } catch (err) {
      renderError(say('Unable to inspect this page. Open a public HTTP(S) document.','此页无法检查，请打开公开的网页。'));
    } finally {
      rerunBtn.disabled=false;
      scanSiteBtn.disabled=false;
    }
  }

  downloadBtn.addEventListener('click', () => {
    if (latestReport?.scoreStatus!=='measured') return;
    const dataUrl = renderScorecardPngDataUrl(latestReport);
    const host = normalizeHost(latestReport.target) || 'page';
    const safeHost = host.replace(/[^a-z0-9.-]/gi, '-');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `seo-geo-scorecard-${safeHost}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
      uiLang = uiLang === 'en' ? 'zh' : 'en';
      try {
        localStorage.setItem('obk_lang', uiLang);
      } catch {
        // Ignore storage restriction
      }
      applyUiLanguage();
      if (latestReport) renderReport(latestReport);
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
    rerunBtn.disabled=true;
    show('site');
    $('site-hint').classList.add('hidden');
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
      const origin = new URL(tab.url).origin;
      const getBatch = async (urls) => {
        const injected = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          args: [{mode:'batch', origin, urls}],
          func: collectInPageSnapshot,
        });
        const results = injected?.[0]?.result;
        if (!Array.isArray(results) || results.length !== urls.length) throw Error('Incomplete sample. Reopen the audit.');
        return results;
      };
      const [rob, sm, llms, home] = await getBatch(['/robots.txt','/sitemap.xml','/llms.txt','/'].map(p=>origin+p));
      const robotsTxt = rob.ok ? rob.text : '';
      const robotsTxtStatus = robotResponseStatus(rob);
      const hasSitemap = Boolean(sm.ok && /<(urlset|sitemapindex)\b/i.test(sm.text));
      const hasLlmsTxt = Boolean(llms.ok && llms.text.trim().length>20 && !/<html\b/i.test(llms.text));
      const parsed = parseSitemapXml(hasSitemap ? sm.text : '', origin);
      let urls = parsed.urls;
      if (parsed.isIndex) {
        const children = await getBatch(urls.slice(0,3));
        urls = children.flatMap(r => r.ok ? parseSitemapXml(r.text,origin).urls : []);
      }
      const sitemapUrlCount = urls.length;
      if (home.ok) urls.push(...extractSameOriginLinks(home.text,origin));
      const targets = selectBalancedUrls(urls,origin,requestedLimit);
      const evaluate = p=>evaluateSeoGeoCore({
        html:p.text, url:p.url, status:p.status, reachable:p.ok, contentType:p.contentType,
        robotsTxt,robotsTxtStatus, xRobotsTag:p.xRobotsTag,ttfbMs:p.ttfbMs,
        captureReason:p.captureReason,truncated:p.truncated,
      });
      const reports=[evaluate(home)];
      const remaining = targets.filter(t=>t!==origin+'/');
      for (let i=0; i<remaining.length; i+=4) {
        const chunk=remaining.slice(i,i+4);
        sitePanelEl.textContent = (uiLang === 'zh' ? '正在读取公开页面 ' : 'Checking public pages ')+
          (reports.length+chunk.length)+' / '+targets.length;
        reports.push(...(await getBatch(chunk)).map(evaluate));
      }
      const summary = aggregateSiteAudit(origin, reports, { hasSitemap, sitemapUrlCount, hasLlmsTxt });

      sitePanelEl.textContent = '';
      const head = document.createElement('div');
      head.className = 'site-panel-head';
      head.textContent = uiLang === 'zh'
        ? `全站抽样 (${summary.pagesCrawled} 页)：${summary.overallScore}/100 (${summary.grade})`
        : `Whole-Site 5D Audit (${summary.pagesCrawled} pages): ${summary.overallScore}/100 (${summary.grade})`;
      if (summary.scoreStatus==='partial') head.textContent=say('Incomplete sample. Check coverage.','样本不完整，请核对采样范围。');
      if (summary.scoreStatus==='unknown') head.textContent=say('No complete page in this sample','此次采样均未取得完整页面');
      sitePanelEl.appendChild(head);
      sitePanelEl.append(el('p',coverageNote(summary,uiLang),'coverage-note'));
      if (summary.scoreStatus==='unknown') return;
      for (const d of summary.scoreStatus==='partial'?[]:summary.dimensions) {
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
      const sitePlanLabel = uiLang === 'zh' ? '整站 AI 增长方案' : 'Whole-Site AI Plan';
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
      const siteFixLabel = uiLang === 'zh' ? '下载整站 fix-prompt.txt' : 'Download fix-prompt.txt';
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
        : (uiLang === 'zh' ? '缺 /llms.txt · 一键生成下载' : 'Missing /llms.txt · Generate 1-Click');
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
      rerunBtn.disabled=false;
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
