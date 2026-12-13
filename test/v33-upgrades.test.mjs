import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AI_SEARCH_BOTS,
  AI_TRAINING_BOTS,
  TTFB_AI_CLIFF_MS,
  buildJobsFixPrompt,
  detectCloudflareEmailObfuscation,
  evaluateAiBotAccess,
  evaluateSeoGeoHtml,
  extractHreflangSignals,
} from '../src/seo-geo-audit.mjs';
import { aggregateSiteAudit } from '../src/site-audit.mjs';
import { auditPageSnapshot } from '../chrome-extension/popup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const AUDIT_CLI = path.join(ROOT_DIR, 'bin', 'audit-url.mjs');

function buildFullEntityOptimalHtml({ extraHead = '', extraBody = '' } = {}) {
  const answerIntro =
    'Domain email authentication protects business senders from spoofing by combining SPF, DKIM, and DMARC DNS records into a verifiable cryptographic policy. Teams that validate alignment before sending outbound campaigns prevent domain reputation drops and improve inbox placement across enterprise gateways.';
  const bodyParagraph =
    'Modern inbox providers evaluate technical DNS records and domain alignment consistency on every message envelope. '.repeat(35);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>SPF, DKIM &amp; DMARC Deliverability Guide | BuyerNova</title>
    <meta name="description" content="Complete engineering checklist for SPF, DKIM, and DMARC alignment, DNS lookup limits, and domain email health diagnostics for B2B engineering teams." />
    <link rel="canonical" href="https://buyernova.com/tools/domain-health-checker" />
    ${extraHead}
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "TechArticle",
        "headline": "SPF, DKIM & DMARC Deliverability Guide",
        "publisher": {
          "@type": "Organization",
          "name": "BuyerNova",
          "logo": "https://buyernova.com/logo.png",
          "sameAs": [
            "https://github.com/Alexanderhe1212/open-backlink-kit",
            "https://buyernova.com/tools"
          ]
        }
      }
    </script>
  </head>
  <body>
    <main>
      <h1>SPF, DKIM, and DMARC Domain Health Checklist</h1>
      <p>${answerIntro}</p>
      <p>${bodyParagraph}</p>
      <table>
        <thead>
          <tr><th>Protocol</th><th>DNS Record Type</th><th>Primary Purpose</th></tr>
        </thead>
        <tbody>
          <tr><td>SPF</td><td>TXT</td><td>Authorizes sending IP ranges within 10 DNS lookups</td></tr>
          <tr><td>DKIM</td><td>TXT</td><td>Cryptographically signs message headers and body hash</td></tr>
        </tbody>
      </table>
      <p>
        Check your domain with <a href="/tools/spf-dmarc-record-generator">BuyerNova SPF Generator</a>
        and read <a href="https://datatracker.ietf.org/doc/html/rfc7489">RFC 7489</a>.
      </p>
      <img src="/diagrams/dmarc-alignment.png" alt="DMARC SPF and DKIM identifier alignment flow diagram" />
      ${extraBody}
    </main>
  </body>
