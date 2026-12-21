/**
 * Check one public source against one brand and one landing page. Never contact
 * arbitrary outbound links, follow a login prompt, or infer editorial approval.
 * Keep this dependency-free. I/O is injected so saved responses are replayable.
 */
import {createHash} from 'node:crypto';
import {isIP,BlockList} from 'node:net';
import {lookup} from 'node:dns/promises';

const hash = value => createHash('sha256').update(value).digest('hex');
const host = value => String(value || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
const qualified = /^(?:nofollow|sponsored|ugc)$/;
const tracking = /^(?:utm_[a-z_]+|gclid|fbclid|msclkid)$/i;
const sensitive = /(?:token|auth|password|secret|session|signature|passcode|credential|api[_-]?key|email|access[_-]?key|sso|nonce|x-amz-|^key$|^code$|^sig$)/i;
const blockedRoute = /\/(?:log[-_]?in|sign[-_]?in|accounts?\/login|captcha|challenge|sso|consent\/login)(?:[/?#]|$)/i;
const twoLevels = new Set(['co.uk','org.uk','gov.uk','ac.uk','net.uk','com.au','net.au','org.au','co.nz','co.in','co.jp','co.kr','com.br','com.mx','com.sg','com.tr','com.hk','com.tw','com.cn','org.cn','net.cn','co.za','com.ar','com.my','com.pl','com.ua','com.vn','co.id','co.il']);
/** Approximation for reporting, not a public suffix list or authorization check. */
export function rootDomain(value) {
  const parts = host(value).split('.');
  return parts.slice(twoLevels.has(parts.slice(-2).join('.')) ? -3 : -2).join('.');
}

function parse(raw, base) {
  if (!raw || typeof raw !== 'string' || raw.length > 4096) return null;
  try {
    const url = new URL(raw, base);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
    if ([...url.searchParams].some(([name,val]) => sensitive.test(name) || /@/.test(val))) return null;
    if (/\/(?:password-reset|magic-login|unsubscribe|signout|logout|token|invite|verify-email)(?:\/|$)/i.test(url.pathname)) return null;
    return url;
  } catch { return null; }
}

function display(value) {
  const u = parse(value);
  if (!u) return null;
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) {
    if (!/^(?:id|v|p|page|lang|tab|article|post)$/i.test(key) || !/^[\w.-]{1,100}$/.test(u.searchParams.get(key))) {
      u.searchParams.delete(key);
    }
  }
  return u.href;
}

function route(u) {
  const copy = new URL(u);
  for (const key of [...copy.searchParams.keys()]) if (tracking.test(key)) copy.searchParams.delete(key);
  copy.searchParams.sort();
  return host(copy.hostname) + (copy.pathname.replace(/\/$/, '') || '/') + copy.search;
}

export function auditKey(row) {
  const exact = value => {
    const url = parse(value);
    if (!url) return value ? 'invalid' : '';
    url.hash = '';
    return url.href;
  };
  return hash(JSON.stringify([row.brand || '', exact(row.url), exact(row.target_url)]));
}

// Node's BlockList checks IPv4-mapped IPv6 answers against IPv4 rules too.
// Treating every ::ffff: answer as loopback rejects normal dual-stack networks.
const privateRanges = new BlockList();
for (const [addr,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],
    ['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['224.0.0.0',3]]) {
  privateRanges.addSubnet(addr,bits);
}
for (const [addr,bits] of [['::',96],['fc00::',7],['fe80::',10],['ff00::',8],['64:ff9b::',96]]) {
  privateRanges.addSubnet(addr,bits,'ipv6');
}
export function localAddress(ip) {
  return !isIP(ip) || privateRanges.check(ip,isIP(ip)===4?'ipv4':'ipv6');
}

function publicShape(url) {
  if (!url) return false;
  const h=url.hostname.replace(/^\[|\]$/g,'').replace(/\.$/,'');
  if (isIP(h) || !h.includes('.') || /(?:^|\.)(?:localhost|local|internal|lan|home|invalid)$/.test(h)) return false;
  try {
    const decoded=decodeURIComponent(url.pathname);
    return !blockedRoute.test(decoded) && !/@|%40|\/(?:reset-password|password-reset|magic-login|unsubscribe|sign-out|signout|log-out|logout|delete|revoke|token|invite|verify-email)(?:\/|$)/i.test(decoded);
  } catch {return false;}
}

export function assertTrackerUrls(brand,profiles,source,target) {
  if (!publicShape(parse(source))) throw Error('Expected a public source URL without private parameters.');
  if (target==null || target==='') return;
  const u=parse(target);
  if (!publicShape(u)) throw Error('Expected a public landing URL without private parameters.');
  const match=host(u.hostname);
  for (const [name,profile] of Object.entries(profiles)) {
    const domain=host(profile.domain || parse(profile.url)?.hostname);
    if (brand!==name && domain && (match===domain || match.endsWith('.'+domain))) {
      throw Error('Another brand owns this landing URL.');
    }
  }
}

export async function probeSource(raw,opts={}) {
  const u=parse(raw);
  if(!publicShape(u)) return {url:'[withheld]',status:0,label:'NOT_CHECKED'};
  const res=await readPublicPage(raw,opts);
  const problem=issue(res);
  return {url:display(raw),status:res.status||0,label:problem?problem.toUpperCase():'READABLE_HTML',finalUrl:display(res.finalUrl)};
}

async function allowed(url, checkDns, signal) {
  if (!publicShape(url)) return false;
  const h=url.hostname.replace(/\.$/,'');
  if (!checkDns) return true;
  const addresses = await Promise.race([lookup(h, {all:true}), new Promise((_, reject) =>
    signal.addEventListener('abort', () => reject(new Error('timeout')), {once:true}))]);
  return addresses.length > 0 && addresses.every(({address}) => !localAddress(address));
}

async function readBody(res, maxBytes) {
  const reader = res.body?.getReader?.();
  if (!reader) {
    const text = await res.text();
    return Buffer.byteLength(text) > maxBytes ? {truncated:true, html:''} : {html:text};
  }
  const chunks = [];
  let size = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return {truncated:true, html:''};
    }
    chunks.push(value);
  }
  return {html:Buffer.concat(chunks).toString('utf8')};
}

export async function readPublicPage(raw, {fetchImpl=globalThis.fetch, checkDns=fetchImpl===globalThis.fetch, timeoutMs=14000, maxBytes=5*1024*1024}={}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const fail = {ok:false, status:0, html:'', finalUrl:display(raw)};
  let url = parse(raw);
  const initial = url;
  try {
    for (let step=0; step<=5; step++) {
      if (!url || !await allowed(url, checkDns, ctrl.signal)) return {...fail,error:'restricted_url'};
      // External redirects are not evidence that the recorded route is still live.
      if (host(url.hostname) !== host(initial.hostname) || (initial.protocol === 'https:' && url.protocol !== 'https:')) {
        return {...fail,finalUrl:display(url.href),error:'external_redirect'};
      }
      url.hash = '';
      const res = await fetchImpl(url.href, {
        redirect:'manual', credentials:'omit', referrerPolicy:'no-referrer', signal:ctrl.signal,
        headers:{'User-Agent':'OpenBacklinkKit/3.4 (public link verification)', Accept:'text/html,application/xhtml+xml'},
      });
      const status = res.status;
      const header = name => res.headers.get(name) || '';
      if ([301,302,303,307,308].includes(status)) {
        await res.body?.cancel();
        url = parse(header('location'), url.href);
        continue;
      }
      const meta = {status, finalUrl:url.href, contentType:header('content-type'), xRobotsTag:header('x-robots-tag')};
      if (status !== 200 || (meta.contentType && !/^application\/xhtml\+xml\b|^text\/html\b/i.test(meta.contentType))) {
        await res.body?.cancel();
        return {...fail,...meta,error:'unreadable_response'};
      }
      const body = await readBody(res, maxBytes);
      return {...meta,...body,ok:!body.truncated && !!body.html.trim()};
    }
    return {...fail,error:'redirect_limit'};
  } catch {
    return {...fail,error:ctrl.signal.aborted?'timeout':'network_error'};
  } finally { clearTimeout(timer); }
}

function decode(text) {
  return text.replace(/&(#(?:x[\da-f]{1,6}|\d{1,7})|amp|lt|gt|quot|apos|nbsp|colon|sol|period);/gi,(all,token)=>{
    if (!token.startsWith('#')) return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',colon:':',sol:'/',period:'.'}[token.toLowerCase()];
    const n = /^#x/i.test(token) ? parseInt(token.slice(2),16) : Number(token.slice(1));
    return n>0 && n<=0x10ffff ? String.fromCodePoint(n) : '\uFFFD';
  });
}

function attributes(raw) {
  const attrs = Object.create(null);
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const [,name,d,s,b] of raw.matchAll(pattern)) {
    const key = name.toLowerCase();
    if (!(key in attrs)) attrs[key]=decode(d ?? s ?? b ?? '');
    else if (key==='href' || key==='rel') attrs.ambiguous=true;
  }
  return attrs;
}

