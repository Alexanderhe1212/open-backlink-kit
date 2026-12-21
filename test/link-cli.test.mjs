import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const run=(dir,args)=>spawnSync(process.execPath,[fileURLToPath(new URL('../bin/backlinks.mjs',import.meta.url)),...args],{
  env:{...process.env,BACKLINKS_BRANDS_FILE:path.join(dir,'brands.json'),BACKLINKS_STATE_DIR:dir},
  encoding:'utf8',timeout:9000});
test('audit-live offline never writes, fetches or prints private notes, even for bad data',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'link-test-'));
  try {
    const src={url:'https://news.example/test',target_url:'https://brand.example/tools',
      status:'published',note:'Internal observations for account manager'};
    const file=path.join(dir,'tracker-demo.json');
    fs.writeFileSync(path.join(dir,'brands.json'),JSON.stringify({brands:{demo:{domain:'brand.example'}}}));
    const text=JSON.stringify({brand:'demo',records:[src]});
    fs.writeFileSync(file,text);
    const before=fs.readdirSync(dir);
    const result=run(dir,['audit-live','--brand','demo','--offline','--json']);
    assert.equal(result.status,0,result.stderr);
    assert.equal(JSON.parse(result.stdout).direct,0);
    assert.equal(JSON.parse(result.stdout).checked,0);
    assert.equal(JSON.parse(result.stdout).tracked,1);
    assert.ok(!result.stdout.includes(src.note));
    assert.deepEqual(fs.readdirSync(dir),before);
    for(const broken of ['{',JSON.stringify({brand:'other',records:[src]}),'{"records":null}']){
      fs.writeFileSync(file,broken);
      const blocked=run(dir,['track','--brand','demo','--status','ready','--url',src.url]);
      assert.notEqual(blocked.status,0);
      assert.equal(fs.readFileSync(file,'utf8'),broken);
    }
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('block cross-brand targets and private links before a write or a request',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'link-input-'));
  try {
    const story='https://news.example/story';
    fs.writeFileSync(path.join(dir,'brands.json'),JSON.stringify({brands:{demo:{domain:'brand.example'},other:{domain:'other.example'}}}));
    for(const [source,target] of [[story,'https://other.example/a'],[story+'?token=internal','https://brand.example/'],
      [story,'https://brand.example/logout'],['http://127.0.0.1','https://brand.example/']]){
      const result=run(dir,['track','--brand','demo','--url',source,'--status','ready','--target',target]);
      assert.notEqual(result.status,0);
      assert.doesNotMatch(result.stderr,/internal|token=/);
    }
    const result=run(dir,['verify',story+'?token=internal']);
    assert.doesNotMatch(result.stdout+result.stderr,/internal|token=/);
    assert.ok(!fs.existsSync(path.join(dir,'tracker-demo.json')));
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('missing tracker and inconsistent declared counts are distinct from verified zero',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'missing-link-source-'));
  try {
    fs.writeFileSync(path.join(dir,'brands.json'),JSON.stringify({brands:{demo:{domain:'brand.example'}}}));
    const file=path.join(dir,'tracker-demo.json');
    for(const state of [null, {brand:'demo',count:1,records:[]}]){
      if (state) fs.writeFileSync(file,JSON.stringify(state));
      const result=run(dir,['audit-live','--brand','demo','--offline','--json']);
      assert.notEqual(result.status,0);
      assert.doesNotMatch(result.stdout,/"direct": 0/);
      if (!state) assert.ok(!fs.existsSync(file));
    }
    fs.writeFileSync(file,JSON.stringify({brand:'demo',count:0,records:[]}));
    const empty=run(dir,['audit-live','--brand','demo','--offline','--json']);
    assert.equal(empty.status,0,empty.stderr);
    assert.equal(JSON.parse(empty.stdout).direct,0);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
