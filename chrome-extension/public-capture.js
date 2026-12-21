// This function is serialized by chrome.scripting. It must not close over module state.
// Individual pages and the site sample share the same limits in Node and the popup.
export async function collectInPageSnapshot(options = {}) {
  const inTab = typeof location !== 'undefined' && typeof document !== 'undefined';
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const tabOrigin = inTab ? location.origin : null;
  const pathBytes = 2 * 1024 * 1024;
  const isSensitive = u => {
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return true;
    if (tabOrigin && u.origin !== tabOrigin) return true;
    const risky = /(^|[\/_.-])(logout|log-out|signout|sign-out|unsubscribe|remove|delete|reset-password|magic-link|confirm-email|oauth|callback|checkout-session|revoke)([\/_.-]|$)/i;
    if (risky.test(decodeURIComponent(u.pathname)) || /@|%40/i.test(u.pathname)) return true;
    for (const [k,v] of u.searchParams) {
      if (/(token|session|secret|password|(?:^|[_-])(?:auth|key|code|email|signature|sig|apikey|access|jwt|nonce|ticket|action|redirect_uri|uid)(?:$|[_-]))/i.test(k) ||
          /@/.test(k+v) || risky.test(v)) return true;
    }
    return false;
  };
  const get = async (arg, timeoutMs, maxBytes) => {
    let href = '', status = 0, ttfbMs = null;
    const fail = (reason,truncated=false) => ({
      ok:false, status, captureReason:reason, truncated, ttfbMs, text:'',
      contentType:'', xRobotsTag:'', url:href, finalUrl:href,
    });
    const ctrl = new AbortController();
    const timer = setTimeout(()=>ctrl.abort(),timeoutMs);
    try {
      const u = new URL(arg);
      href = u.origin + u.pathname;
      if (isSensitive(u)) return fail('sensitive_url');
      u.hash = '';
      const start = performance.now();
      const res = await fetchImpl(u.href, {
        method:'GET', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
        redirect:'manual', signal:ctrl.signal,
        headers:{Accept:'text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.8'},
      });
      status = res.status;
      ttfbMs = Math.max(0, Math.round(performance.now() - start));
      const abortBody = (reason,truncated=false) => {
        try { res.body?.cancel?.()?.catch?.(()=>{}); } catch {}
        return fail(reason,truncated);
      };
      if (res.type==='opaqueredirect' || res.redirected || (status>=300 && status<400) ||
          (res.url && new URL(res.url).origin!==u.origin)) return abortBody('redirect_unverified');
      if (status===206 || res.headers?.get?.('content-range')) return abortBody('partial_response');
      if (status!==200) return abortBody(status?'http_'+status:'fetch_failed');
      if (Number(res.headers?.get?.('content-length'))>maxBytes) return abortBody('size_limit',true);
      const reader=res.body?.getReader?.();
      let text='';
      if (reader) {
        const decoder=new TextDecoder('utf-8');
        let total=0;
        while (true) {
          const {done,value}=await reader.read();
          if (done) break;
          total+=value.byteLength;
          if (total>maxBytes) {
            try { reader.cancel().catch(()=>{}); } catch {}
            return fail('size_limit',true);
          }
          text+=decoder.decode(value,{stream:true});
        }
        text+=decoder.decode();
      } else {
        text=await res.text();
        if (new TextEncoder().encode(text).byteLength>maxBytes) return fail('size_limit',true);
      }
      return {ok:true, status, captureReason:null, truncated:false, ttfbMs, text,
        url:u.href, finalUrl:u.href, contentType:res.headers?.get?.('content-type') || '',
        xRobotsTag:res.headers?.get?.('x-robots-tag') || ''};
    } catch {
      return fail(ctrl.signal.aborted?'timeout':'fetch_failed');
    } finally {
      clearTimeout(timer);
    }
  };
  if (options.mode==='resource') {
    return get(options.url,options.timeoutMs||8000,options.maxBytes||pathBytes);
  }
  if (!inTab || !/^https?:/.test(tabOrigin)) throw Error('Open a public HTTP(S) page first.');
  if (options.mode==='batch') {
    if (options.origin!==tabOrigin || !Array.isArray(options.urls) || options.urls.length>5) {
      throw Error('The active origin changed. Reopen the audit.');
    }
    return Promise.all(options.urls.map(u=>get(u,6000,u===tabOrigin+'/robots.txt'?512*1024:pathBytes)));
  }
  const page=await get(location.href,6500,pathBytes);
  let rob=null, domStats=null;
  if (page.ok) {
    rob=await get(tabOrigin+'/robots.txt',3000,512*1024);
    // Only bounded counts and the canonical path are needed for the comparison.
    const body=document.body?.innerText || '';
    let glyphs=0;
    const rest=body.replace(/[\u2e80-\u9fff\uf900-\ufaff\uff01-\uff60\uac00-\ud7af]/gu,()=>{glyphs++;return ' ';});
    const words=rest.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
    const canonical=document.querySelector('head link[rel~="canonical"]')?.getAttribute('href') || '';
    let clean='';
    if (canonical) {
      try {
        const parsed=new URL(canonical,location.href);
        if (!isSensitive(parsed)) clean=parsed.origin+parsed.pathname;
      } catch {}
    }
    domStats={domH1Count:document.querySelectorAll('h1').length,
      domWords:glyphs+(words?.length||0),domTableCount:document.querySelectorAll('table').length,
      domJsonLdCount:document.querySelectorAll('script[type="application/ld+json"]').length,
      domCanonical:clean};
  }
  const invalidRobots=rob && (rob.truncated || (rob.ok && /<(?:html|head|body|title|form)\b/i.test(rob.text)));
  return {
    url:page.url, rawHtml:page.text, status:page.status, reachable:page.ok, contentType:page.contentType,
    xRobotsTag:page.xRobotsTag, truncated:page.truncated, captureReason:page.captureReason,
    robotsTxt:rob?.ok && !invalidRobots ? rob.text : '', robotsTxtStatus:invalidRobots?0:(rob?.status||0),
    rawFetchFailed:!page.ok, domStats, ttfbMs:page.ttfbMs,
  };
}


export function robotResponseStatus(record) {
  if (!record || record.truncated) return 0;
  if (record.status===404 || record.status===410) return record.status;
  if (record.status===200 && (!record.ok || /<(?:html|head|body|title|form)\b/i.test(record.text))) return 0;
  return record.status || 0;
}