const rawTag = /^(?:script|style|textarea|title|noscript|xmp|iframe|noembed|noframes)$/;
const voidTag = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
const landmark = /^(?:nav|aside|header|footer|article|main)$/;
function* tags(html) {
  const start = /<(\/?)([a-z][a-z0-9-:]*)(?=[\s/>])/iy;
  for (let i=0; i<html.length;) {
    const pos = html.indexOf('<',i);
    if (pos<0) break;
    if (html.startsWith('<!--',pos)) {
      const end=html.indexOf('-->',pos+4);
      if (end<0) return;
      i=end+3;
      continue;
    }
    start.lastIndex=pos;
    const m=start.exec(html);
    if (!m) { i=pos+1; continue; }
    const name=m[2].toLowerCase();
    let quote='', j=start.lastIndex;
    for (; j<html.length; j++) {
      const c=html[j];
      if (quote) { if (c===quote) quote=''; }
      else if (c==='"' || c==="'") quote=c;
      else if (c==='>') break;
    }
    if (j>=html.length) return;
    i=j+1;
    if (rawTag.test(name) && !m[1]) {
      const end=new RegExp('</'+name+'\\s*>','ig');
      end.lastIndex=i;
      if (!end.exec(html)) return;
      i=end.lastIndex;
      continue;
    }
    yield {name,closing:!!m[1],attrs:attributes(html.slice(start.lastIndex,j)),pos,end:i};
  }
}

