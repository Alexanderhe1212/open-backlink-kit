import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import {
  auditTarget,
  evaluateRobotsTxtForBots,
  evaluateSeoGeoHtml,
  renderScorecardSvg,
  weightedCharLength,
  writeScorecardSvg,
} from '../src/seo-geo-audit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKLINKS_CLI = path.join(ROOT_DIR, 'bin', 'backlinks.mjs');
const AUDIT_CLI = path.join(ROOT_DIR, 'bin', 'audit-url.mjs');

function buildOptimalHtml() {
  const answerIntro =
    'Domain email authentication protects business senders from spoofing by combining SPF, DKIM, and DMARC DNS records into a verifiable cryptographic policy. Teams that validate alignment before sending outbound campaigns prevent domain reputation drops, improve inbox placement across enterprise gateways, and give security scanners clear postmaster signals.';
  const bodyParagraph =
    'Modern inbox providers evaluate both technical DNS records and domain alignment consistency on every message envelope. When an organization publishes a strict SPF record without exceeding the ten DNS lookup limit, signs headers with a 2048-bit DKIM key, and enforces a phased DMARC policy with aggregate reporting, receiving mail servers can distinguish legitimate correspondence from forged traffic. Regular automated checks help engineering and revenue operations teams catch broken includes, expired selectors, or missing MX records before deliverability degrades across customer communications. Keeping documentation structured in static server-rendered HTML also ensures search engines and AI grounding crawlers extract accurate technical definitions, comparison tables, and troubleshooting steps directly without executing client scripts. Reviewing postmaster feedback weekly alongside clean DNS change logs prevents accidental configuration drift whenever new transactional or marketing mail streams go live. Teams operating dedicated subdomains for product notifications, billing receipts, and sales outreach should isolate each sending stream with distinct DKIM selectors, custom return-path domains, and tailored DMARC rua reports so reputation issues on one channel never impact mission-critical transactional mail delivery across global enterprise recipients. Documenting DNS TTL windows, key rotation schedules, and BIMI brand indicator prerequisites inside version-controlled runbooks further accelerates incident response during infrastructure migrations and domain acquisitions.';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>SPF, DKIM &amp; DMARC Deliverability Guide | BuyerNova</title>
    <meta name="description" content="Complete engineering checklist for SPF, DKIM, and DMARC alignment, DNS lookup limits, and domain email health diagnostics for B2B engineering teams." />
    <link rel="canonical" href="https://buyernova.com/tools/domain-health-checker" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "TechArticle",
        "headline": "SPF, DKIM & DMARC Deliverability Guide",
        "author": { "@type": "Organization", "name": "BuyerNova" }
      }
    </script>
  </head>
  <body>
    <main>
      <h1>SPF, DKIM, and DMARC Domain Health Checklist</h1>
      <p>Updated December 2026</p>
      <p>${answerIntro}</p>
      <p>${bodyParagraph}</p>
      <table>
        <thead>
          <tr><th>Protocol</th><th>DNS Record Type</th><th>Primary Purpose</th></tr>
        </thead>
        <tbody>
          <tr><td>SPF</td><td>TXT</td><td>Authorizes sending IP ranges within 10 DNS lookups</td></tr>
          <tr><td>DKIM</td><td>TXT</td><td>Cryptographically signs message headers and body hash</td></tr>
          <tr><td>DMARC</td><td>TXT</td><td>Enforces alignment and specifies reject or quarantine policy</td></tr>
        </tbody>
      </table>
      <p>
        Run a live check with our <a href="/tools/spf-dmarc-record-generator">SPF and DMARC Generator</a>
        and review RFC 7489 specifications at <a href="https://datatracker.ietf.org/doc/html/rfc7489">IETF Datatracker RFC 7489</a>.
      </p>
      <img src="/diagrams/dmarc-alignment.png" alt="DMARC SPF and DKIM identifier alignment flow diagram" />
    </main>
  </body>
</html>`;
}

test('evaluateSeoGeoHtml scores 100/100 (12/12 PASS) on a fully optimized static HTML page', () => {
  const report = evaluateSeoGeoHtml({
    html: buildOptimalHtml(),
    url: 'https://buyernova.com/tools/domain-health-checker',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: *\nAllow: /\n',
  });
  assert.equal(report.score, 100);
  assert.equal(report.passedCount, 13);
  assert.equal(report.failedCount, 0);
  assert.equal(report.blockerFailedCount, 0);
  assert.equal(report.grade, 'A+');
  for (const check of report.checks) {
    assert.equal(check.passed, true, `Expected check #${check.number} (${check.id}) to pass, got value=${check.value}`);
  }
});

