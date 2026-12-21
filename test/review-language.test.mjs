import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSeoGeoCore } from '../chrome-extension/seo-geo-core.js';
import { buildJobsFixPrompt } from '../chrome-extension/seo-geo-fixes.js';
import * as copy from '../chrome-extension/page-evidence.js';

const html = '<!doctype html><html><head><title>Note</title><meta name="description" content="'+
  'A reference to compare protective inserts and measure the actual size. Use real samples to confirm fit.'+
  '"><meta name="robots" content="nosnippet"></head><body><h1>The first sample</h1>'+
  '<p>Measure the filled sample.</p><a href="/cdn-cgi/l/email-protection">Contact</a></body></html>';
const report = evaluateSeoGeoCore({url:'https://example.org/',html,protocol:'https:',status:200,
  reachable:true,ttfbMs:2800,robotsTxtStatus:200,robotsTxt:'User-agent: *\nAllow: /',contentType:'text/html'});

test('13 checks and priority jobs have Chinese guidance and relevant local targets',()=>{
  assert.equal(report.checks.length,13);
  for(const check of report.checks){
    const zh = copy.reviewFor(check.id,'zh');
    for(const key of ['impact','limit','change','retest','rollback']) assert.match(zh[key],/\p{Script=Han}/u);
    assert.match(copy.displayLabel(check,'zh'),/\p{Script=Han}/u);
    assert.equal(copy.displayLabel(check,'en'),check.label);
  }
  const metadata = report.jobs.find(j=>j.key==='indexing_metadata');
  assert.deepEqual(metadata.checkIds,['title_length']);
  assert.doesNotMatch(metadata.title,/h1|description/i);
  for(const job of report.jobs){
    assert.match(copy.jobTitle(job,'zh'),/\p{Script=Han}/u);
    for(const id of job.checkIds) assert.ok(report.checks.some(c=>c.id===id));
  }
});

test('review recommendations preserve owner controls and avoid unsupported timeouts',()=>{
  const en = buildJobsFixPrompt(report);
  assert.doesNotMatch(en,/timeout cliff|AI retrieval safety|disable cloudflare|remove nosnippet|remove restrictive|Execute the prioritized/i);
  assert.match(en,/preserve/i);
  const cn = buildJobsFixPrompt(report,{lang:'zh'});
  assert.match(cn,/修改前|复核/);
  assert.match(cn,/复核页面标题/);
});
