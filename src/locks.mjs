/**
 * Open Backlink Kit v2.0 - 90-Day Cooldown Lock Ledger
 *
 * Configurable editorial cooldown lock (default 90 days) preventing premature
 * title/H1/slug/body churn while search engines recrawl and evaluate updates.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeUrl } from './lib.mjs';

const DAY_MS = 86400 * 1000;
const LOCK_STALE_MS = 15000;
const MISSING_LEDGER = Symbol('no local page ledger');

function timestamp(raw) {
  if (typeof raw !== 'string' || !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d{1,9})?)?(?:Z|[+-]\d\d:\d\d))?$/.test(raw)) return NaN;
  const value = Date.parse(raw);
  const date = raw.slice(0,10);
  return Number.isFinite(value) && new Date(date).toISOString().slice(0,10) === date ? value : NaN;
}

function validateLocks(locks) {
  const seen = new Set();
  if (!Array.isArray(locks)) throw Error('Invalid page-locks ledger');
  for (const record of locks) {
    const url = normalizeLockUrl(record?.url || record?.normalized_url);
    const start = record?.locked_at === undefined ? -Infinity : timestamp(record.locked_at);
    if (!url || seen.has(url) || !(timestamp(record?.expires_at) > start)) {
      throw Error('Invalid or duplicate page lock. Restore the last verified ledger before continuing.');
    }
    seen.add(url);
  }
}

/**
 * Page-specific normalization preserving non-default port and query string
 * (e.g. ?lang=de or staging :8080) while normalizing host/www/trailing-slash/fragment.
 */
export function normalizeLockUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (u.username || u.password || (u.protocol !== 'http:' && u.protocol !== 'https:')) return '';
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!host) return '';
    const isDefaultPort =
      !u.port ||
      (u.protocol === 'http:' && u.port === '80') ||
      (u.protocol === 'https:' && u.port === '443');
    const portPart = isDefaultPort ? '' : `:${u.port}`;
    const pathname = u.pathname.replace(/\/+$/, '') || '/';
    const params = [...u.searchParams.entries()].sort((a, b) =>
      a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0]),
    );
    const searchStr = params.length > 0 ? `?${new URLSearchParams(params).toString()}` : '';
    return `${host}${portPart}${pathname === '/' ? '' : pathname}${searchStr}`;
  } catch {
    return '';
  }
}

function recordMatchesUrl(record, normKey, legacyKey, rawHasPortOrQuery) {
  if (record?.normalized_url === normKey) return true;
  if (record?.url && normalizeLockUrl(record.url) === normKey) return true;
  if (!rawHasPortOrQuery && !/[?:]/.test(String(record?.url || '').replace(/^https?:\/\//i, ''))) {
    return record?.normalized_url === legacyKey;
  }
  return false;
}

export function resolveLocksFilePath(stateDir) {
  return path.join(stateDir, 'page-locks.json');
}

export function loadPageLocks(stateDir) {
  const filePath = resolveLocksFilePath(stateDir);
  let raw;
  try {
    if (!fs.lstatSync(filePath).isFile()) throw Error('Expected a regular page-locks ledger.');
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    if (fs.existsSync(filePath + '.initialized')) throw Error('Page-locks ledger missing. Restore before writing.');
    return Object.defineProperty([], MISSING_LEDGER, { value:true });
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error('Corrupted page-locks ledger. Restore before writing.');
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.locks)) {
    throw new Error(`Invalid page-locks ledger schema at ${filePath}: expected { locks: [...] }`);
  }
  if (Object.hasOwn(parsed,'count') && parsed.count !== parsed.locks.length) throw Error('Page-lock count mismatch');
  validateLocks(parsed.locks);
  return parsed.locks;
}

export function savePageLocks(stateDir, locks) {
  validateLocks(locks);
  fs.mkdirSync(stateDir, { recursive: true, mode:0o700 });
  const filePath = resolveLocksFilePath(stateDir);
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const payload = {
    updated_at: new Date().toISOString(),
    count: locks.length,
    locks,
  };
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2)+'\n', {flag:'wx',mode:0o600});
    fs.renameSync(tmpPath, filePath);
  } finally { fs.rmSync(tmpPath, {force:true}); }
  const marker = filePath + '.initialized';
  if (!fs.existsSync(marker)) fs.writeFileSync(marker,'1\n',{flag:'wx',mode:0o600});
  return filePath;
}

