import test from 'node:test';
import assert from 'node:assert/strict';
import {probeSource,localAddress, checkPublication, inspectLinks, readPublicPage, auditKey, rootDomain} from '../src/link-evidence.mjs';

const domain='brand.example';
const source='https://publisher.example/news/11';
const target='https://brand.example/tools/page';
const record={url:source, target_url:target,brand:'example'};
const ok=(html,finalUrl=source,params={})=>({status:200,html,finalUrl,contentType:'text/html',...params});
const anchor='<a href="'+target+'">Reference</a>';
const inspect=(html,opts={})=>checkPublication({...record,...opts.row},domain,{
  read:async url=>url===source?ok(html,source,opts.page):ok('<html>Verified destination</html>',url,opts.result)
});

test('no evidence from an empty page, generic outbound links, deceptive hosts or text', async()=>{
  for(const html of ['<body>No references</body>',target,'<a href="https://brand.example.invalid/">x</a>',
    '<a href="https://other.example/?ref=https://brand.example">continue</a>',
    '<a data-href="'+target+'">preview</a>', '<a href="https://brand.example@unrelated.example/">fake</a>',
    '<a href="https://brand.example:9001/tools/page">other port</a>',
    '<a href="https://brand.example/other">wrong</a>',
    '<a href="https://brand.example/tools/PAGE">wrong case</a>',
    '<a href="https://brand.example/tools/page?variant=3">changed intent</a>']){
    assert.equal((await inspect(html)).direct,false,html);
  }
});
test('ignores inert, hidden, unclosed and comment anchors, including a fake attr in JSON', async()=>{
  for(const html of ['<!-- > '+anchor+' -->','<section hidden>'+anchor+'</section>',
    '<template><template>'+anchor+'</template></template>','<textarea>'+anchor+'</textarea>',
    '<noscript>'+anchor+'</noscript>','<script type="application/ld+json">'+anchor+'</script>',
    '<style>'+anchor+'</style>', '<div data-a=\''+anchor+'\'></div>',anchor.replace('</a>',''),
    '<a href="https://other.example/" href="'+target+'">duplicate</a>']){
    assert.equal((await inspect(html)).direct,false,html);
  }
});
test('same destination, distinct anchor positions, rel and robots directives retained',async()=>{
  const html='<article><a title="A > B" href="//brand.example/tools/page?utm_source=news" rel="UGC,NOFOLLOW">Item</a></article><footer>'+anchor+'</footer>';
  const e=await inspect(html);
  assert.equal(e.direct,true);
  assert.equal(e.evidence.length,2);
  assert.equal(e.evidence[0].position,'article');
  assert.deepEqual(e.evidence[0].rel,['ugc','nofollow']);
  assert.equal(e.evidence[0].followable,false);
  assert.equal(e.evidence[1].position,'footer');
  assert.equal(e.evidence[1].followable,true);
  for(const opt of [{html:'<meta content="none" name="robots">'+html},
      {html:'<META content="NoFollow, index" NAME=googlebot>'+html},
      {html,page:{xRobotsTag:'googlebot: nofollow'}},
      {html:anchor.replace('<a ','<a rel="Sponsored" ')}]){
    const row=await inspect(opt.html,opt);
    assert.equal(row.direct,true);
    assert.equal(row.followable,false);
  }
});
test('only the real source and real landing page can verify the requested path',async()=>{
  const seen=[];
  const pr='https://github.com/owner/project/pull/18';
  const row=await checkPublication({...record,url:pr},domain,{read:async url=>{
    seen.push(url);
    return url===pr?ok('<base href="https://brand.example/tools/"><a href=page>Link</a>',pr):ok('target',target);
  }});
  assert.deepEqual(seen,[pr,target]);
  assert.equal(row.direct,true);
  assert.equal(row.followable,true);
  assert.equal(row.source_url,pr);
  assert.equal(row.target_final,target);
  assert.ok(row.checked_at);
  assert.ok(row.source_sha256);
});
test('missing target, own source or a repository stay outside official-site totals',async()=>{
  assert.equal((await inspect(anchor,{row:{target_url:null}})).state,'missing_target');
  assert.equal((await inspect(anchor,{row:{target_url:'https://github.com/a/b'}})).state,'other_property');
  const self=await checkPublication({...record,url:'https://brand.example/article'},domain,{read:async url=>ok(anchor,url)});
  assert.equal(self.direct,false);
});
test('interstitials and incomplete reads cannot verify a source or target',async()=>{
  for(const patch of [{status:0},{status:401},{status:403},{status:404},{status:429},{status:502},
    {status:206},{truncated:true},{contentType:'application/json'},{html:''},
    {html:'<title>Just a moment...</title>'+anchor},{html:'<title>Sign in</title>'+anchor},
    {finalUrl:'https://publisher.example/login'},{finalUrl:'https://fake.example/tools/page'}]){
    assert.equal((await inspect(anchor,{page:patch})).direct,false,JSON.stringify(patch));
    assert.equal((await inspect(anchor,{result:patch})).direct,false,JSON.stringify(patch));
  }
});
test('off-target and blocked redirects fail, final href and status remain auditable',async()=>{
  const a=await inspect(anchor,{result:{finalUrl:'https://brand.example/'}});
  assert.equal(a.direct,false);
  assert.equal(a.target_final,'https://brand.example/');
  assert.equal(a.target_status,200);
  const b=await inspect(anchor,{result:{status:404}});
  assert.equal(b.direct,false);
  assert.equal(b.target_status,404);
});
test('URL keys include brand, full page and intended target',()=>{
  const key=auditKey(record);
  for(const row of [{brand:'other'},{target_url:target+'-other'},{url:source+'-z'},{url:source+'?v=1'}]){
    assert.notEqual(auditKey({...record,...row}),key);
  }
  assert.equal(rootDomain('news.example.co.uk'),'example.co.uk');
  assert.equal(rootDomain('us.news.example.com'),'example.com');
});
test('page read refuses auth and private endpoints, enforces byte cap, never retries a challenge',async()=>{
  const calls=[];
  const fetchImpl=async (url,init)=>{
    calls.push(url);
    assert.equal(init.credentials,'omit');
    assert.equal(init.redirect,'manual');
    if(url===source)return new Response('denied',{status:403});
    if(url===target)return new Response('redirect',{status:302,headers:{location:'http://127.0.0.1/'}});
    return new Response('🍏'.repeat(100),{headers:{'Content-Type':'text/html'}});
  };
  for(const url of ['http://127.0.0.1','http://[::1]','https://account:pass@brand.example/','https://brand.example/path?token=secret','file:///tmp/test']){
    assert.equal((await readPublicPage(url,{fetchImpl})).ok,false);
  }
  assert.equal(calls.length,0);
  assert.equal((await readPublicPage(source,{fetchImpl})).status,403);
  assert.equal((await readPublicPage(target,{fetchImpl})).ok,false);
  assert.equal(calls.length,2);
  assert.equal((await readPublicPage(source+'-2',{fetchImpl,maxBytes:120})).truncated,true);
});
test('secrets do not appear in results or in request logs supplied to the caller',async()=>{
  const row=await inspect(anchor.replace(target,target+'?auth=secret'),{row:{note:'secret'}});
  assert.equal(row.direct,false);
  assert.ok(!JSON.stringify(row).includes('secret'));
  assert.equal(inspectLinks('<meta content="nofollow" name="robots">'+anchor,source).links[0].followable,false);
});

test('mapped DNS responses protect local addresses without rejecting public dual stack results',()=>{
  for(const ip of ['127.0.0.1','192.168.0.1','::ffff:127.0.0.1','::ffff:0a00:0003','::1','fe80::1','::']) assert.ok(localAddress(ip),ip);
  for(const ip of ['8.8.8.8','::ffff:808:808','::ffff:8.8.8.8','2606:4700:4700::1111']) assert.ok(!localAddress(ip),ip);
});

test('a blocked request stays blocked with no alternate credentials or retries',async()=>{
  let calls=0;
  const result=await probeSource(source,{fetchImpl:async (url,opts)=>{
    calls++;assert.equal(opts.credentials,'omit');return new Response('',{status:403});
  }});
  assert.equal(calls,1);
  assert.equal(result.label,'BLOCKED');
  assert.equal((await probeSource(source+'?access_token=key')).url,'[withheld]');
});
