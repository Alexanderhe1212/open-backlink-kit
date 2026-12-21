import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkPublication} from '../src/link-evidence.mjs';
import {summarizeEvidence,recordBatch,readHistory,recheckQueue,auditBatch} from '../src/link-register.mjs';

const url='https://news.publisher.co.uk/news', target_url='https://brand.example/box';
const brand='example', domain='brand.example';
const row={url,target_url,status:'published',note:'Private draft'};
const date=n=>new Date(Date.UTC(2026,8,1+n,12)).toISOString();
const read=async u=>({status:200,html:u===target_url?'<h1>Target</h1>':'<a href="'+target_url+'">Ref</a>',finalUrl:u});
const observation=(n,r=row)=>checkPublication({...r,brand},domain,{read,checkedAt:date(n)});

test('publisher identity stays unknown, hostname and approximate domain counts are separate',async()=>{
  const second={...row,url:'https://events.publisher.co.uk/other'};
  const rows=[row,second,{...row,status:'submitted'},row];
  const report=summarizeEvidence(brand,rows,[await observation(0),await observation(0,second)],date(0));
  assert.equal(report.direct,2);
  assert.equal(report.hosts,2);
  assert.equal(report.domains,1);
  assert.equal(report.identified_publishers,0);
  assert.equal(report.unassigned_publishers,2);
  assert.equal(report.referrals,null);
  assert.equal(report.qualified_demand,null);
  assert.equal(summarizeEvidence('other',rows,[await observation(0)],date(0)).direct,0);
});

test('retention counted only on observed dates, unknown intervals are not interpolated',async()=>{
  const events=await Promise.all([0,7,90].map(n=>observation(n)));
  const item=summarizeEvidence(brand,[row],events,date(90)).items[0];
  assert.deepEqual(item.retention,{7:'observed',30:'unknown',90:'observed'});
  const earlier=summarizeEvidence(brand,[row],events,date(6));
  assert.equal(earlier.items[0].retention[7],'not_due');
  assert.equal(earlier.direct,1);
  assert.equal(summarizeEvidence(brand,[row],events,date(60)).direct,0);
});

test('a challenge, changed landing page or stale evidence cannot count as current',async()=>{
  const initial=await observation(0);
  const blocked=await checkPublication({...row,brand},domain,{read:async()=>({status:403}),checkedAt:date(7)});
  const report=summarizeEvidence(brand,[row],[initial,blocked],date(7));
  assert.equal(report.direct,0);
  assert.equal(report.items[0].retention[7],'unknown');
  assert.equal(summarizeEvidence(brand,[{...row,target_url:target_url+'2'}],[initial],date(0)).direct,0);
  assert.equal(summarizeEvidence(brand,[row],[initial],date(9)).items[0].current,'stale');
  assert.equal(summarizeEvidence(brand,[row],[{...initial,version:1}],date(1)).direct,0);
});

test('evidence is stored separately, per brand and observation, with no duplicate batch',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'pub-record-'));
  try {
    const entry=await observation(0);
    const file=recordBatch(dir,brand,[entry]);
    assert.ok(existsSync(file));
    assert.ok(!readFileSync(file,'utf8').includes(row.note));
    assert.equal(recordBatch(dir,brand,[entry]),file);
    assert.equal(readHistory(dir,brand).length,1);
    assert.equal(readHistory(dir,'other').length,0);
    assert.throws(()=>readHistory(dir,'../path'));
    writeFileSync(file,'not a register');
    assert.throws(()=>readHistory(dir,brand));
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('budgeted queue rotates across domains, excludes fresh, held and submitted publications',async()=>{
  const rows=[row,{...row,url:url+'/a'},{...row,url:'https://different.example/b'},{...row,url:'https://more.example/c'},{...row,status:'submitted',url:'https://last.example/d'}];
  const due=recheckQueue(brand,rows,[],{now:date(0),limit:3});
  assert.equal(due.length,3);
  assert.equal(new Set(due.map(x=>new URL(x.url).hostname)).size,3);
  const history=await Promise.all(due.map(r=>observation(0,r)));
  assert.equal(recheckQueue(brand,rows,history,{now:date(2),limit:3}).length,1);
  assert.equal(recheckQueue(brand,rows,history,{now:date(7),limit:1}).length,1);
  assert.equal(recheckQueue(brand,rows,history,{now:date(7),limit:0}).length,0);
});

test('no retry of a blocked host in the same batch, read-only audit does not write any tracker data',async()=>{
  let calls=0;
  const events=await auditBatch(brand,domain,[row,{...row,url:url+'2'}],{
    read:async()=>{calls++;return {status:429};},delayMs:0
  });
  assert.equal(calls,1);
  assert.equal(events[1].state,'source_host_hold');
  assert.ok(!JSON.stringify(events).includes('Private draft'));
});