function sleepSync(ms) {
  const sab = new SharedArrayBuffer(4);
  const arr = new Int32Array(sab);
  Atomics.wait(arr, 0, 0, ms);
}

/**
 * Serializes concurrent read-modify-write updates across CLI and MCP processes
 * using an exclusive lockfile + atomic tmp/rename replacement.
 */
export function withLocksTransaction(stateDir, mutatorFn) {
  fs.mkdirSync(stateDir, { recursive: true, mode:0o700 });
  const mutexPath = `${resolveLocksFilePath(stateDir)}.lock`;
  let fd = null;
  const deadline = Date.now() + 3000;

  while (fd === null) {
    try {
      fd = fs.openSync(mutexPath, 'wx');
      fs.writeFileSync(fd, `${process.pid}:${Date.now()}\n`, 'utf8');
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try {
        const st = fs.statSync(mutexPath);
        if (Date.now() - st.mtimeMs > LOCK_STALE_MS) {
          fs.unlinkSync(mutexPath);
          continue;
        }
      } catch {
        // lock released concurrently
      }
      if (Date.now() >= deadline) {
        throw new Error(`Timed out acquiring page-locks mutex at ${mutexPath}`);
      }
      sleepSync(20);
    }
  }

  try {
    const current = loadPageLocks(stateDir);
    const outcome = mutatorFn(current);
    if (outcome && Array.isArray(outcome.nextLocks)) {
      savePageLocks(stateDir, outcome.nextLocks);
    }
    return outcome ? outcome.result : undefined;
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      // ignore
    }
    try {
      fs.unlinkSync(mutexPath);
    } catch {
      // ignore
    }
  }
}

export function evaluateLockRecord(record, now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const expiresMs = timestamp(record?.expires_at);
  if (!Number.isFinite(nowMs) || !Number.isFinite(expiresMs)) throw Error('Invalid page-lock date.');
  const remainingMs = expiresMs - nowMs;
  if (remainingMs > 0) {
    const daysRemaining = Math.max(1, Math.ceil(remainingMs / DAY_MS));
    return {
      locked: true,
      status: 'LOCKED',
      daysRemaining,
      record,
    };
  }
  const daysSinceExpired = Math.floor(Math.abs(remainingMs) / DAY_MS);
  return {
    locked: false,
    status: 'UNLOCKED',
    daysRemaining: 0,
    daysSinceExpired,
    record,
  };
}

