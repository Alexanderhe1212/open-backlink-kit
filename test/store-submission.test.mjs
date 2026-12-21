import test from 'node:test';
import assert from 'node:assert/strict';
import {submitChrome, submitEdge} from '../release/store-submission.mjs';

const id='a'.repeat(32);
const cfg={
  CHROME_EXTENSION_ID:id, CHROME_CLIENT_ID:'client', CHROME_CLIENT_SECRET:'secret', CHROME_REFRESH_TOKEN:'refresh',
  EDGE_PRODUCT_ID:'12345678-1234-1234-1234-1234567890ab',EDGE_CLIENT_ID:'client',EDGE_API_KEY:'secret',
};
const oauth={access_token:'example'};
const operation=(value='abc')=>new Response('',{status:202,headers:{Location:value}});
function mock(arr,extra={}) {
  const calls=[];
  const opts={env:{...cfg,...extra},zip:Buffer.from('test'),version:'3.4.0',pause:async()=>{},attempts:3,
    request:async (url,opts)=>{
      assert.equal(opts.redirect,'error');
      assert.ok(!/[?&](token|secret|key)=/.test(url));
      calls.push(url);
      assert.ok(arr.length,'Unexpected request');
      const val=arr.shift();
      return val instanceof Response?val:new Response(JSON.stringify(val),{status:200});
    }};
  return {calls,opts};
}
test('missing credentials skip without a network call, partial credentials report setup errors',async()=>{
  const {calls,opts}=mock([]);
  for (const fn of [submitEdge,submitChrome]) {
    assert.match(await fn({...opts,env:{}}),/SKIPPED/);
    await assert.rejects(fn({...opts,env:{EDGE_CLIENT_ID:'a',CHROME_CLIENT_ID:'a'}}));
  }
  assert.equal(calls.length,0);
});

test('Edge binds operations to the selected product and records submission separately',async()=>{
  const {opts,calls}=mock([operation(),{id:'abc',status:'InProgress'},{id:'abc',status:'Succeeded'},
    operation('second'),{id:'second',status:'Succeeded'}]);
  assert.equal(await submitEdge(opts),'SUBMISSION_CREATED');
  assert.equal(calls.length,5);
  assert.ok(calls[2].endsWith('/submissions/draft/package/operations/abc'));
  assert.ok(calls.at(-1).endsWith('/submissions/operations/second'));
  for (const queue of [[operation('https://wrong.example/request')],[new Response('',{status:202})],
      [operation(),{status:'Failed'}],[operation(),{status:'Succeeded',id:'unrelated'}],
      [operation(),...Array(3).fill({status:'InProgress'})]]){
    const case1=mock(queue);
    await assert.rejects(submitEdge(case1.opts));
    assert.ok(case1.calls.every(url=>url.includes('api.addons.microsoftedge.microsoft.com/') && !url.endsWith('/submissions')));
  }
});

test('Chrome uses configured v2 publisher and stops on wrong version, state or item',async()=>{
  const publisher={CHROME_PUBLISHER_ID:'demo'};
  const {opts,calls}=mock([oauth,{itemId:id,uploadState:'IN_PROGRESS'},
    {itemId:id,lastAsyncUploadState:'SUCCEEDED'},{itemId:id,state:'PENDING_REVIEW'}],publisher);
  assert.equal(await submitChrome(opts),'PENDING_REVIEW');
  assert.ok(calls[1].includes('/upload/v2/publishers/demo/items/'+id+':upload'));
  assert.ok(calls[2].endsWith(':fetchStatus'));
  for(const upload of [{uploadState:'SUCCEEDED',itemId:'other'}, {itemId:id,uploadState:'FAILED'},
       {uploadState:'SUCCEEDED',crxVersion:'1',itemId:id}, {uploadState:'SUCCEEDED',itemId:id}]){
    const v=mock([oauth,upload],publisher);
    await assert.rejects(submitChrome(v.opts));
    assert.equal(v.calls.length,2);
  }
  const ok=mock([oauth,{uploadState:'SUCCEEDED',crxVersion:'3.4.0',itemId:id},{itemId:id,state:'STAGED'}],publisher);
  assert.equal(await submitChrome(ok.opts),'STAGED');
  const failed=mock([oauth,{uploadState:'SUCCEEDED',crxVersion:'3.4.0',itemId:id},{itemId:id,state:'REJECTED'}],publisher);
  await assert.rejects(submitChrome(failed.opts));
});
test('Chrome legacy transport stops unless upload completes, keeps reply bodies out of failures',async()=>{
  const failure=mock([oauth,{uploadState:'FAILURE',error:'secret'}]);
  await assert.rejects(submitChrome(failure.opts),e=>!String(e).includes('secret'));
  assert.equal(failure.calls.length,2);
  const ok=mock([oauth,{id,uploadState:'SUCCESS'},{status:['OK']}]);
  assert.equal(await submitChrome(ok.opts),'SUBMISSION_ACCEPTED');
  const denied=mock([new Response('secret',{status:401})]);
  await assert.rejects(submitChrome(denied.opts),e=>!String(e).includes('secret'));
});
