import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewCandidate,findObservation} from '../src/link-review.mjs';
import {auditKey} from '../src/link-evidence.mjs';
import {filterDestinations, inferDomainRating, isFreePricing} from '../src/lib.mjs';

const date='2026-12-20';
const proof={source:'https://trade.example/editorial',checked_at:date,note:'Trade journal for qualified packaging engineers'};
const profile={domain:'brand.example'};
const row={website_url:'https://trade.example/resource',recommended_target:'https://brand.example/method',
  brand:'brand',pricing:'free',link_type:'dofollow',domain_rating:77,dr_source:'Ahrefs',dr_checked_at:date,
  review:{audience:proof,editorial:proof,asset:{...proof,source:'https://brand.example/method'},
    active:proof,landing:{...proof,source:'https://brand.example/method'},independent:true,
    original:true,relevant:true,terms_confirmed:true,reachable:true}};
const params={now:'2026-12-21',brandProfile:profile,trackedRecords:[]};
test('eligibility requires evidence before scores, authority or price can help',()=>{
  const ok=reviewCandidate(row,params);
  assert.equal(ok.score,100);
  assert.equal(ok.decision,'review');
  assert.equal(reviewCandidate({...row,review:null},params).decision,'research');
  for(const key of ['independent','original','relevant','terms_confirmed','reachable']){
    assert.notEqual(reviewCandidate({...row,review:{...row.review,[key]:false}},params).decision,'review');
  }
  for(const key of ['paid_rank','bulk_exchange','false_identity','mass_directory']){
    assert.equal(reviewCandidate({...row,review:{...row.review,[key]:true}},params).decision,'exclude');
  }
  assert.equal(reviewCandidate({...row,recommended_target:'https://other.example'},params).decision,'exclude');
  assert.equal(reviewCandidate({...row,review:{...row.review,editorial:{...proof,source:'https://fake.example'}}},params).decision,'research');
});
test('ratings need a tool and a current observation; no platform-wide pricing or authority invention',()=>{
  assert.equal(inferDomainRating({url:'https://github.com/demo'}),null);
  assert.equal(isFreePricing({type:'github',pricing:'unknown'}),false);
  for(const patch of [{dr_source:null},{dr_checked_at:null},{dr_checked_at:'2026-02-22'},{dr_checked_at:'2027-01-01'},{domain_rating:102}]){
    assert.equal(reviewCandidate({...row,...patch},params).rating,null);
  }
  const existing=reviewCandidate(row,{...params,trackedRecords:[{url:'https://events.trade.example/about',status:'published'}]});
  assert.equal(existing.score,95);
  assert.equal(reviewCandidate(row,{...params,now:'2027-08-01'}).decision,'research');
});

test('never match a prior generation, home page, different brand, asset or stale claim',()=>{
  const key=auditKey({brand:'brand',url:row.website_url,target_url:row.recommended_target});
  const current={version:2,checked_at:new Date().toISOString(),key,direct:true,source_sha256:'a'.repeat(64),source_status:200,
    target_status:200,followable:true,evidence:[{confirmed:true,followable:true,status:200}],state:'verified_unqualified'};
  const map=new Map([[key,current]]);
  assert.equal(findObservation(row,map),current);
  for(const patch of [{website_url:'https://trade.example/'},{brand:'other'},{recommended_target:'https://brand.example/other'}]){
    assert.equal(findObservation({...row,...patch},map),null);
  }
  for(const patch of [{version:1},{checked_at:date+'0'},{checked_at:'2001-01-01'},{checked_at:'2099-01-01'}]){
    assert.equal(findObservation(row,new Map([[key,{...current,...patch}]])),null);
  }
  assert.equal(filterDestinations([row],{dofollowOnly:true,auditMap:map}).length,1);
  assert.equal(filterDestinations([row],{dofollowOnly:true}).length,0);
  assert.equal(filterDestinations([row],{dofollowOnly:true,auditMap:new Map([[key,{...current,evidence:[]} ]])}).length,0);
});

test('only a local review can promote a public lead, even if the feed labels itself approved',()=>{
  for (const entry of [{...row,_origin:'public'},
    {...row,review:{...row.review,audience:{...proof,source:proof.source+'?token=private'}}},
    {...row,website_url:'https://trade.example/path?key=internal'},
    {...row,review:{...row.review,active:{...proof,checked_at:'2026-11-31'}} ,dr_checked_at:'2026-11-31'}]){
    const result=reviewCandidate(entry,params);
    assert.notEqual(result.decision,'review');
  }
  assert.equal(reviewCandidate({...row,_origin:'public'},params).rating,null);
  for (const n of [Infinity,-1,NaN,101]) assert.throws(()=>filterDestinations([row],{minDr:n}));
});
test('review-only includes researched trade press and keeps unknown DR separate',()=>{
  const candidate={...row,type:'editorial',_origin:'brand',domain_rating:null,dr_source:null};
  const opts={...params,brandProfile:{...profile,default_types:['directory']},reviewOnly:true};
  const out=filterDestinations([candidate],opts);
  assert.equal(out.length,1);
  assert.equal(out[0]._review.rating,null);
  assert.equal(out[0]._review.score,90);
  assert.equal(filterDestinations([candidate],{...opts,minVerifiedDr:45}).length,0);
  assert.equal(filterDestinations([candidate],{...opts,types:['directory']}).length,0);
});
