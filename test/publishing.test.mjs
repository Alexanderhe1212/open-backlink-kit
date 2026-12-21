import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MCP_SERVER_INFO, MCP_TOOLS } from '../src/mcp-server.mjs';
import { registerPageLock, loadPageLocks, savePageLocks, checkPageLock } from '../src/locks.mjs';

const dir = fileURLToPath(new URL('..',import.meta.url));
const load = p => JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
const pkg = load('package.json');
const run = (bin, ...args) => spawnSync(process.execPath,[path.join(dir,'bin',bin),...args],{encoding:'utf8'});

test('version, list of tools and package entry points agree across distributions',()=>{
  for(const version of [MCP_SERVER_INFO.version,load('chrome-extension/manifest.json').version,
    load('chrome-extension/manifest.firefox.json').version,load('server.json').version,
    run('open-seo-mcp','--version').stdout.trim()]) assert.equal(version,pkg.version);
  const help = run('open-seo-mcp','--help');
  assert.equal(help.status,0,help.stderr);
  for(const tool of MCP_TOOLS) assert.ok(help.stdout.includes(tool.name),tool.name);
  assert.ok(Array.isArray(pkg.files));
  for(const file of [...Object.values(pkg.bin),'chrome-extension/public-capture.js','chrome-extension/page-evidence.js',
     'src/link-register.mjs','sources/example.json','brands.example.json']){
    assert.ok(pkg.files.includes(file),file);
  }
  for (const file of pkg.files) {
    assert.ok(fs.statSync(path.join(dir,file)).isFile(),file);
    assert.doesNotMatch(file,/[*?]|(?:^|\/)(?:state|\.env|brands\.json)(\/|$)|^sources\/(?!example\.json$)/);
  }
});

test('missing and unreadable lock records cannot authorize edits or silently clear a lock',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'kit-observe-'));
  try {
    const file=path.join(root,'page-locks.json');
    const url='https://example.org/notes';
    const record=registerPageLock([],{url}).lock;
    const check = extra => spawnSync(process.execPath,[path.join(dir,'bin/decide-lock.mjs'),url,...extra,'--json'],{
      env:{...process.env,BACKLINKS_STATE_DIR:root},encoding:'utf8',
    });
    const missing=check([]);
    assert.equal(JSON.parse(missing.stdout).decision,'CHECK_LEDGER');
    assert.equal(checkPageLock(loadPageLocks(root),url).status,'UNAVAILABLE');
    assert.ok(!fs.existsSync(file));
    savePageLocks(root,[record]);
    assert.equal(JSON.parse(check(['--force']).stdout).decision,'HOLD_EDITS');
    const duplicate={...record,url:url+'/'};
    for (const locks of [[null],[{}],[{...record,expires_at:'2026-02-30'}],
        [{...record,expires_at:record.locked_at}],[record,duplicate]]){
      const bad=JSON.stringify({locks});
      fs.writeFileSync(file,bad);
      assert.throws(()=>loadPageLocks(root));
      assert.notEqual(check(['--lock']).status,0);
      assert.equal(fs.readFileSync(file,'utf8'),bad);
    }
    fs.rmSync(file);
    assert.notEqual(check(['--lock']).status,0);
    assert.ok(!fs.existsSync(file));
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
