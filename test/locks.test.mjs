import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkPageLock,
  listPageLocks,
  registerPageLock,
  removePageLock,
} from '../src/locks.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKLINKS_CLI = path.join(ROOT_DIR, 'bin', 'backlinks.mjs');
const DECIDE_LOCK_CLI = path.join(ROOT_DIR, 'bin', 'decide-lock.mjs');

test('registerPageLock creates 90-day cooldown and preserves active lock when force=false', () => {
  const day0 = new Date('2026-12-01T00:00:00Z');
  const first = registerPageLock([], {
    url: 'https://www.acmesaas.example.com/guides/deliverability/',
    days: 90,
    reason: 'Initial 12-point GEO optimization',
    now: day0,
  });
  assert.equal(first.created, true);
  assert.equal(first.alreadyLocked, false);
  assert.equal(first.daysRemaining, 90);

  // Day 20: attempt to re-lock without force should NOT reset expiration
  const day20 = new Date('2026-12-21T00:00:00Z');
  const second = registerPageLock(first.locks, {
    url: 'https://acmesaas.example.com/guides/deliverability',
    days: 90,
    reason: 'Impatient edit attempt',
    now: day20,
  });
  assert.equal(second.created, false);
  assert.equal(second.alreadyLocked, true);
  assert.equal(second.daysRemaining, 70);
  assert.equal(second.lock.expires_at, first.lock.expires_at);

  const checkMid = checkPageLock(second.locks, 'https://acmesaas.example.com/guides/deliverability', day20);
  assert.equal(checkMid.locked, true);
  assert.equal(checkMid.status, 'LOCKED');
  assert.equal(checkMid.daysRemaining, 70);

  // Day 95: lock has expired -> UNLOCKED
  const day95 = new Date('2027-03-06T00:00:00Z');
  const checkAfter = checkPageLock(second.locks, 'https://acmesaas.example.com/guides/deliverability', day95);
  assert.equal(checkAfter.locked, false);
  assert.equal(checkAfter.status, 'UNLOCKED');
  assert.equal(checkAfter.daysRemaining, 0);
});

test('listPageLocks separates active locked pages from completed unlocked pages', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  const locks = [
    {
      url: 'https://acmesaas.example.com/locked-page',
      normalized_url: 'acmesaas.example.com/locked-page',
      days: 90,
      reason: 'Active lock',
      locked_at: '2026-12-01T00:00:00.000Z',
      expires_at: '2027-03-01T00:00:00.000Z',
    },
    {
      url: 'https://acmesaas.example.com/expired-page',
      normalized_url: 'acmesaas.example.com/expired-page',
      days: 90,
      reason: 'Completed lock',
      locked_at: '2026-08-01T00:00:00.000Z',
      expires_at: '2026-10-30T00:00:00.000Z',
    },
  ];
  const summary = listPageLocks(locks, now);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.unlockedCount, 1);
  assert.equal(summary.active[0].url, 'https://acmesaas.example.com/locked-page');
  assert.equal(summary.unlocked[0].url, 'https://acmesaas.example.com/expired-page');

  const afterRemove = removePageLock(locks, 'https://acmesaas.example.com/locked-page');
  assert.equal(afterRemove.removed, true);
  assert.equal(afterRemove.locks.length, 1);
});

test('CLI lock, decide-lock, and locks commands manage state ledger cleanly', () => {
  const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-locks-cli-'));
  const env = { ...process.env, BACKLINKS_STATE_DIR: tmpState };
  const targetUrl = 'https://acmesaas.example.com/blog/spf-guide';

  try {
    const beforeOut = execFileSync(process.execPath, [DECIDE_LOCK_CLI, targetUrl], { env, encoding: 'utf8' });
    assert.match(beforeOut, /\[DECISION: CHECK_LEDGER\]/);

    const lockOut = execFileSync(
      process.execPath,
      [BACKLINKS_CLI, 'lock', targetUrl, '--days', '90', '--reason', 'Published structured table'],
      { env, encoding: 'utf8' },
    );
    assert.match(lockOut, /\[OK\] Locked/);

    const holdOut = execFileSync(process.execPath, [DECIDE_LOCK_CLI, targetUrl], { env, encoding: 'utf8' });
    assert.match(holdOut, /\[DECISION: HOLD_EDITS\]/);

    const listJson = JSON.parse(
      execFileSync(process.execPath, [BACKLINKS_CLI, 'locks', '--json'], { env, encoding: 'utf8' }),
    );
    assert.equal(listJson.activeCount, 1);
    assert.equal(listJson.active[0].days, 90);

    const unlockOut = execFileSync(process.execPath, [BACKLINKS_CLI, 'lock', targetUrl, '--unlock'], {
      env,
      encoding: 'utf8',
    });
    assert.match(unlockOut, /\[OK\] Unlocked/);
    const after = execFileSync(process.execPath, [DECIDE_LOCK_CLI, targetUrl], { env, encoding: 'utf8' });
    assert.match(after, /\[DECISION: REVIEW_EDITS\]/);
  } finally {
    fs.rmSync(tmpState, { recursive: true, force: true });
  }
});

test('page locks distinguish ports and query parameters, reject fractional days, and surface corrupted ledgers', () => {
  const res = registerPageLock([], {
    url: 'https://staging.example.com:8080/pricing?lang=de',
    days: 90,
  });
  assert.equal(checkPageLock(res.locks, 'https://staging.example.com:8080/pricing?lang=de').locked, true);
  assert.equal(checkPageLock(res.locks, 'https://staging.example.com:8080/pricing?lang=fr').locked, false);
  assert.equal(checkPageLock(res.locks, 'https://staging.example.com:3000/pricing?lang=de').locked, false);

  assert.throws(() => registerPageLock([], { url: 'https://example.com/a', days: 0.25 }), /integer/);

  const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'obk-locks-corrupt-'));
  try {
    fs.writeFileSync(path.join(tmpState, 'page-locks.json'), '{not valid json', 'utf8');
    assert.throws(
      () =>
        execFileSync(process.execPath, [DECIDE_LOCK_CLI, 'https://example.com/a'], {
          env: { ...process.env, BACKLINKS_STATE_DIR: tmpState },
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        }),
      /Corrupted page-locks ledger/,
    );
  } finally {
    fs.rmSync(tmpState, { recursive: true, force: true });
  }
});
