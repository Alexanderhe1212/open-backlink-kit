import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleMcpMessage } from '../src/mcp-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const MCP_BIN = path.join(ROOT_DIR, 'bin', 'open-seo-mcp');

test('MCP handleMcpMessage supports initialize, notifications, tools/list, and tools/call', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-mcp-unit-'));
  const htmlPath = path.join(tmpDir, 'sample.html');
  const svgPath = path.join(tmpDir, 'card.svg');
  fs.writeFileSync(
    htmlPath,
    `<!doctype html><html><head><title>Valid Engineering Guide Title For Testing</title></head><body><h1>Primary Engineering Heading</h1><p>Short text.</p></body></html>`,
    'utf8',
  );

  try {
    const initRes = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
    });
    assert.equal(initRes.result.protocolVersion, '2024-11-05');
    assert.equal(initRes.result.serverInfo.name, 'open-backlink-kit');
    assert.equal(initRes.result.serverInfo.version, '3.4.0');

    // Notifications without id must return null
    const notifRes = await handleMcpMessage({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    });
    assert.equal(notifRes, null);

    const listRes = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
    });
    const toolNames = listRes.result.tools.map((t) => t.name);
    assert.deepEqual(toolNames, [
      'audit_seo_geo_url',
      'generate_seo_geo_fix_pack',
      'generate_seo_geo_growth_plan',
      'audit_full_site',
      'sync_official_seo_standards',
      'find_whitehat_backlinks',
      'read_backlink_evidence',
      'check_90d_page_lock',
    ]);

    // 1. audit_seo_geo_url (inside workspaceDir)
    const auditRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'audit_seo_geo_url',
          arguments: { target: htmlPath, card_output_path: svgPath },
        },
      },
      { stateDir: tmpDir, workspaceDir: tmpDir },
    );
    assert.equal(auditRes.result.isError, false);
    assert.equal(typeof auditRes.result.structuredContent.score, 'number');
    assert.equal(fs.existsSync(svgPath), true);

    // 1b. generate_seo_geo_fix_pack (inside workspaceDir)
    const fixPackPath = path.join(tmpDir, 'fix-pack.md');
    const fixRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 30,
        method: 'tools/call',
        params: {
          name: 'generate_seo_geo_fix_pack',
          arguments: { target: htmlPath, fix_pack_output_path: fixPackPath },
        },
      },
      { stateDir: tmpDir, workspaceDir: tmpDir },
    );
    assert.equal(fixRes.result.isError, false);
    assert.ok(fixRes.result.structuredContent.failedCount > 0);
    assert.ok(fixRes.result.structuredContent.snippets.length === fixRes.result.structuredContent.failedCount);
    assert.match(fixRes.result.structuredContent.aiFixPrompt, /Failing Checks to Fix/);
    assert.equal(fs.existsSync(fixPackPath), true);

    // 1c. generate_seo_geo_growth_plan (inside workspaceDir)
    const growthPlanPath = path.join(tmpDir, 'growth-plan.md');
    const growthRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 32,
        method: 'tools/call',
        params: {
          name: 'generate_seo_geo_growth_plan',
          arguments: {
            target: htmlPath,
            business_goal: 'Export B2B CRM software',
            growth_plan_output_path: growthPlanPath,
          },
        },
      },
      { stateDir: tmpDir, workspaceDir: tmpDir },
    );
    assert.equal(growthRes.result.isError, false);
    assert.match(growthRes.result.structuredContent.growthPlanMarkdown, /30-Day SEO & GEO Traffic Growth Plan/);
    assert.match(growthRes.result.structuredContent.growthPlanMarkdown, /Export B2B CRM software/);
    assert.equal(fs.existsSync(growthPlanPath), true);

    // Rejects file reads outside workspaceDir
    const outsideRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 31,
        method: 'tools/call',
        params: {
          name: 'audit_seo_geo_url',
          arguments: { target: '/etc/hosts' },
        },
      },
      { stateDir: tmpDir, workspaceDir: tmpDir },
    );
    assert.equal(outsideRes.result.isError, true);

    // 2. find_whitehat_backlinks (zero-config starter pool)
    const backlinksRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'find_whitehat_backlinks',
          arguments: { category: 'saas', min_dr: 70, limit: 5 },
        },
      },
      { stateDir: tmpDir },
    );
    assert.equal(backlinksRes.result.isError, false);
    assert.ok(backlinksRes.result.structuredContent.count >= 3);
    assert.ok(backlinksRes.result.structuredContent.targets.every((t) => t.domain_rating >= 70));

    // 3. check_90d_page_lock (lock + check)
    const lockRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'check_90d_page_lock',
          arguments: { url: 'https://acmesaas.example.com/pricing', action: 'lock', days: 90, reason: 'MCP test' },
        },
      },
      { stateDir: tmpDir },
    );
    assert.equal(lockRes.result.isError, false);
    assert.equal(lockRes.result.structuredContent.created, true);

    const checkRes = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'check_90d_page_lock',
          arguments: { url: 'https://acmesaas.example.com/pricing', action: 'check' },
        },
      },
      { stateDir: tmpDir },
    );
    assert.equal(checkRes.result.structuredContent.locked, true);

    // Unknown tool -> -32602
    const unknownTool = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'nonexistent_tool' },
    });
    assert.equal(unknownTool.error.code, -32602);

    // JSON-RPC validation: empty batch, boolean id, missing method, future protocol fallback
    const emptyBatch = await handleMcpMessage([]);
    assert.equal(emptyBatch.error.code, -32600);
    const badId = await handleMcpMessage({ jsonrpc: '2.0', id: true, method: 'ping' });
    assert.equal(badId.error.code, -32600);
    const missingMethod = await handleMcpMessage({ jsonrpc: '2.0', id: 8 });
    assert.equal(missingMethod.error.code, -32600);
    const futureInit = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 9,
      method: 'initialize',
      params: { protocolVersion: '2026-01-01' },
    });
    assert.equal(futureInit.result.protocolVersion, '2025-06-18');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('bin/open-seo-mcp stdio process enforces initialize before tools/list and completes newline JSON-RPC handshake', async () => {
  const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-mcp-stdio-'));
  const child = spawn(process.execPath, [MCP_BIN], {
    env: { ...process.env, BACKLINKS_STATE_DIR: tmpState },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  try {
    const responses = [];
    let stdoutBuf = '';
    const waitForCount = (targetCount) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${targetCount} MCP responses`)), 5000);
        const check = () => {
          if (responses.length >= targetCount) {
            clearTimeout(timer);
            resolve();
          }
        };
        child.stdout.on('data', (chunk) => {
          stdoutBuf += chunk.toString('utf8');
          const lines = stdoutBuf.split('\n');
          stdoutBuf = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('{')) {
              responses.push(JSON.parse(trimmed));
            }
          }
          check();
        });
        check();
      });

    // Send newline-delimited initialize + notification + tools/list
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'initialize', params: { protocolVersion: '2025-03-26' } })}\n`,
    );
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'tools/list' })}\n`);

    await waitForCount(2);
    assert.equal(responses[0].id, 10);
    assert.equal(responses[0].result.protocolVersion, '2025-03-26');
    assert.equal(responses[1].id, 11);
    assert.equal(responses[1].result.tools.length, 8);
  } finally {
    child.kill();
    fs.rmSync(tmpState, { recursive: true, force: true });
  }
});
