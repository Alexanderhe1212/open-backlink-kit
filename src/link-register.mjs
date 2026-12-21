/** Local read receipts are separate from publication claims and from conversions. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {auditKey, checkPublication, readPublicPage, rootDomain} from './link-evidence.mjs';

const day = value => Math.floor(Date.parse(value)/86400000);
const horizons = [7,30,90];
const direct = event => Boolean(event?.version===2 && event.direct &&
  ['verified_unqualified','verified_qualified'].includes(event.state) &&
  event.source_sha256 && event.source_status===200 && event.target_status===200 &&
  event.evidence?.some(link=>link.confirmed && link.status===200));

function folder(root,brand) {
  if (!/^[a-z0-9_-]+$/i.test(brand)) throw Error('Invalid brand');
  return path.join(root,'link-observations',brand);
}

export function readHistory(root,brand) {
  const dir=folder(root,brand);
  if (!fs.existsSync(dir)) return [];
  const all=[];
  for (const file of fs.readdirSync(dir).filter(name=>name.endsWith('.json')).sort()) {
    const contents=fs.readFileSync(path.join(dir,file),'utf8');
    if (file!==digest(contents)+'.json') throw Error('Observation checksum mismatch in '+file);
    const data=JSON.parse(contents);
    if (data.version!==2 || data.brand!==brand || !Array.isArray(data.events)) throw Error('Invalid link observation batch');
    all.push(...data.events);
  }
  return all;
}

const digest = text => createHash('sha256').update(text).digest('hex');

export function recordBatch(root,brand,events) {
  if (!events.length) return null;
  const dir=folder(root,brand);
  if (events.some(e=>e.version!==2 || !e.key || !Number.isFinite(day(e.checked_at)) || (e.brand && e.brand!==brand))) {
    throw Error('Unexpected observation or brand');
  }
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const contents=JSON.stringify({version:2,brand,events},null,2)+'\n';
  const file=path.join(dir,digest(contents)+'.json');
  if (fs.existsSync(file)) {
    if (fs.readFileSync(file,'utf8')!==contents) throw Error('Refusing to replace a changed observation file');
    return file;
  }
  const temp=path.join(dir,'.'+randomUUID()+'.tmp');
  try {
    fs.writeFileSync(temp,contents,{flag:'wx',mode:0o600});
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
  return file;
}

function publications(brand,records) {
  const byKey=new Map();
  for (const row of records) {
    if (row.status!=='published' || (row.brand && row.brand!==brand)) continue;
    byKey.set(auditKey({...row,brand}),row);
  }
  return byKey;
}

function retention(history,first,now) {
  const values={};
  for (const n of horizons) {
    if (!first || day(now)<day(first.checked_at)+n) {values[n]=first?'not_due':'no_baseline'; continue;}
    // Direct observation on the UTC due day or in the following two days only.
    const milestone=history.find(event=>{
      const age=day(event.checked_at)-day(first.checked_at);
      return age>=n && age<=n+2 && (direct(event) || event.state==='source_removed' || event.state==='target_removed');
    });
    values[n]=!milestone?'unknown':direct(milestone)?'observed':'removed';
  }
  return values;
}

export function summarizeEvidence(brand,records,events,now=new Date().toISOString()) {
  const byKey=new Map(), items=[];
  for (const item of events) {
    if (item.version!==2 || !(Date.parse(item.checked_at)<=Date.parse(now)) || (item.brand && item.brand!==brand)) continue;
    if (!byKey.has(item.key)) byKey.set(item.key,[]);
    byKey.get(item.key).push(item);
  }
  for (const key of publications(brand,records).keys()) {
    const history=(byKey.get(key)||[]).sort((a,b)=>Date.parse(a.checked_at)-Date.parse(b.checked_at));
    const latest=history.at(-1);
    const first=history.find(direct);
    const age=latest?day(now)-day(latest.checked_at):null;
    const current=!latest?'not_checked':age>7?'stale':latest.state;
    items.push({key,current,latest,first_seen:first?.checked_at || null,age_days:age,
      direct:age!==null && age<=7 && direct(latest),retention:retention(history,first,now)});
  }
  const verified=items.filter(x=>x.direct).map(x=>x.latest);
  const uniq=key=>new Set(verified.map(x=>x[key]).filter(Boolean)).size;
  const followable=verified.filter(x=>x.evidence.some(a=>a.confirmed && a.followable)).length;
  return {version:2,brand,as_of:now,tracked:items.length,direct:verified.length,
    unqualified:followable,qualified:verified.length-followable,hosts:uniq('source_host'),
    domains:uniq('source_domain'),domain_method:'suffix heuristic',identified_publishers:uniq('publisher_id'),
    unassigned_publishers:verified.filter(i=>!i.publisher_id).length,referrals:null,qualified_demand:null,items};
}

export function recheckQueue(brand,records,events,{now=new Date().toISOString(),limit=3,force=false}={}) {
  if (!Number.isSafeInteger(limit) || limit<0) throw Error('Use a non-negative integer limit');
  const byKey=publications(brand,records);
  const {items}=summarizeEvidence(brand,records,events,now);
  const grouped=new Map();
  const due=item=>item.first_seen && horizons.some(n=>{
    const elapsed=day(now)-day(item.first_seen);
    return n<=elapsed && elapsed<=n+2 && item.retention[n]==='unknown';
  });
  for (const item of items.sort((a,b)=>
    Number(due(b))-Number(due(a)) || (b.age_days??Infinity)-(a.age_days??Infinity))) {
    const row=byKey.get(item.key);
    if (!force && item.latest) {
      if (['missing_target','invalid_target','other_property','invalid_input'].includes(item.latest.state)) continue;
      if (item.age_days<1 || (item.age_days<7 && !due(item))) continue;
    }
    let source;
    try { source=rootDomain(new URL(row.url).hostname); } catch { continue; }
    if (!grouped.has(source)) grouped.set(source,[]);
    grouped.get(source).push(row);
  }
  const queue=[];
  while (grouped.size && queue.length<limit) {
    for (const [source,candidates] of grouped) {
      queue.push(candidates.shift());
      if (!candidates.length) grouped.delete(source);
      if (queue.length===limit) break;
    }
  }
  return queue;
}

export async function auditBatch(brand,domain,rows,{read=readPublicPage,delayMs=1800}={}) {
  const results=[],held=new Set(),last=new Map(),cache=new Map();
  const observe=async url=>{
    const h=new URL(url).hostname;
    if (cache.has(url)) return cache.get(url);
    if (held.has(h)) return {ok:false,status:0,error:'host_hold',finalUrl:url};
    const pause=(last.get(h)||0)+delayMs-Date.now();
    if (pause>0) await wait(pause);
    const res=await read(url);
    last.set(h,Date.now());
    if ([401,403,429,451,503].includes(res?.status)) held.add(h);
    if (res?.status===200) {
      cache.set(url,res);
      if (cache.size>6) cache.delete(cache.keys().next().value);
    }
    return res;
  };
  for (const row of rows) {
    const event=await checkPublication({...row,brand},domain,{read:observe});
    if (event.state==='source_blocked') held.add(event.source_host);
    results.push(event);
  }
  return results;
}

export function observationMap(root,brand) {
  const pool=path.join(root,'pool-audit-report.json');
  const result=new Map();
  if (!brand) return result;
  let rows=[];
  if (fs.existsSync(pool)) {
    const data=JSON.parse(fs.readFileSync(pool,'utf8'));
    if (data.version===2) rows=data.results.filter(row=>row.version===2 && row.brand===brand);
  }
  for (const item of [...rows,...readHistory(root,brand)]) {
    if (!item.key || !Number.isFinite(day(item.checked_at))) continue;
    const old=result.get(item.key);
    if (!old || Date.parse(old.checked_at)<=Date.parse(item.checked_at)) result.set(item.key,item);
  }
  return result;
}

export function formatEvidence(summary) {
  return [
    'Exact public links '+summary.direct+' / '+summary.tracked+' unique claims',
    'no observed rel/robots restriction '+summary.unqualified,
    'qualified '+summary.qualified, 'hosts '+summary.hosts, 'approx. domains '+summary.domains,
    'known publishers '+summary.identified_publishers, 'unassigned links '+summary.unassigned_publishers,
    'referral and lead attribution unknown',
  ].join(' | ');
}

export async function auditTracker(root,brand,domain,records,flags={}) {
  const history=readHistory(root,brand);
  const limit=Number(flags.limit ?? 3);
  const queue=recheckQueue(brand,records,history,{limit,force:flags.force===true});
  const offline=flags.offline || flags['dry-run'];
  const observed=offline ? [] : await auditBatch(brand,domain,queue);
  if (observed.length && !flags['no-save']) recordBatch(root,brand,observed);
  const summary=summarizeEvidence(brand,records,[...history,...observed]);
  return {...summary,checked:observed.length,queued:queue.map(row=>auditKey({...row,brand}))};
}
