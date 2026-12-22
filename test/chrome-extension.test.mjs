import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditPageSnapshot } from '../chrome-extension/popup.js';
import {
  buildAiFixPrompt,
  buildAiGrowthPlanMarkdown,
  buildCheckFixSnippet,
  buildFixPackMarkdown,
} from '../chrome-extension/seo-geo-fixes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT_DIR, 'chrome-extension');

test('Chrome extension manifest.json is valid Manifest V3 with least-privilege permissions and valid PNG icons', () => {
  const manifestPath = path.join(EXT_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, '3.4.0');
  assert.equal(manifest.name, 'SEO & GEO Auditor');
  assert.ok(manifest.description.length <= 132, `manifest description too long: ${manifest.description.length}`);
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting']);
  assert.equal(manifest.action.default_popup, 'popup.html');

  for (const size of [16, 48, 128]) {
    const iconFile = manifest.icons[String(size)];
    assert.equal(iconFile, `icon${size}.png`);
    const buf = fs.readFileSync(path.join(EXT_DIR, iconFile));
    // Verify PNG magic signature
    assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    // Verify IHDR width and height match declared icon size
    assert.equal(buf.readUInt32BE(16), size);
    assert.equal(buf.readUInt32BE(20), size);
  }
});

test('The initial toolbar measurement has a fixed width before responsive rules apply', () => {
  const css = fs.readFileSync(path.join(EXT_DIR, 'popup.css'), 'utf8');
  // A max-width-only breakpoint also runs when Chrome sizes the popup at 0px.
  // This makes its first width the intrinsic width of the shortest header row.
  assert.match(css, /body\s*\{[^}]*\bwidth:\s*504px\b/);
  const adaptiveBody = [...css.matchAll(/@media\s*([^{]+)\{\s*body\s*\{[^}]*\bwidth:\s*100%/g)];
  assert.equal(adaptiveBody.length, 1);
  assert.match(adaptiveBody[0][1], /\(min-width:\s*320px\)/);
  assert.match(adaptiveBody[0][1], /\(max-width:\s*500px\)/);
});

test('Chrome extension popup.html complies with MV3 CSP and links to buyernova.com/tools?utm_source=chrome_ext', () => {
  const popupHtml = fs.readFileSync(path.join(EXT_DIR, 'popup.html'), 'utf8');
  const popupCss = fs.readFileSync(path.join(EXT_DIR, 'popup.css'), 'utf8');

  assert.ok(popupCss.length > 200);
  assert.match(popupHtml, /<script type="module" src="popup\.js"><\/script>/);
  assert.match(popupHtml, /Copy AI Fix Prompt/);
  assert.match(popupHtml, /Download fix-prompt\.txt/);
  assert.match(popupHtml, /download-fix-prompt-btn/);
  assert.match(popupHtml, /seo-health-pill/);
  assert.match(popupHtml, /ai-visibility-pill/);
  assert.match(popupHtml, /30d AI Growth Plan/);
  assert.match(popupHtml, /Fix Pack \(\.md\)/);
  assert.match(popupHtml, /lang-toggle-btn/);
  assert.match(popupHtml, /site-limit-select/);
  assert.match(popupHtml, /scan-site-btn/);
  assert.match(popupHtml, /delta-badge/);
  assert.match(popupHtml, /business-goal-input/);
  assert.equal(fs.existsSync(path.join(EXT_DIR, 'STORE_LISTING.md')), true);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'NOTICE')), true);
  assert.match(popupHtml, /Card \(PNG\)/);
  assert.match(popupHtml, /https:\/\/buyernova\.com\/tools\?utm_source=chrome_ext/);
  // MV3 forbids inline event handlers (onclick=, onload=, etc.)
  assert.doesNotMatch(popupHtml, /\son[a-z]+\s*=/i);
});

