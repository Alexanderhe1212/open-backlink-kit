import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { auditTarget, evaluateSeoGeoHtml, formatAuditReportText } from '../src/seo-geo-audit.mjs';
import { auditFullSite, buildLlmsTxt, renderSiteAuditHtmlReport } from '../src/site-audit.mjs';
import { auditPageSnapshot, collectInPageSnapshot, buildAiFixPrompt, buildFixPackMarkdown } from '../chrome-extension/popup.js';
import { parseSitemapXml, extractSameOriginLinks } from '../chrome-extension/site-audit-core.js';

const origin='https://acme.example.org';
const url=origin+'/guide';
const html='<html><head><title>Guide to material choice for custom projects</title><link rel="canonical" href="'+url+'"></head><body><h1>Choosing materials for production</h1><p>'+('sample fact '.repeat(18))+'</p><p>'+'evidence '.repeat(302)+'</p></body></html>';
const page={url,rawHtml:html,status:200,reachable:true,contentType:'text/html',robotsTxtStatus:200};
const raw=(text,status=200,type='text/html')=>new Response(text,{status,headers:{'content-type':type}});
const evaluate=(overrides={})=>auditPageSnapshot({...page,...overrides});
const dom=()=>({title:'Private session title',body:{innerText:'reading '.repeat(440)},
  querySelector:()=>null,querySelectorAll:()=>[]});