test('evaluateSeoGeoHtml catches CSR word starvation, multiple H1s, missing table/schema/alt, and blocked AI bots', () => {
  const weakHtml = `<!doctype html>
<html>
  <head>
    <title>Short</title>
    <link rel="canonical" href="/relative-path" />
    <script type="application/ld+json">{ invalid json </script>
  </head>
  <body>
    <h1>First Heading Here</h1>
    <h1>Duplicate Heading Here</h1>
    <p>Too short opening blurb.</p>
    <img src="/hero.png" />
  </body>
</html>`;

  const report = evaluateSeoGeoHtml({
    html: weakHtml,
    url: 'https://acmesaas.example.com/page',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n',
  });

  assert.equal(report.checks.find((c) => c.id === 'http_status').passed, true);
  assert.equal(report.checks.find((c) => c.id === 'title_length').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'single_h1').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'meta_description').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'canonical_tag').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'static_word_count').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'semantic_table').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'schema_json_ld').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'citations_links').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'image_alt_coverage').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'ai_crawler_robots').passed, false);
  assert.equal(report.checks.find((c) => c.id === 'answer_first_intro').passed, false);
  assert.equal(report.score, 10);
  assert.match(report.checks.find((c) => c.id === 'ai_crawler_robots').value, /GPTBot/);
  assert.match(report.checks.find((c) => c.id === 'ai_crawler_robots').value, /ClaudeBot/);
});

test('evaluateRobotsTxtForBots respects specific bot Allow overriding wildcard Disallow', () => {
  const txt = [
    'User-agent: *',
    'Disallow: /private/',
    '',
    'User-agent: GPTBot',
    'User-agent: PerplexityBot',
    'Disallow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
  ].join('\n');

  const res = evaluateRobotsTxtForBots(txt, '/guides/seo');
  assert.deepEqual(res.blockedBots, ['GPTBot', 'PerplexityBot']);
  assert.ok(res.allowedBots.includes('Googlebot'));
  assert.ok(res.allowedBots.includes('Bingbot'));
  assert.ok(res.allowedBots.includes('OAI-SearchBot'));
  assert.ok(res.allowedBots.includes('ClaudeBot'));
});

test('weightedCharLength counts ASCII as 1 and CJK characters as 2', () => {
  assert.equal(weightedCharLength('BuyerNova Domain Health Tool'), 28);
  assert.equal(weightedCharLength('域名健康检测工具'), 16);
});

