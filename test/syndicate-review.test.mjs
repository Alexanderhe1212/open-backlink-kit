import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runIsolationGuard} from '../bin/syndicate.mjs';

test('syndication uses the canonical host and excludes private parameters',()=>{
  const brands={alpha:{domain:'publisher.example'}};
  for (const canonical_url of [
    'https://second.example/publisher.example','https://publisher.example.other.example/post',
    'https://publisher.example@second.example/', 'https://publisher.example/?token=secret',
    'https://publisher.example:8443/p',
  ]){
    const result=runIsolationGuard('alpha',{meta:{canonical_url},body:'hello'},brands);
    assert.equal(result.ok,false);
    assert.doesNotMatch(JSON.stringify(result),/secret|https:/);
  }
  const valid='https://www.publisher.example/post';
  assert.equal(runIsolationGuard('alpha',{meta:{canonical_url:valid},body:'ok'},brands).ok,true);
});

test('unsupported draft mode and misspelled flags stop before any platform request',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'social-review-'));
  try {
    const put=(name,content)=>{
      const file=path.join(dir,name);
      fs.writeFileSync(file,content);
      return file;
    };
    const article=put('post.md','---\ntitle: A short note\ncanonical_url: https://publisher.example/story\n---\n\nA public resource.');
    const stub=put('isolate.cjs',`globalThis.fetch=async (_url,options)=>{
      require('node:fs').appendFileSync('called',String(options.redirect)+' '+String(JSON.parse(options.body)?.article?.published)+'\\n');
      return new Response(JSON.stringify({url:'https://publisher.example/',id:3}),{status:201});
    };`);
    const env={
      BACKLINKS_BRANDS_FILE: put('profiles.json',JSON.stringify({brands:{alpha:{domain:'publisher.example'}}})),
      SYNDICATE_TOKEN_FILE: put('test-data.json',JSON.stringify({brands:{alpha:{
        devto_api_key:'test',linkedin_access_token:'test',linkedin_author_urn:'test',
        bluesky_handle:'test',bluesky_app_password:'test'}}})),
    };
    const call=(cmd,...args)=>spawnSync(process.execPath,['--require',stub,
      fileURLToPath(new URL('../bin/syndicate.mjs',import.meta.url)),cmd,article,'--brand','alpha',...args],{
        cwd:dir,env,encoding:'utf8',timeout:4000,
      });
    const called=path.join(dir,'called');
    for (const [cmd,mode] of [['linkedin','--draft'],['bluesky','--draft'],['all','--draft'],
      ['devto','--dryrun'],['devto','--draft=false'],['devto','--brand=alpha']]){
      assert.notEqual(call(cmd,mode).status,0);
      assert.equal(fs.existsSync(called),false);
    }
    const dry=call('all','--dry-run');
    assert.equal(dry.status,0,dry.stderr);
    assert.ok(!fs.existsSync(called));
    assert.equal(call('devto','--draft').status,0);
    assert.equal(fs.readFileSync(called,'utf8'),'error false\n');
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