</html>`;
}

test('v3.3 Dual Independent Scores separate SEO Health (0-100) from AI Visibility (0-100) and isolate AI Search vs AI Training bots', () => {
  const html = buildFullEntityOptimalHtml();

  // Baseline: all bots allowed, fast TTFB
  const baseline = evaluateSeoGeoHtml({
    html,
    url: 'https://buyernova.com/tools/domain-health-checker',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: *\nAllow: /\n',
    ttfbMs: 240,
  });
  assert.equal(baseline.seoHealthScore, 100);
  assert.equal(baseline.aiVisibilityScore, 100);
  assert.equal(baseline.dualScores.seoHealth, 100);
  assert.equal(baseline.dualScores.aiVisibility, 100);
  assert.equal(baseline.jobs.length, 0);

  // Blocking AI Training bots ONLY (GPTBot, ClaudeBot, Google-Extended) is info-only and does NOT penalize aiVisibilityScore
  const trainingBlockedRobots = [
    'User-agent: *',
    'Allow: /',
    'User-agent: GPTBot',
    'User-agent: ClaudeBot',
    'User-agent: Google-Extended',
    'Disallow: /',
  ].join('\n');
  const trainingOnly = evaluateSeoGeoHtml({
    html,
    url: 'https://buyernova.com/tools/domain-health-checker',
    status: 200,
    reachable: true,
    robotsTxt: trainingBlockedRobots,
    ttfbMs: 220,
  });
  assert.deepEqual(trainingOnly.aiBotAccess.aiTraining.blocked, AI_TRAINING_BOTS);
  assert.equal(trainingOnly.aiBotAccess.aiTraining.infoOnly, true);
  assert.equal(trainingOnly.aiBotAccess.aiSearch.blocked.length, 0);
  assert.equal(trainingOnly.seoHealthScore, 100);
  assert.equal(trainingOnly.aiVisibilityScore, 100);
  assert.equal(trainingOnly.jobs.some((j) => j.key === 'ai_search_bots_blocked'), false);

  // Blocking AI Search bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot) drops aiVisibilityScore sharply while seoHealthScore stays 100
  const searchBotsBlocked = [
    'User-agent: *',
    'Allow: /',
    'User-agent: OAI-SearchBot',
    'User-agent: ChatGPT-User',
    'User-agent: Claude-SearchBot',
    'User-agent: PerplexityBot',
    'Disallow: /',
  ].join('\n');
  const aiBlockedReport = evaluateSeoGeoHtml({
    html,
    url: 'https://buyernova.com/tools/domain-health-checker',
    status: 200,
    reachable: true,
    robotsTxt: searchBotsBlocked,
    ttfbMs: 220,
  });
  assert.deepEqual(aiBlockedReport.aiBotAccess.aiSearch.blocked, AI_SEARCH_BOTS);
  assert.equal(aiBlockedReport.seoHealthScore, 100);
  assert.equal(aiBlockedReport.aiVisibilityScore, 75);
  assert.ok(aiBlockedReport.jobs.some((j) => j.key === 'ai_search_bots_blocked' && j.severity === 'critical'));

  const botSplit = evaluateAiBotAccess(searchBotsBlocked, '/tools');
  assert.equal(botSplit.searchEngines.blocked.length, 0);
  assert.equal(botSplit.aiSearch.blocked.length, 4);
  assert.equal(botSplit.aiTraining.blocked.length, 0);
});

test('v3.3 Cloudflare Email Obfuscation, TTFB >= 1800ms AI Cliff, and nosnippet/data-nosnippet/noarchive detector', () => {
  const html = buildFullEntityOptimalHtml({
    extraHead: '<meta name="robots" content="nosnippet, noarchive" />',
    extraBody: '<p data-nosnippet>Contact <a href="/cdn-cgi/l/email-protection#abc123">[email&#160;protected]</a></p>',
  });

  const cf = detectCloudflareEmailObfuscation(html);
  assert.equal(cf.detected, true);
  assert.equal(cf.linkCount, 1);
  assert.equal(cf.placeholderCount, 1);

  const report = evaluateSeoGeoHtml({
    html,
    url: 'https://buyernova.com/tools/domain-health-checker',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: *\nAllow: /\n',
    ttfbMs: 2150,
  });

  assert.equal(report.edgeSignals.cloudflareEmailObfuscation.detected, true);
  assert.equal(report.edgeSignals.ttfb.ms, 2150);
  assert.equal(report.edgeSignals.ttfb.thresholdMs, TTFB_AI_CLIFF_MS);
  assert.equal(report.edgeSignals.ttfb.overAiCliff, true);
  assert.equal(report.edgeSignals.ttfb.status, 'cliff');
  assert.equal(report.edgeSignals.snippetControls.hasNosnippet, true);
  assert.equal(report.edgeSignals.snippetControls.hasNoarchive, true);
  assert.equal(report.edgeSignals.snippetControls.dataNosnippetCount, 1);

  // Scores penalized appropriately
  assert.ok(report.seoHealthScore <= 90, `Expected SEO Health <= 90 with CF+TTFB cliff, got ${report.seoHealthScore}`);
  assert.ok(report.aiVisibilityScore <= 75, `Expected AI Visibility <= 75 with nosnippet+TTFB cliff, got ${report.aiVisibilityScore}`);

  // All 3 edge pitfalls generate prioritized jobs
  const jobKeys = report.jobs.map((j) => j.key);
  assert.ok(jobKeys.includes('ttfb_ai_cliff'));
  assert.ok(jobKeys.includes('cloudflare_email_obfuscation'));
  assert.ok(jobKeys.includes('snippet_restrictions'));
});

test('v3.3 Raw HTML vs Rendered DOM Parity Check detects word parity %, missing raw H1, canonical, and JSON-LD', () => {
  const report = auditPageSnapshot({
    url: 'https://app.example.com/features',
    rawHtml: '<!doctype html><html><head><title>App</title></head><body><div id="root">Loading workspace...</div></body></html>',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: *\nAllow: /\n',
    ttfbMs: 420,
    domStats: {
      domTitle: 'Enterprise Workflow Features | App',
      domH1Count: 1,
      domWords: 500,
      domTableCount: 1,
      domJsonLdCount: 1,
      domCanonical: 'https://app.example.com/features',
    },
  });

  assert.equal(report.parity.available, true);
  assert.ok(report.parity.wordParityPct < 5);
  assert.equal(report.parity.h1.missingInRaw, true);
  assert.equal(report.parity.canonical.missingInRaw, true);
  assert.equal(report.parity.jsonLd.missingInRaw, true);
  assert.equal(report.parity.csrStarvation, true);
  assert.ok(report.jobs.some((j) => j.key === 'csr_rendering_gap'));
});

test('v3.3 Prioritized Jobs (J01..Jn) check Organization logo/sameAs, hreflang consistency, and sort by (impact*reach)/effort', () => {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>SPF, DKIM &amp; DMARC Deliverability Guide | BuyerNova</title>
    <meta name="description" content="Complete engineering checklist for SPF, DKIM, and DMARC alignment, DNS lookup limits, and domain email health diagnostics for B2B engineering teams." />
    <link rel="canonical" href="https://buyernova.com/tools/domain-health-checker" />
    <link rel="alternate" hreflang="en_US_bad" href="/relative-en" />
    <link rel="alternate" hreflang="fr" href="https://buyernova.com/fr/tools/domain-health-checker" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "BuyerNova"
      }
    </script>
  </head>
  <body>
    <main>
      <h1>SPF, DKIM, and DMARC Domain Health Checklist</h1>
      <p>${'Domain email authentication protects business senders from spoofing by combining SPF, DKIM, and DMARC records into a verifiable policy. '.repeat(2)}</p>
      <p>${'Technical validation keeps sender reputation clean across enterprise mail gateways. '.repeat(35)}</p>
      <table><thead><tr><th>Check</th><th>Status</th></tr></thead><tbody><tr><td>SPF</td><td>Pass</td></tr></tbody></table>
      <a href="/tools">Tools</a> <a href="https://datatracker.ietf.org/doc/html/rfc7489">RFC 7489</a>
    </main>
  </body>
</html>`;

  const hreflang = extractHreflangSignals(html, 'https://buyernova.com/tools/domain-health-checker', 'https://buyernova.com/tools/domain-health-checker');
  assert.equal(hreflang.hasHreflang, true);
  assert.equal(hreflang.consistent, false);
  assert.equal(hreflang.hasInvalidCodes, true);
  assert.equal(hreflang.hasRelativeHrefs, true);
  assert.equal(hreflang.hasXDefault, false);

  const report = evaluateSeoGeoHtml({
    html,
    url: 'https://buyernova.com/tools/domain-health-checker',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: *\nAllow: /\n',
  });

  assert.equal(report.entity.hasOrganization, true);
  assert.equal(report.entity.orgHasLogo, false);
  assert.equal(report.entity.orgHasSameAs, false);
  assert.ok(report.jobs.some((j) => j.key === 'schema_entity_consistency' && /Organization\.logo/.test(j.evidence) && /Organization\.sameAs/.test(j.evidence)));
  assert.ok(report.jobs.some((j) => j.key === 'canonical_hreflang' && /Hreflang/.test(j.evidence)));

  // Verify strict J01..Jn numbering and descending priorityScore order
  for (let i = 0; i < report.jobs.length; i++) {
    assert.equal(report.jobs[i].id, `J${String(i + 1).padStart(2, '0')}`);
    assert.ok(Array.isArray(report.jobs[i].steps) && report.jobs[i].steps.length > 0);
    assert.ok(typeof report.jobs[i].doneWhen === 'string' && report.jobs[i].doneWhen.length > 10);
    if (i > 0) {
      assert.ok(
        report.jobs[i - 1].priorityScore >= report.jobs[i].priorityScore,
        `Expected jobs sorted descending by priorityScore (${report.jobs[i - 1].priorityScore} >= ${report.jobs[i].priorityScore})`,
      );
    }
  }
});