function runInTab(fetch,href=url,args={}) {
  const ctx={document:dom(),location:new URL(href),AbortController,URL,Uint8Array,TextDecoder,TextEncoder,performance,setTimeout,clearTimeout,fetch,args};
  return vm.runInNewContext('('+collectInPageSnapshot.toString()+')(args)',ctx);
}
test('the serialized active tab reader never retries with a session and never exports private DOM text',async()=>{
  for (const status of [401,403,429]) {
    const calls=[];
    const snap=await runInTab(async(u,init)=>{calls.push([u,init]);return raw(html,status);});
    assert.equal(calls.length,1);
    assert.equal(calls[0][1].credentials,'omit');
    assert.equal(calls[0][1].referrerPolicy,'no-referrer');
    assert.equal(snap.status,status);
    assert.doesNotMatch(JSON.stringify(snap),/Private session|Choosing materials/);
    assert.equal(auditPageSnapshot(snap).scoreStatus,'unknown');
  }
});
test('request body caps count UTF-8 bytes and incomplete responses cannot create content recommendations',async()=>{
  const calls=[];
  const cap=await runInTab(async(u,init)=>{calls.push([u,init]);return raw('纸'.repeat(750000));});
  assert.equal(cap.truncated,true);
  const report=auditPageSnapshot(cap);
  assert.equal(report.capture.reason,'size_limit');
  assert.equal(report.scoreStatus,'unknown');
  assert.equal(report.verifiedScore,null);
  assert.equal(report.passedCount,0);
  assert.ok(report.jobs.every(j=>j.key==='verify_public_response'));
  assert.doesNotMatch(buildAiFixPrompt(report),/add an H1|300 words/i);
  assert.match(formatAuditReportText(report),/unknown/i);
  assert.match(buildFixPackMarkdown(report),/size_limit/);
  const live=await auditTarget(url,{maxBytes:1024,fetchImpl:async()=>raw('纸'.repeat(400))});
  assert.equal(live.capture.reason,'size_limit');
});
test('200 interstitials, non-HTML and partial responses are unknown instead of a content failure',()=>{
  for(const [overrides,reason] of [
    [{status:206},'partial_response'],[{truncated:true},'size_limit'],
    [{contentType:'application/json'},'not_html'],[{rawFetchFailed:true},'fetch_failed'],
    [{status:403},'http_403'],[{rawHtml:''},'empty_response'],
    [{rawHtml:'<html><title>Just a moment...</title><div id="challenge-running"></div></html>'},'verification_page'],
    [{rawHtml:'<html><title>Sign in</title><form><input type="password"></form></html>'},'sign_in_page'],
    [{rawHtml:'<html><title>Verify you are human</title></html>'},'verification_page'],
    [{usedSessionAuthFallback:true},'session_response']
  ]) {
    const r=evaluate({...overrides,domStats:{domH1Count:1,domWords:999}});
    assert.equal(r.capture.reason,reason);
    assert.equal(r.parity.available,false);
    assert.equal(r.verifiedScore,null);
    assert.equal(r.checks.filter(c=>c.state==='unknown').length,13);
    assert.equal(r.metadata.title,'');
  }
  assert.equal(evaluate({rawHtml:html.replace('sample fact','sign in to your account')}).scoreStatus,'measured');
});
test('private query values, implicit account actions and foreign redirects are excluded',async()=>{
  for (const suffix of ['?access_token=private123','?next=private123&code=abc123','?email=sample%40example.org','/unsubscribe','/logout']){
    let calls=0;
    const snap=await runInTab(async()=>{calls++;return raw(html);},url+suffix);
    assert.equal(calls,0);
    assert.equal(snap.captureReason,'sensitive_url');
    assert.doesNotMatch(JSON.stringify(snap),/private123|abc123|sample%40/);
  }
  const r=evaluate({url:url+'?secret=private123#fragment',rawHtml:html.replace(url,url+'?x=private123')});
  assert.doesNotMatch(JSON.stringify(r),/private123|#fragment/);
  const targets='<a href="/logout">x</a><a href="/ok">ok</a><a href="/unsubscribe?code=a">stop</a><a href="/private?token=x">x</a>';
  assert.deepEqual(extractSameOriginLinks(targets,origin),[origin+'/ok']);
  assert.deepEqual(parseSitemapXml('<loc>'+url+'?key=x</loc><loc>'+url+'</loc>',origin).urls,[url]);
  let redirected=0;
  const blocked=await auditTarget(url,{fetchImpl:async()=>{redirected++;return new Response('',{status:302,headers:{location:'https://elsewhere.example/other'}});}});
  assert.equal(redirected,1);
  assert.equal(blocked.scoreStatus,'unknown');
});
test('unknown robots and incomplete HTML have independent states, including unavailable local evidence',()=>{
  for (const status of [0,206,403,429,503]){
    const r=evaluate({robotsTxtStatus:status});
    const c=r.checks.find(c=>c.id==='ai_crawler_robots');
    assert.equal(c.state,'unknown'); assert.equal(r.scoreStatus,'partial');
    assert.equal(r.aiBotAccess.verified,false);assert.equal(r.aiBotAccess.aiSearch.allowed.length,0);
    assert.equal(r.verifiedScore,null);
  }
  assert.equal(evaluate({robotsTxtStatus:404}).scoreStatus,'measured');
});
test('each signal has a locator, a limit, a reversible change and a retest',()=>{
  const report=evaluate();
  for(const check of report.checks){
    for(const k of ['where','limit','change','retest','rollback'])assert.ok(check.review[k]?.length>3,check.id+' '+k);
    assert.ok(['pass','fail'].includes(check.state));
  }
  assert.equal(report.reviewGate.canPublish,null);
  assert.equal(report.reviewGate.citations,null);
  assert.equal(report.reviewGate.pageLock,'unknown');
  assert.equal(report.verifiedScore,report.score);
  const rendered=evaluate({domStats:{domH1Count:1,domWords:42,domCanonical:origin+'/different',domJsonLdCount:0}});
  assert.ok(rendered.parity.canonical.conflict);
  assert.ok(rendered.reviewGate.holds.includes('canonical_conflict'));
});
test('an AEO review compares actual FAQ questions and answers with readable copy',()=>{
  const faq={'@context':'https://schema.org','@type':'FAQPage',mainEntity:[{'@type':'Question',name:'What is included?',acceptedAnswer:{'@type':'Answer',text:'Material and finish samples.'}}]};
  const ld='<script type="application/ld+json">'+JSON.stringify(faq)+'</script>';
  const source=html.replace('</body>','<details><summary>What is included?</summary><p>Material and finish samples.</p></details>'+ld+'</body>');
  const good=evaluate({rawHtml:source});
  assert.equal(good.answers.faq.total,1);
  assert.equal(good.answers.faq.matched,1);
  assert.equal(good.answers.faq.review,0);
  assert.ok(good.answers.opening.words>20);
  const bad=evaluate({rawHtml:source.replace('<details>','<details hidden>')});
  assert.equal(bad.answers.faq.review,1);
  assert.ok(bad.reviewGate.holds.includes('faq_copy_unconfirmed'));
  assert.match(buildFixPackMarkdown(bad),/faq_copy_unconfirmed/);
  const wrong=evaluate({rawHtml:source.replace('<p>Material and finish samples.</p>','<p>Shipping only</p>')});
  assert.equal(wrong.answers.faq.matched,0);
});
test('site reports exclude incomplete samples from means, issue counts and llms drafts',async()=>{
  const fetchImpl=async u=>{
    if(u.endsWith('/robots.txt'))return raw('User-agent: *\nAllow: /',200,'text/plain');
    if(u.endsWith('/sitemap.xml'))return raw('<urlset><url><loc>'+url+'</loc></url></urlset>',200,'application/xml');
    if(u.endsWith('/llms.txt'))return raw('missing',404);
    if(u===url)return raw('no login',403);
    return raw(html);
  };
  const s=await auditFullSite(origin,{fetchImpl});
  assert.equal(s.pagesCrawled,2);
  assert.equal(s.pagesMeasured,1);
  assert.equal(s.unverifiedPages[0].reason,'http_403');
  assert.equal(s.scoreStatus,'partial');
  assert.doesNotMatch(buildLlmsTxt(s),/\/guide\b/);
  assert.match(renderSiteAuditHtmlReport(s),/http_403/);
  const empty=await auditFullSite(origin,{fetchImpl:async()=>raw('',403)});
  assert.equal(empty.pagesMeasured,0);
  assert.equal(empty.scoreStatus,'unknown');
  assert.equal(empty.topIssues.length,0);
  assert.match(renderSiteAuditHtmlReport(empty),/unverified|unknown/i);
});
test('CLI and extension agree on static evidence including the anonymous edge case',()=>{
  const cli=evaluateSeoGeoHtml({html,url,robotsTxtStatus:200});
  const pop=evaluate();
  assert.deepEqual(cli.checks,pop.checks);
  assert.deepEqual(cli.answers,pop.answers);
});

test('partial pages keep measured observations but never advertise a complete score or grade',async()=>{
  const {renderScorecardSvg}=await import('../src/seo-geo-audit.mjs');
  const {buildJobsFixPrompt}=await import('../chrome-extension/seo-geo-fixes.js');
  const result=evaluate({robotsTxtStatus:503});
  for(const text of [formatAuditReportText(result),renderScorecardSvg(result),buildJobsFixPrompt(result),buildFixPackMarkdown(result)]){
    assert.match(text,/partial|pending|unverified/i);
    assert.doesNotMatch(text,/\bgrade\s+[ABCD]|out of 100|\d+\/100/i);
  }
  const blocked=evaluate({status:403});
  assert.doesNotMatch(renderScorecardSvg(blocked),/grade [A-D]|out of 100|>FAIL</i);
});
