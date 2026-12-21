import {auditKey, rootDomain, assertTrackerUrls} from './link-evidence.mjs';

const recent = (stamp,now,days) => {
  const age=Date.parse(now)-Date.parse(stamp);
  return typeof stamp==='string' && /^\d{4}-\d{2}-\d{2}(?:T.+)?$/.test(stamp) &&
    age>=0 && age<=days*86400000 && Number.isFinite(Date.parse(stamp.slice(0,10))) &&
    new Date(stamp.slice(0,10)).toISOString().slice(0,10)===stamp.slice(0,10);
};
function url(value) {
  try {
    assertTrackerUrls(null,{},value);
    const u = new URL(value);
    if (/^https?:$/.test(u.protocol) && !u.username && !u.password && !u.port) return u;
  } catch {}
  return null;
}
const site = value => url(value)?.hostname.replace(/^www\./,'') || '';
const source = row => row.source_url || row.url || row.submission_url || row.website_url;
const target = row => row.target_url || row.recommended_target;
const domain = value => rootDomain(site(value));

export function declaredRating(row) {
  const raw=row?.domain_rating ?? row?.dr;
  const dr=Number(raw);
  return (typeof raw==='number' || (typeof raw==='string' && raw.trim())) &&
    Number.isFinite(dr) && dr>=0 && dr<=100 ? dr : null;
}

export function findObservation(row,map,brand=row?.brand,now=new Date().toISOString()) {
  if (!map || !brand || !url(source(row))) return null;
  const key=auditKey({brand,url:source(row),target_url:target(row)});
  const hit=map.get(key);
  if (!hit || hit.version!==2 || hit.key!==key || !recent(hit.checked_at,now,7) ||
      (hit.brand && hit.brand!==brand)) return null;
  return hit;
}

export function verifiedFollowable(obs) {
  return Boolean(obs?.direct && obs.followable && obs.source_sha256 && obs.source_status===200 &&
    obs.target_status===200 && obs.state==='verified_unqualified' &&
    obs.evidence?.some(i=>i.followable && i.confirmed && i.status===200));
}

/** This is an evidence checklist for an editor, never an automatic submission. */
export function reviewCandidate(row,{brandProfile,trackedRecords=[],now=new Date().toISOString(),audit=null}={}) {
  const local=row._origin!=='public';
  const review=local ? row.review || {} : {};
  const publisher=domain(source(row));
  const official=site(brandProfile?.url || (brandProfile?.domain?'https://'+brandProfile.domain:null));
  const asset=target(row);
  const reason=[];
  const exclude=['paid_rank','bulk_exchange','false_identity','mass_directory'].filter(k=>review[k]===true);
  if (asset && official && site(asset)!==official) exclude.push('wrong_target');
  if (review.relevant===false) exclude.push('off_topic');
  if (publisher && official && publisher===rootDomain(official)) exclude.push('own_domain');
  if (audit?.state==='source_removed') exclude.push('removed');
  if (!official) reason.push('brand_required');
  if (!publisher) reason.push('source_required');
  if (!local) reason.push('local_review_required');
  if (row.website_url && row.submission_url && domain(row.website_url)!==domain(row.submission_url)) {
    reason.push('verify_submission_host');
  }
  if (!asset) reason.push('target_required');
  if (audit && /blocked|hold|unknown|incomplete|redirected|error/.test(audit.state)) reason.push('recheck_source');
  const has=(field,own=false)=>{
    const item=review[field];
    if (!item || typeof item.note!=='string' || item.note.trim().length<10 ||
        !recent(item.checked_at,now,90) || !url(item.source)) return false;
    return own ? site(item.source)===official && url(item.source).href===url(asset)?.href :
      domain(item.source)===publisher;
  };
  const rating=local && typeof row.dr_source==='string' && row.dr_source.trim().length>=2 &&
    !/^(?:unknown|assumed|default|inferred|n\/a)$/i.test(row.dr_source.trim()) && recent(row.dr_checked_at,now,90)
      ? declaredRating(row):null;
  const components={
    audience:review.relevant===true && has('audience')?30:0,
    editorial:review.independent===true && review.terms_confirmed===true && has('editorial')?20:0,
    asset:review.original===true && has('asset',true)?20:0,
    authority:(rating>=45?10:0)+(has('active')?5:0),
    landing:review.reachable===true && has('landing',true)?10:0,
    diversity:publisher && !trackedRecords.some(r=>r.status==='published' && domain(r.url)===publisher)?5:0,
  };
  for (const key of ['audience','editorial','asset','landing','authority']) if (!components[key]) reason.push(key);
  const score=Object.values(components).reduce((a,b)=>a+b,0);
  return {score,components,rating,decision:exclude.length?'exclude':reason.length || score<85?'research':'review',
    reasons:[...exclude,...reason],authority_priority:rating!==null && rating>=45};
}