test('seo-geo-fixes generates actionable code snippets for all 12 checks, AI Fix Prompt, and Fix Pack (.md)', () => {
  const report = auditPageSnapshot({
    url: 'https://demo.example.com/pricing',
    rawHtml: '<!doctype html><html><head><title>Short</title></head><body><p>Tiny</p></body></html>',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: GPTBot\nDisallow: /\n',
    domStats: { domH1Count: 0, domWords: 1 },
  });

  // Verify every single one of the 13 check IDs maps to a dedicated fix snippet (never falls back to language: 'text')
  assert.equal(report.checks.length, 13);
  for (const check of report.checks) {
    const snip = buildCheckFixSnippet(check, report);
    assert.notEqual(snip.language, 'text', `Expected dedicated fix generator for check ID "${check.id}"`);
    assert.ok(snip.howToApply.length > 20);
    assert.ok(snip.code.length > 10);
    assert.ok(check.tier === 'blocker' || check.tier === 'geo');
    assert.ok(check.standard.length > 5);
  }

  const prompt = buildAiFixPrompt(report);
  assert.match(prompt, /https:\/\/demo\.example\.com\/pricing/);
  assert.match(prompt, /Failing Checks to Fix/);
  assert.match(prompt, /Strict Guardrails/);

  const pack = buildFixPackMarkdown(report);
  assert.match(pack, /# SEO & GEO Fix Pack: https:\/\/demo\.example\.com\/pricing/);
  assert.match(pack, /One-Click AI Auto-Fix Prompt/);
  assert.match(pack, /Ready-to-Paste Fix Snippets/);
  assert.match(pack, /application\/ld\+json/);
  assert.match(pack, /User-agent: GPTBot/);

  const growthPlan = buildAiGrowthPlanMarkdown(report, {
    businessGoal: 'B2B SaaS analytics platform',
    targetAudience: 'US SaaS founders',
  });
  assert.match(growthPlan, /# 30-Day SEO & GEO Traffic Growth Plan: demo\.example\.com/);
  assert.match(growthPlan, /Hand This Prompt Directly to Your AI Agent/);
  assert.match(growthPlan, /B2B SaaS analytics platform/);
  assert.match(growthPlan, /https:\/\/buyernova\.com\/tools/);
  assert.doesNotMatch(growthPlan, /\u2014/);

  const zhPrompt = buildAiFixPrompt(report, { lang: 'zh', businessGoal: '跨境 SaaS 工具' });
  assert.match(zhPrompt, /跨境 SaaS 工具/);
  assert.match(zhPrompt, /待修复的失败项/);
  assert.doesNotMatch(zhPrompt, /\u2014/);

  const zhPlan = buildAiGrowthPlanMarkdown(report, { lang: 'zh', businessGoal: '跨境 SaaS 工具' });
  assert.match(zhPlan, /# 30 天 SEO & GEO 流量增长执行方案：demo\.example\.com/);
  assert.match(zhPlan, /跨境 SaaS 工具/);
  assert.match(zhPlan, /https:\/\/buyernova\.com\/tools/);
  assert.doesNotMatch(zhPlan, /\u2014/);
});

test('Chrome extension auditPageSnapshot detects CSR / JS-only hidden content vs true SSR HTML', () => {
  const csrSnapshot = {
    url: 'https://spa.example.com/product',
    rawHtml: '<!doctype html><html><head><title>SPA App</title></head><body><div id="root">Loading...</div></body></html>',
    status: 200,
    reachable: true,
    robotsTxt: 'User-agent: *\nAllow: /\n',
    domStats: {
      domTitle: 'Enterprise Workflow Platform | SPA App',
      domH1Count: 1,
      domWords: 640,
      domTableCount: 1,
      domJsonLdCount: 1,
    },
  };

  const csrReport = auditPageSnapshot(csrSnapshot);
  assert.equal(csrReport.csrRisk, true);
  const wordsCheck = csrReport.checks.find((c) => c.id === 'static_word_count');
  assert.equal(wordsCheck.passed, false);
  assert.match(wordsCheck.fix, /CSR Gap/);

  const h1Check = csrReport.checks.find((c) => c.id === 'single_h1');
  assert.equal(h1Check.passed, false);
  assert.match(h1Check.fix, /client JS DOM/);

  // Raw fetch failure must NEVER certify fallback DOM as HTTP 200 or passing static words
  const failedRawReport = auditPageSnapshot({
    url: 'https://example.com/offline',
    rawHtml: '<html><body><h1>Fallback</h1><p>' + 'word '.repeat(350) + '</p></body></html>',
    status: 200,
    reachable: true,
    rawFetchFailed: true,
    domStats: { domH1Count: 1, domWords: 350 },
  });
  assert.equal(failedRawReport.score, 0);
  assert.equal(failedRawReport.checks.find((c) => c.id === 'http_status').passed, false);
  assert.equal(failedRawReport.checks.find((c) => c.id === 'static_word_count').passed, false);
});

test('All CLI binaries execute properly through npm-style symlinks and repo has zero em-dashes', async () => {
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const tmpBin = fs.mkdtempSync(path.join(os.default.tmpdir(), 'obk-symlink-bin-'));
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
    for (const [binName, relTarget] of Object.entries(pkg.bin)) {
      const linkPath = path.join(tmpBin, binName);
      fs.symlinkSync(path.join(ROOT_DIR, relTarget), linkPath);
      const out = execFileSync(process.execPath, [linkPath, '--help'], { encoding: 'utf8' });
      assert.ok(out.trim().length > 10, `Expected symlinked ${binName} --help to print usage`);
    }
  } finally {
    fs.rmSync(tmpBin, { recursive: true, force: true });
  }
});

test('Package remains 100% zero-dependency and README/SKILL/UI copy contain zero em-dashes', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '3.4.0');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);

  const filesToCheck = [
    path.join(ROOT_DIR, 'README.md'),
    path.join(ROOT_DIR, 'SKILL.md'),
    path.join(EXT_DIR, 'manifest.json'),
    path.join(EXT_DIR, 'popup.html'),
    path.join(EXT_DIR, 'popup.css'),
    path.join(EXT_DIR, 'popup.js'),
    path.join(EXT_DIR, 'seo-geo-fixes.js'),
    path.join(EXT_DIR, 'official-standards.js'),
    path.join(EXT_DIR, 'site-audit-core.js'),
  ];
  for (const file of filesToCheck) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /\u2014/, `Unexpected em-dash found in ${path.basename(file)}`);
  }
});