test('v3.3 One-Click AI Fix Prompt Export (fix-prompt.txt) works for single-page, whole-site, EN/ZH, and CLI --fix-prompt', () => {
  const weakReport = evaluateSeoGeoHtml({
    html: '<!doctype html><html><head><title>Short</title></head><body><p>Contact <a href="/cdn-cgi/l/email-protection">[email protected]</a></p></body></html>',
    url: 'https://demo.example.com/pricing',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: OAI-SearchBot\nDisallow: /\n',
    ttfbMs: 2400,
  });

  const enPrompt = buildJobsFixPrompt(weakReport, { lang: 'en', businessGoal: 'B2B analytics SaaS' });
  assert.match(enPrompt, /SEO & GEO Prioritized AI Fix Prompt/);
  assert.match(enPrompt, /SEO Health Score:/);
  assert.match(enPrompt, /AI Visibility Readiness Score:/);
  assert.match(enPrompt, /### J01 \[/);
  assert.match(enPrompt, /Done When:/);
  assert.match(enPrompt, /B2B analytics SaaS/);
  assert.doesNotMatch(enPrompt, /\u2014/);

  const zhPrompt = buildJobsFixPrompt(weakReport, { lang: 'zh', businessGoal: '跨境 SaaS 工具' });
  assert.match(zhPrompt, /优先级修复任务提示词/);
  assert.match(zhPrompt, /### J01 \[/);
  assert.match(zhPrompt, /验收标准 \(Done When\):/);
  assert.match(zhPrompt, /跨境 SaaS 工具/);
  assert.doesNotMatch(zhPrompt, /\u2014/);

  // Whole-site aggregated jobs + fix-prompt
  const siteSummary = aggregateSiteAudit('https://demo.example.com', [weakReport], { hasSitemap: true, hasLlmsTxt: false });
  assert.ok(Number.isFinite(siteSummary.avgSeoHealthScore));
  assert.ok(Number.isFinite(siteSummary.avgAiVisibilityScore));
  assert.ok(siteSummary.jobs.length >= 3);
  const sitePrompt = buildJobsFixPrompt(siteSummary, { lang: 'en' });
  assert.match(sitePrompt, /1 pages scanned/);
  assert.match(sitePrompt, /### J01 \[/);

  // CLI audit-url --fix-prompt
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-v33-prompt-'));
  try {
    const htmlPath = path.join(tmpDir, 'sample.html');
    const promptPath = path.join(tmpDir, 'fix-prompt-sample.txt');
    fs.writeFileSync(htmlPath, '<!doctype html><html><head><title>Short</title></head><body><p>Hello</p></body></html>', 'utf8');
    const out = execFileSync(process.execPath, [AUDIT_CLI, htmlPath, '--fix-prompt', promptPath], { encoding: 'utf8' });
    assert.match(out, /Exported Prioritized AI Fix Prompt/);
    assert.equal(fs.existsSync(promptPath), true);
    const saved = fs.readFileSync(promptPath, 'utf8');
    assert.match(saved, /### J01 \[/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