test('renderScorecardSvg and writeScorecardSvg produce valid XML-escaped 1080x1350 SVG scorecard', () => {
  const report = evaluateSeoGeoHtml({
    html: buildOptimalHtml(),
    url: 'https://acmesaas.example.com/audit?<tag>=1&b=secret',
    status: 200,
    reachable: true,
  });
  const svg = renderScorecardSvg(report);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1080 1350"/);
  assert.match(svg, /Audited with open-backlink-kit v3\.0 · Free tools at buyernova\.com\/tools/);
  assert.match(svg, /\?&lt;tag&gt;=\.\.\.&amp;b=\.\.\./);
  assert.doesNotMatch(svg, /secret/);
  assert.doesNotMatch(svg, /\u2014/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-svg-test-'));
  try {
    const outSvg = path.join(tmpDir, 'card.svg');
    writeScorecardSvg(report, outSvg);
    assert.equal(fs.existsSync(outSvg), true);
    assert.throws(() => writeScorecardSvg(report, path.join(tmpDir, 'bad.txt')), /\.svg/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('auditTarget and CLI audit-url work on both local HTML files and live HTTP URLs', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-cli-audit-'));
  const htmlPath = path.join(tmpDir, 'page.html');
  const cardPath = path.join(tmpDir, 'out.svg');
  const fixPackPath = path.join(tmpDir, 'fix-pack.md');
  const growthPlanPath = path.join(tmpDir, 'growth-plan.md');
  const htmlContent = buildOptimalHtml();
  fs.writeFileSync(htmlPath, htmlContent, 'utf8');

  const server = http.createServer((req, res) => {
    if (req.url === '/robots.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('User-agent: *\nAllow: /\n');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(htmlContent);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const cliOut = execFileSync(
      process.execPath,
      [BACKLINKS_CLI, 'audit-url', htmlPath, '--card', cardPath, '--fix-pack', fixPackPath, '--growth-plan', growthPlanPath],
      { encoding: 'utf8' },
    );
    assert.match(cliOut, /Score: 100\/100 \(Grade A\+\)/);
    assert.equal(fs.existsSync(cardPath), true);
    assert.equal(fs.existsSync(fixPackPath), true);
    assert.equal(fs.existsSync(growthPlanPath), true);
    assert.match(fs.readFileSync(fixPackPath, 'utf8'), /# SEO & GEO Fix Pack/);
    assert.match(fs.readFileSync(growthPlanPath, 'utf8'), /# 30-Day SEO & GEO Traffic Growth Plan/);

    const { stdout: standaloneStdout } = await execFileAsync(
      process.execPath,
      [AUDIT_CLI, `http://127.0.0.1:${port}/guide`, '--json'],
      { encoding: 'utf8' },
    );
    const standaloneJson = JSON.parse(standaloneStdout);
    assert.equal(standaloneJson.score, 100);
    assert.equal(standaloneJson.passedCount, 13);

    const liveReport = await auditTarget(`http://127.0.0.1:${port}/guide`);
    assert.equal(liveReport.score, 100);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('scorer handles quoted > in meta tags, duplicate/body canonicals, hidden text, Arabic words, robots 503, and XML control chars', () => {
  const arabicWords = 'تحليل محركات البحث الذكية وتحسين ظهور المواقع في نتائج البحث الحديثة يتطلب محتوى ثابت واضح ومصادر موثوقة ';
  const html = `<!doctype html>
<html>
  <head>
    <title>Guide: Static HTML > Client CSR Hydration</title>
    <meta name="description" content="Why server-rendered HTML > client-only hydration for search crawlers and AI grounding systems across modern documentation sites." />
    <link rel="canonical" href="https://acmesaas.example.com/guide" />
  </head>
  <body>
    <div hidden>${'hiddenword '.repeat(350)}</div>
    <main>
      <h1>Server HTML Outperforms Client Hydration</h1>
      <p>${'word '.repeat(50)}
      <p>${arabicWords.repeat(5)}</p>
      <img src="/decorative-divider.svg" alt="" />
    </main>
  </body>
</html>`;

  const report503 = evaluateSeoGeoHtml({
    html,
    url: 'https://acmesaas.example.com/guide?secret_token=xyz987#frag',
    status: 200,
    reachable: true,
    robotsTxtStatus: 503,
    xRobotsTag: 'otherbot: noindex',
  });

  // Quoted `>` inside meta description parsed cleanly
  assert.equal(report503.checks.find((c) => c.id === 'meta_description').passed, true);
  // Hidden 350 words ignored; Arabic words counted; Answer-First <p> with omitted </p> counted
  assert.equal(report503.checks.find((c) => c.id === 'answer_first_intro').passed, true);
  // Explicit decorative alt="" passes
  assert.equal(report503.checks.find((c) => c.id === 'image_alt_coverage').passed, true);
  // HTTP 503 on robots.txt fails crawler check instead of awarding free pass
  assert.equal(report503.checks.find((c) => c.id === 'ai_crawler_robots').passed, false);
  assert.match(report503.checks.find((c) => c.id === 'ai_crawler_robots').value, /503/);

  // Control characters from HTML entities + secret query token redacted in SVG
  const dirtyReport = evaluateSeoGeoHtml({
    html: '<head><link rel="canonical" href="/guide/&#1;&#2;"></head><body></body>',
    url: 'https://acmesaas.example.com/callback?access_token=supersecret123#hash',
  });
  const svg = renderScorecardSvg(dirtyReport);
  assert.doesNotMatch(svg, /supersecret123/);
  assert.match(svg, /\?access_token=\.\.\./);
  assert.doesNotMatch(svg, /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);

  // Body duplicate canonicals fail
  const dupCanon = evaluateSeoGeoHtml({
    html: '<head><link rel="canonical" href="https://example.com/a"></head><body><link rel="canonical" href="https://example.com/b"></body>',
    url: 'https://example.com/a',
  });
  assert.equal(dupCanon.checks.find((c) => c.id === 'canonical_tag').passed, false);

  // Googlebot* wildcard user-agent recognized
  const wildRobots = evaluateRobotsTxtForBots('User-agent: Googlebot*\nDisallow: /\n', '/page');
  assert.ok(wildRobots.blockedBots.includes('Googlebot'));
});