export function checkPageLock(locks, url, now = new Date()) {
  const norm = normalizeLockUrl(url);
  if (!norm) {
    throw new Error('Invalid URL provided to page lock check');
  }
  validateLocks(locks);
  if (locks[MISSING_LEDGER]) {
    return {
      url, normalized_url:norm, locked:null, daysRemaining:null, record:null, status:'UNAVAILABLE',
      recommendation:'No local ledger. Check the workspace and editorial owner before editing.',
    };
  }
  const legacyNorm = normalizeUrl(url);
  const rawHasPortOrQuery = /[?]/.test(url) || /:[0-9]+/.test(String(url).replace(/^https?:\/\//i, ''));
  const found = (locks || []).find((r) => recordMatchesUrl(r, norm, legacyNorm, rawHasPortOrQuery));

  if (!found) {
    return {
      url,
      normalized_url: norm,
      locked: false,
      status: 'UNLOCKED',
      daysRemaining: 0,
      record: null,
      recommendation: 'UNLOCKED: No recorded lock in this ledger. Verify other editorial constraints before editing.',
    };
  }
  const evalRes = evaluateLockRecord(found, now);
  const recommendation = evalRes.locked
    ? `LOCKED (${evalRes.daysRemaining}d left until ${String(found.expires_at).slice(0, 10)}): Hold title/H1/slug/core edits so your active observation window is not reset.`
    : `UNLOCKED (cooldown completed on ${String(found.expires_at).slice(0, 10)}): Review GSC impressions/clicks before deciding on a new edit cycle.`;
  return {
    url: found.url || url,
    normalized_url: norm,
    ...evalRes,
    recommendation,
  };
}

export function registerPageLock(
  locks,
  {
    url,
    days = 90,
    reason = '90-day editorial observation cooldown',
    force = false,
    now = new Date(),
  } = {},
) {
  if (!url || typeof url !== 'string' || !url.trim()) {
    throw new Error('Missing URL to lock');
  }
  const norm = normalizeLockUrl(url);
  if (!norm) {
    throw new Error(`Invalid URL: ${url}`);
  }
  const parsedDays = Number(days);
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
    throw new Error(`Invalid lock duration days: ${days} (must be an integer from 1 to 3650)`);
  }

  const legacyNorm = normalizeUrl(url);
  const rawHasPortOrQuery = /[?]/.test(url) || /:[0-9]+/.test(String(url).replace(/^https?:\/\//i, ''));
  const list = Array.isArray(locks) ? [...locks] : [];
  const idx = list.findIndex((r) => recordMatchesUrl(r, norm, legacyNorm, rawHasPortOrQuery));
  const nowDate = now instanceof Date ? now : new Date(now);

  if (idx >= 0 && !force) {
    const existingEval = evaluateLockRecord(list[idx], nowDate);
    if (existingEval.locked) {
      return {
        created: false,
        alreadyLocked: true,
        daysRemaining: existingEval.daysRemaining,
        lock: list[idx],
        locks: list,
      };
    }
  }

  const lockedAtIso = nowDate.toISOString();
  const expiresAtIso = new Date(nowDate.getTime() + parsedDays * DAY_MS).toISOString();
  const cleanReason = String(reason || '').trim() || '90-day editorial observation cooldown';

  const entry = {
    url: url.trim(),
    normalized_url: norm,
    days: parsedDays,
    reason: cleanReason,
    locked_at: lockedAtIso,
    expires_at: expiresAtIso,
  };

  if (idx >= 0) {
    list[idx] = entry;
  } else {
    list.push(entry);
  }

  return {
    created: true,
    alreadyLocked: false,
    daysRemaining: parsedDays,
    lock: entry,
    locks: list,
  };
}

export function removePageLock(locks, url) {
  const norm = normalizeLockUrl(url);
  const legacyNorm = normalizeUrl(url);
  const rawHasPortOrQuery = /[?]/.test(url) || /:[0-9]+/.test(String(url).replace(/^https?:\/\//i, ''));
  const list = Array.isArray(locks) ? locks : [];
  const next = list.filter((r) => !recordMatchesUrl(r, norm, legacyNorm, rawHasPortOrQuery));
  return {
    removed: next.length < list.length,
    locks: next,
  };
}

export function listPageLocks(locks, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const active = [];
  const unlocked = [];

  for (const record of locks || []) {
    const res = evaluateLockRecord(record, nowDate);
    const enriched = {
      ...record,
      locked: res.locked,
      status: res.status,
      daysRemaining: res.daysRemaining,
    };
    if (res.locked) active.push(enriched);
    else unlocked.push(enriched);
  }

  active.sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at));
  unlocked.sort((a, b) => Date.parse(b.expires_at) - Date.parse(a.expires_at));

  return {
    ledgerAvailable: !locks?.[MISSING_LEDGER],
    total: (locks || []).length,
    activeCount: active.length,
    unlockedCount: unlocked.length,
    active,
    unlocked,
  };
}

export function formatLocksSummaryText(summary) {
  if (summary.ledgerAvailable === false) return 'No local ledger. Check the selected workspace.';
  const lines = [
    `=== 90-Day Cooldown Locks (active=${summary.activeCount}, unlocked=${summary.unlockedCount}) ===`,
    '',
    `Active Locked Pages (${summary.active.length}) - DO NOT reset title/H1/slug/core copy:`,
  ];
  if (summary.active.length === 0) {
    lines.push('  (none)');
  } else {
    for (const item of summary.active) {
      lines.push(
        `  [LOCKED ${String(item.daysRemaining).padStart(3)}d left] until ${String(item.expires_at).slice(0, 10)} | ${item.url} | ${item.reason}`,
      );
    }
  }

  lines.push('', `Cooldown Completed / Unlocked Pages (${summary.unlocked.length}) - Ready for GSC review:`);
  if (summary.unlocked.length === 0) {
    lines.push('  (none)');
  } else {
    for (const item of summary.unlocked) {
      lines.push(
        `  [UNLOCKED ${String(item.expires_at).slice(0, 10)}] ${item.url} | ${item.reason}`,
      );
    }
  }
  return lines.join('\n');
}
