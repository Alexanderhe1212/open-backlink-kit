import assert from 'node:assert/strict';
import test from 'node:test';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {handleMcpMessage} from '../src/mcp-server.mjs';

test('read-only MCP evidence checks stay scoped to the local brand and expose aggregate observations only',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'link-mcp-'));
  const file=path.join(dir,'brands.json');
  const old=process.env.BACKLINKS_BRANDS_FILE;
  process.env.BACKLINKS_BRANDS_FILE=file;
  t.after(()=>{
    if(old===undefined) delete process.env.BACKLINKS_BRANDS_FILE;
    else process.env.BACKLINKS_BRANDS_FILE=old;
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const write=(file,data)=>fs.writeFileSync(path.join(dir,file),JSON.stringify(data));
  const call=async(name,args={})=>(await handleMcpMessage({
    jsonrpc:'2.0',id:3,method:'tools/call',params:{name,arguments:{brand:'demo',...args}},
  },{stateDir:dir,workspaceDir:dir})).result;
  const audit='read_backlink_evidence';
  write('brands.json',{brands:{demo:{domain:'brand.example'}}});
  const row={brand:'demo',status:'published',url:'https://news.example/page',
    target_url:'https://brand.example/assets',note:'sentinel-private-note'};
  const name='tracker-demo.json';
  const readMissing=await call(audit);
  assert.equal(readMissing.isError,true);
  write(name,{brand:'demo',records:[row]});
  const read=await call(audit);
  assert.equal(read.isError,false);
  assert.equal(read.structuredContent.direct,0);
  assert.equal(read.structuredContent.tracked,1);
  assert.equal(read.structuredContent.states.not_checked,1);
  assert.equal(read.structuredContent.referrals,null);
  assert.doesNotMatch(JSON.stringify(read),/news\.example|sentinel-private-note/);
  assert.deepEqual(fs.readdirSync(dir).sort(),['brands.json',name]);
  write('destinations.json',{destinations:[{name:'New source',brand:'demo',website_url:'https://publisher.example',domain_rating:91,
    link_type:'dofollow',note:'sentinel-private-note'}]});
  const discover='find_whitehat_backlinks';
  const found=await call(discover,{min_dr:0,free_only:false});
  assert.equal(found.isError,false);
  assert.equal(found.structuredContent.count,1);
  assert.equal(found.structuredContent.targets[0].datedRating,null);
  assert.equal(found.structuredContent.targets[0].linkState,'unknown');
  assert.equal(found.structuredContent.targets[0].pricing,'unknown');
  assert.doesNotMatch(JSON.stringify(found),/sentinel-private-note|\| free \||dofollow/);
  for (const flag of [{review_only:true},{dofollow_only:true},{min_verified_dr:45}]){
    const r=await call(discover,{min_dr:0,free_only:false,...flag});
    assert.equal(r.structuredContent.count,0);
  }
  write(name,{brand:'other',records:[row]});
  for (const tool of [discover,audit]) assert.equal((await call(tool)).isError,true);
});