function robotsOff(value) {
  return /(?:^|[:,\s])(?:nofollow|none)(?:$|[,\s])/i.test(value || '');
}

export function inspectLinks(html, pageUrl, {xRobotsTag=''}={}) {
  const source=parse(pageUrl);
  const links=[], stack=[];
  let nofollow=robotsOff(xRobotsTag), base=null, pending=null;
  if (!source) return {links,nofollow};
  for (const {name,attrs,closing,pos,end} of tags(String(html || ''))) {
    if (closing) {
      if (name==='a' && pending) {
        const text=html.slice(pending.start, Math.min(pos,pending.start+400));
        pending.label=decode(text.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim().slice(0,120);
        links.push(pending);
        pending=null;
      }
      const idx=stack.findLastIndex(el=>el.name===name);
      if (idx>=0) stack.length=idx;
      continue;
    }
    const parent=stack.at(-1);
    const hidden=parent?.hidden || name==='template' || name==='svg' || 'hidden' in attrs ||
      attrs['aria-hidden']==='true' || /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(attrs.style || '');
    const position=landmark.test(name) ? name : parent?.position || 'body';
    if (!voidTag.test(name)) {
      if (stack.length>512) return {links:[],nofollow,malformed:true};
      stack.push({name,hidden,position});
    }
    if (name==='a') pending=null;
    if (hidden) continue;
    if (name==='meta' && /^(?:robots|googlebot|bingbot)$/i.test(attrs.name || '') && robotsOff(attrs.content)) nofollow=true;
    if (name==='base' && !base && attrs.href) base=parse(attrs.href,source.href)?.href || 'about:invalid';
    if (name!=='a' || !attrs.href || attrs.ambiguous || attrs.href.startsWith('#')) continue;
    const url=parse(attrs.href,base || source.href);
    if (!url || rootDomain(url.hostname)===rootDomain(source.hostname)) continue;
    url.hash='';
    const rel=[...new Set((attrs.rel || '').toLowerCase().split(/[,\s]+/).filter(Boolean))];
    pending={href:url.href,rel,position,start:end,followable:!rel.some(t=>qualified.test(t))};
  }
  if (nofollow) for (const item of links) item.followable=false;
  return {links,nofollow};
}

function issue(page) {
  if (!page || !page.status) return page?.error || 'network_error';
  if ([404,410].includes(page.status)) return 'removed';
  if ([401,403,429,451,503].includes(page.status)) return 'blocked';
  if (page.truncated || page.status===206) return 'incomplete';
  if (page.status!==200 || page.ok===false || !page.html?.trim() ||
      (page.contentType && !/^(?:text\/html|application\/xhtml\+xml)\b/i.test(page.contentType))) return 'unknown';
  const title=page.html.match(/<title\b[^>]*>([^<]{1,250})<\/title>/i)?.[1]?.trim() || '';
  if (blockedRoute.test(page.finalUrl) ||
      /^(?:just a moment|attention required|sign in|log in|login|access denied|security (?:check|verification)|verify (?:you|that)|robot check|are you (?:a|human)|captcha|请登录|安全验证|访问受限)/i.test(title) ||
      /(?:id=["']challenge-form|\/cdn-cgi\/challenge-platform\/.*?orchestrate\/)/i.test(page.html.slice(0,20000))) return 'blocked';
  if (/^(?:404\b|page not found|not found\b|页面不存在)/i.test(title)) return 'soft_404';
  return '';
}

/** Source observations alone never earn a live-link verdict. */
export function examineSource(row,domain,page,checkedAt=new Date().toISOString()) {
  const source=parse(row.url), requested=parse(row.target_url);
  const actual=parse(page?.finalUrl || row.url);
  const property=host(parse('https://'+domain)?.hostname);
  const result={
    version:2, key:auditKey(row), checked_at:checkedAt, source_url:display(row.url),
    source_final:display(page?.finalUrl || row.url), source_status:page?.status || 0,
    source_sha256:null, source_robots_nofollow:null,
    target_url:display(row.target_url), target_final:null, target_status:null,
    source_host:source?.hostname || null, source_domain:source?rootDomain(source.hostname):null,
    publisher_id:typeof row.publisher_id==='string' && /^[a-z0-9-]{1,64}$/i.test(row.publisher_id)?row.publisher_id:null,
    external_count:null,unqualified_count:null,official_mentions:0,
    direct:false,followable:false,evidence:[],state:'unknown',
  };
  const stop=state=>({result:{...result,state}});
  if (!source || !actual || !property) return stop('invalid_input');
  if (rootDomain(source.hostname)===rootDomain(property)) return stop('internal');
  const problem=issue(page);
  if (problem) return stop('source_'+problem);
  if (route(actual)!==route(source)) return stop('source_redirected');
  const {links,nofollow,malformed}=inspectLinks(page.html,actual.href,page);
  if (malformed) return stop('source_incomplete');
  result.source_sha256=hash(page.html);
  result.source_robots_nofollow=nofollow;
  result.external_count=links.length;
  result.unqualified_count=links.filter(i=>i.followable).length;
  const toSite=links.filter(i=>host(new URL(i.href).hostname)===property);
  result.official_mentions=toSite.length;
  if (!requested) return stop(row.target_url?'invalid_target':'missing_target');
  const matches=links.filter(i=>route(i.href)===route(requested));
  result.evidence=matches.map(i=>({
    href:display(i.href), href_sha256:hash(i.href), rel:i.rel, followable:i.followable,
    position:i.position, offset:i.start, label_sha256:hash(i.label || ''),
  }));
  if (host(requested.hostname)!==property) return stop('other_property');
  if (!matches.length) return stop(toSite.length?'other_brand_page':'no_link_in_html');
  return {result:{...result,state:'target_pending'}, matches};
}

export async function checkPublication(row,domain,{read=readPublicPage,checkedAt=new Date().toISOString()}={}) {
  const safeRead=async url=>{
    if (!parse(url)) return null;
    try { return await read(url); } catch { return null; }
  };
  const page=await safeRead(row.url);
  const {result,matches}=examineSource(row,domain,page,checkedAt);
  if (!matches) return result;
  const destinations=new Map();
  for (let i=0; i<matches.length; i++) {
    const url=matches[i].href;
    // Do not send an unbounded series of tracking URLs to a branded destination.
    if (!destinations.has(url) && destinations.size>=4) continue;
    if (!destinations.has(url)) destinations.set(url,await safeRead(url));
    const target=destinations.get(url);
    const final=parse(target?.finalUrl || url);
    const problem=issue(target);
    const reason=problem?'target_'+problem:
      (!final || route(final)!==route(row.target_url) || (row.target_url.startsWith('https:') && final.protocol!=='https:'))
        ? 'target_redirected' : null;
    const evidence=result.evidence[i];
    evidence.status=target?.status || 0;
    evidence.final=display(target?.finalUrl || url);
    evidence.confirmed=!reason;
    if (!result.direct || (!result.followable && !reason && evidence.followable)) {
      result.target_status=evidence.status;
      result.target_final=evidence.final;
      result.state=reason || (evidence.followable?'verified_unqualified':'verified_qualified');
    }
    if (!reason) {
      result.direct=true;
      result.followable ||= evidence.followable;
    }
  }
  return result;
}
