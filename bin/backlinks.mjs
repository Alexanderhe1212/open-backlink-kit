#!/usr/bin/env node
/**
 * Open Backlink Kit v2.0 - Universal SEO/GEO & White-Hat Backlink CLI
 * Maintained by BuyerNova (https://buyernova.com/tools) | MIT License
 *
 * Commands:
 *   backlinks audit-url <url-or-html-file> [--card <out.svg>] [--json]
 *   backlinks lock <url> [--days 90] [--reason "..."] [--force] [--unlock] [--json]
 *   backlinks decide-lock <url> [--days 90] [--reason "..."] [--lock] [--json]
 *   backlinks locks [--json]
 *   backlinks init
 *   backlinks sync
 *   backlinks brands
 *   backlinks find [--brand <slug>] [--min-dr 60] [--free-only] [--dofollow] [--type a,b] [--category a,b] [--query kw] [--limit 15] [--json]
 *   backlinks verify <url1> [url2 ...]
 *   backlinks track --brand <slug> --url <url> --status <ready|submitted|published|skipped> [--name "..."] [--dr 80] [--type github] [--target "..."] [--anchor "..."] [--note "..."]
 *   backlinks status [--brand <slug>]
 *   backlinks sync-prs --brand <slug>
 *   backlinks audit-live --brand <slug> [--limit 3] [--offline] [--no-save] [--json]
 *   backlinks import-csv --brand <slug> <file.csv> [--min-dr 50]
 *   backlinks card --brand <slug> [--limit 3] [--min-dr 60]
 *   backlinks handoff --brand <slug>
 *   backlinks export-md --brand <slug> [--out <file.md>]
 */
import { execFileSync } from 'node:child_process';
import {probeSource, assertTrackerUrls} from '../src/link-evidence.mjs';
import fs from 'node:fs';
import {auditTracker, formatEvidence, observationMap, readHistory, summarizeEvidence} from '../src/link-register.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditAnchorProfile,
  filterDestinations,
  formatTrackerMarkdown,
  mergeDestinationPools,
  parseCompetitorCsv,
  summarizeTracker,
  upsertTrackerRecord,
} from '../src/lib.mjs';
import {
  auditTarget,
  formatAuditReportText,
  writeFixPackMarkdown,
  writeFixPromptTxt,
  writeGrowthPlanMarkdown,
  writeScorecardSvg,
} from '../src/seo-geo-audit.mjs';
import { loadCachedOfficialUpdates, syncOfficialStandards } from '../src/standards-sync.mjs';
import {
  auditFullSite,
  formatSiteAuditText,
  writeLlmsTxt,
  writeSiteAuditHtmlReport,
  writeSiteFixPromptTxt,
  writeSiteGrowthPlan,
} from '../src/site-audit.mjs';
import {
  checkPageLock,
  formatLocksSummaryText,
  listPageLocks,
  loadPageLocks,
  registerPageLock,
  removePageLock,
  withLocksTransaction,
} from '../src/locks.mjs';
import { STARTER_PUBLIC_DESTINATIONS } from '../src/starter-destinations.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const STATE_DIR = process.env.BACKLINKS_STATE_DIR || path.join(ROOT_DIR, 'state');
const SOURCES_DIR = process.env.BACKLINKS_SOURCES_DIR || path.join(ROOT_DIR, 'sources');
const CACHE_PATH = path.join(STATE_DIR, 'destinations.json');
const SOURCE_URL = 'https://raw.githubusercontent.com/alvinunreal/awesome-submitlist/main/data/destinations.json';

function resolveBrandsPath() {
  if (process.env.BACKLINKS_BRANDS_FILE) return process.env.BACKLINKS_BRANDS_FILE;
  const cwdPath = path.join(process.cwd(), 'brands.json');
  if (fs.existsSync(cwdPath)) return cwdPath;
  const userPath = path.join(ROOT_DIR, 'brands.json');
  if (fs.existsSync(userPath)) return userPath;
  return path.join(ROOT_DIR, 'brands.example.json');
}

function ensureStateDir() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
}

function loadBrands() {
  const p = resolveBrandsPath();
  if (!fs.existsSync(p)) return {};
  return JSON.parse(fs.readFileSync(p, 'utf8')).brands || {};
}

const trackerVersions=new Map();
function trackerPath(brand) {
  if(!/^[a-z0-9_-]+$/i.test(brand)) throw Error('Invalid brand');
  return path.join(STATE_DIR,'tracker-'+brand+'.json');
}

function loadTracker(brand,required=false) {
  const file=trackerPath(brand);
  let raw=null;
  try {
    if (!fs.lstatSync(file).isFile()) throw Error('Expected a regular tracker file.');
    raw=fs.readFileSync(file,'utf8');
  } catch(err) {
    if (err.code!=='ENOENT') throw err;
    if (required) throw Error('No tracker for this brand. Totals are unknown.');
  }
  const data=raw===null?{records:[]}:JSON.parse(raw);
  if (!Array.isArray(data?.records) || (Object.hasOwn(data,'count') && data.count!==data.records.length) || (data.brand && data.brand!==brand) ||
      data.records.some(r=>!r || typeof r!=='object' || (r.brand && r.brand!==brand))) {
    throw Error('Invalid tracker or mismatched brand. No writes allowed.');
  }
  trackerVersions.set(brand,raw);
  return data.records;
}

function saveTracker(brand,records) {
  ensureStateDir();
  const file=trackerPath(brand);
  const previous=trackerVersions.get(brand);
  const lock=file+'.lock';
  const fd=fs.openSync(lock,'wx',0o600);
  const temp=file+'.'+process.pid+'.tmp';
  try {
    const current=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
    if (previous!==current) throw Error('Tracker changed. Reload before writing.');
    const payload={...(previous?JSON.parse(previous):{}),brand,updated_at:new Date().toISOString(),count:records.length,records};
    const text=JSON.stringify(payload,null,2)+'\n';
    fs.writeFileSync(temp,text,{flag:'wx',mode:0o600});
    fs.renameSync(temp,file);
    trackerVersions.set(brand,text);
  } finally {
    fs.closeSync(fd);
    fs.rmSync(lock,{force:true});
  }
}

function loadBrandSources(brand) {
  const p = path.join(SOURCES_DIR, `${brand}.json`);
  if (!fs.existsSync(p)) return [];
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')).destinations || [];
  } catch {
    return [];
  }
}

function loadPublicDestinations() {
  if (!fs.existsSync(CACHE_PATH)) return STARTER_PUBLIC_DESTINATIONS;
  try {
    const parsed = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')).destinations;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : STARTER_PUBLIC_DESTINATIONS;
  } catch {
    return STARTER_PUBLIC_DESTINATIONS;
  }
}

function parseFlags(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          flags[a.slice(2)] = next;
          i++;
        } else {
          flags[a.slice(2)] = true;
        }
      }
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

async function cmdSync() {
  ensureStateDir();
  const res = await fetch(SOURCE_URL, { headers: { 'User-Agent': 'open-backlink-kit/1.0' } });
  if (!res.ok) throw new Error(`Failed to fetch destinations.json: HTTP ${res.status}`);
  const data = await res.json();
  const count = Array.isArray(data.destinations) ? data.destinations.length : 0;
  fs.writeFileSync(CACHE_PATH, JSON.stringify(data), 'utf8');
  console.log(`[OK] Synced ${count} public destinations (source synced_on=${data.synced_on || 'unknown'}) -> ${CACHE_PATH}`);
}

function cmdBrands() {
  const brands = loadBrands();
  console.log(`Configured brands (${resolveBrandsPath()}):`);
  for (const [slug, b] of Object.entries(brands)) {
    const tracked = loadTracker(slug);
    const s = summarizeTracker(tracked, b.rd_milestone_target || 50);
    const customCount = loadBrandSources(slug).length;
    console.log(
      `  - ${slug.padEnd(16)} | ${b.name} (${b.domain}) | publicPool=${b.use_public_pool !== false} | brandPool=${customCount} | tracked=${s.total} | trackedPublishedHosts=${s.trackedPublishedHosts}`,
    );
  }
}

function getMergedPoolForBrand(brand, brandProfile) {
  const brandPool = brand ? loadBrandSources(brand) : [];
  const usePublic = brandProfile ? brandProfile.use_public_pool !== false : true;
  const publicPool = usePublic ? loadPublicDestinations() : [];
  if (usePublic && !publicPool.length && !brandPool.length) {
    throw new Error('Local destination cache not found. Run: node bin/backlinks.mjs sync');
  }
  return mergeDestinationPools(brandPool, publicPool, usePublic);
}

function cmdFind(flags) {
  const brand = flags.brand;
  const brands = loadBrands();
  if (brand && !brands[brand]) {
    throw new Error(`Unknown brand "${brand}". Available: ${Object.keys(brands).join(', ')}`);
  }
  const brandProfile = brand ? brands[brand] : null;
  const trackedRecords = brand ? loadTracker(brand) : [];
  const destinations = getMergedPoolForBrand(brand, brandProfile);

  const results = filterDestinations(destinations, {
    brandProfile,
    trackedRecords, brand, auditMap:observationMap(STATE_DIR,brand),
    reviewOnly:flags['review-only']===true,
    minVerifiedDr:flags['min-verified-dr']===undefined?undefined:typeof flags['min-verified-dr']==='boolean'?NaN:Number(flags['min-verified-dr']),
    minDr: flags['min-dr'] !== undefined ? (typeof flags['min-dr']==='boolean' ? NaN : Number(flags['min-dr'])) : (flags['review-only']===true || flags['min-verified-dr']!==undefined ? 0 : 50),
    freeOnly: flags['free-only'] === true || flags['free-only'] === 'true' || flags['free-only'] === undefined,
    dofollowOnly: flags.dofollow === true || flags.dofollow === 'true',
    types: flags.type ? String(flags.type).split(',').map((s) => s.trim()).filter(Boolean) : [],
    categories: flags.category ? String(flags.category).split(',').map((s) => s.trim()).filter(Boolean) : [],
    query: flags.query || '',
    includeTracked: flags['include-tracked'] === true,
    limit: flags.limit ? Number(flags.limit) : 15,
  });

  if (flags.json) {
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  console.log('Candidates only. A rating requires a dated source. “Review” still requires an editor.');
  console.log('| # | Eligibility | Score | Dated DR | Listed DR | Terms | Observed link | Missing evidence | Source |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  results.forEach((r,idx)=>{
    const item=r._review;
    console.log('| '+[idx+1,item.decision,item.score,item.rating ?? 'unknown',r.domain_rating ?? 'unknown',
      r.pricing || 'unknown',r._audit_status || 'unknown',item.reasons.join(', ') || '-',
      r.submission_url || r.website_url || '-'].join(' | ')+' |');
  });
}

async function cmdVerify(urls) {
  if (!urls.length) throw new Error('Usage: backlinks verify <url1> [url2 ...]');
  const results=[];
  for (let i=0;i<urls.length;i+=3) {
    results.push(...await Promise.all(urls.slice(i,i+3).map(url=>probeSource(url))));
  }
  console.log('Anonymous page access only. Use audit-live to check an exact link and destination.');
  for (const r of results) {
    console.log(`[${String(r.status).padStart(3)}] ${r.label.padEnd(16)} | ${r.url}`);
  }
}

function cmdTrack(flags) {
  const { brand, url, status, name, dr, type, target, anchor, note } = flags;
  if (!brand || !url || !status) {
    throw new Error('Usage: backlinks track --brand <slug> --url <url> --status <ready|submitted|published|skipped> [--name "..."] [--dr 80] [--type github] [--target "..."] [--anchor "..."] [--note "..."]');
  }
  const brands = loadBrands();
  if (!brands[brand]) throw new Error(`Unknown brand "${brand}". Available: ${Object.keys(brands).join(', ')}`);
  assertTrackerUrls(brand,brands,url,target);
  const validStatuses = new Set(['ready', 'submitted', 'published', 'skipped']);
  if (!validStatuses.has(status)) throw new Error(`Invalid status "${status}". Use: ready, submitted, published, skipped`);
  const records = loadTracker(brand);
  const updated = upsertTrackerRecord(records, {
    url,
    status,
    ...(name ? { name } : {}),
    ...(dr ? { domain_rating: Number(dr) } : {}),
    ...(type ? { type } : {}),
    ...(target ? { target_url: target } : {}),
    ...(anchor ? { anchor } : {}),
    ...(note ? { note } : {}),
  });
  saveTracker(brand, updated);
  console.log(`[OK] Tracked [${brand}] ${status.toUpperCase()} -> ${url} (total=${updated.length})`);
}

function cmdStatus(flags) {
  const brand = flags.brand;
  const brands = loadBrands();
  const targetBrands = brand ? [brand] : Object.keys(brands);
  for (const slug of targetBrands) {
    if (!brands[slug]) throw new Error(`Unknown brand "${slug}"`);
    const records = loadTracker(slug,true);
    const s = summarizeTracker(records, brands[slug].rd_milestone_target || 50);
    const verified=summarizeEvidence(slug,records,readHistory(STATE_DIR,slug));
    const pct = Math.min(100, Math.round((verified.domains / s.rdTarget) * 100));
    const anchorAudit = auditAnchorProfile(records, brands[slug].name);
    console.log(
      `[${slug}] total=${s.total} | published=${s.byStatus.published} | submitted=${s.byStatus.submitted} | ready=${s.byStatus.ready} | skipped=${s.byStatus.skipped} | ListedDR60+=${s.dr60Plus} | DirectLinks=${verified.direct} | ApproxVerifiedDomains=${verified.domains}/${s.rdTarget} (${pct}%) | anchorGuard=${anchorAudit.ok ? 'OK' : 'WARN'}`,
    );
    for (const w of anchorAudit.warnings) console.log(`  [ANCHOR WARN] ${w}`);
  }
}

function cmdSyncPrs(flags) {
  const brand = flags.brand;
  const brands = loadBrands();
  if (!brand || !brands[brand]) throw new Error('Usage: backlinks sync-prs --brand <slug>');
  const records = loadTracker(brand);
  let checked = 0;
  let promoted = 0;
  const updated = records.map((r) => {
    const m = String(r.url || '').match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/i);
    if (!m) return r;
    checked++;
    const [, repo, num] = m;
    try {
      const out = execFileSync('gh', ['pr', 'view', num, '-R', repo, '--json', 'state,mergedAt'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const info = JSON.parse(out);
      const state = String(info.state || '').toUpperCase();
      console.log(`  [${state.padEnd(6)}] ${repo}#${num}${info.mergedAt ? ` (merged ${info.mergedAt.slice(0, 10)})` : ''}`);
      if (state === 'MERGED' && r.status !== 'published') {
        promoted++;
        return { ...r, status: 'published', updated_at: new Date().toISOString(), note: `${r.note ? `${r.note}; ` : ''}MERGED ${info.mergedAt?.slice(0, 10) || ''}` };
      }
      if (state === 'CLOSED' && !info.mergedAt && r.status === 'submitted') {
        return { ...r, status: 'skipped', updated_at: new Date().toISOString(), note: `${r.note ? `${r.note}; ` : ''}PR closed without merge` };
      }
    } catch (err) {
      console.log(`  [ERROR ] ${repo}#${num}: ${err.message.split('\n')[0]}`);
    }
    return r;
  });
  saveTracker(brand, updated);
  console.log(`[OK] sync-prs [${brand}]: checked=${checked}, promoted_to_published=${promoted}`);
}

async function cmdAuditLive(flags) {
  const brand=flags.brand, profile=loadBrands()[brand];
  if (!brand || !profile?.domain) throw Error('Usage: backlinks audit-live --brand <slug> [--limit 3] [--offline] [--json]');
  const summary=await auditTracker(STATE_DIR,brand,profile.domain,loadTracker(brand,true),flags);
  if (flags.json) return console.log(JSON.stringify(summary,null,2));
  console.log('['+brand+'] checked '+summary.checked+' this run | '+formatEvidence(summary));
  for (const item of summary.items) {
    const url=item.latest?.source_url || item.key.slice(0,12);
    console.log(item.current+' | '+url+' | 7/30/90d '+Object.values(item.retention).join('/'));
  }
}

function cmdImportCsv(flags, positional) {
  const brand = flags.brand;
  const csvPath = positional[0];
  const brands = loadBrands();
  if (!brand || !brands[brand] || !csvPath || !fs.existsSync(csvPath)) {
    throw new Error('Usage: backlinks import-csv --brand <slug> <file.csv> [--min-dr 50]');
  }
  const minDr = flags['min-dr'] !== undefined ? Number(flags['min-dr']) : 50;
  const rows = parseCompetitorCsv(fs.readFileSync(csvPath, 'utf8')).filter((r) => (r.domain_rating || 0) >= minDr);
  let records = loadTracker(brand);
  const before = records.length;
  for (const row of rows) {
    records = upsertTrackerRecord(records, {
      url: row.url,
      name: row.domain,
      status: 'ready',
      type: 'competitor-csv',
      domain_rating: row.domain_rating,
      note: `Imported from ${path.basename(csvPath)}`,
    });
  }
  saveTracker(brand, records);
  console.log(`[OK] Imported ${rows.length} candidate domains (minDR=${minDr}) -> [${brand}] tracker (${before} -> ${records.length})`);
}

function cmdCard(flags) {
  const brand = flags.brand;
  const brands = loadBrands();
  if (!brand || !brands[brand]) throw new Error('Usage: backlinks card --brand <slug> [--limit 3] [--min-dr 60]');
  const b = brands[brand];
  const destinations = getMergedPoolForBrand(brand, b);
  const tracked = loadTracker(brand);
  const picks = filterDestinations(destinations, {
    brandProfile: b,
    trackedRecords:tracked,brand,reviewOnly:true,auditMap:observationMap(STATE_DIR,brand),
    minDr: flags['min-dr'] !== undefined ? (typeof flags['min-dr']==='boolean' ? NaN : Number(flags['min-dr'])) : 0,
    minVerifiedDr: flags['min-verified-dr']===undefined ? undefined :
      typeof flags['min-verified-dr']==='boolean'?NaN:Number(flags['min-verified-dr']),
    freeOnly: true,
    types: flags.type ? String(flags.type).split(',') : [],
    limit: flags.limit ? Number(flags.limit) : 3,
  });
  console.log(`=== Evidence for manual review for ${b.name} (${b.url}) ===\n`);
  console.log(`Tagline:     ${b.tagline || b.name}`);
  console.log(`Short Desc:  ${b.short_description || ''}`);
  console.log(`Full Desc:   ${b.full_description || ''}\n`);
  if (!picks.length) console.log('No reviewed candidates. Use find to inspect missing evidence.');
  picks.forEach((p, idx) => {
    console.log(`${idx + 1}. **${p.name}** (DR ${p._review.rating ?? 'unknown'}, ${p.pricing || 'unknown'}, ${p._audit_status || 'link unverified'})`);
    console.log(`   - Source to verify:  ${p.submission_url || p.website_url}`);
    console.log(`   - Target Link: ${p.target_url || p.recommended_target || 'unknown'}`);
    if (p.description) console.log(`   - Notes:       ${p.description}`);
  });
}

function cmdHandoff(flags) {
  const brand = flags.brand;
  const brands = loadBrands();
  if (!brand || !brands[brand]) throw new Error('Usage: backlinks handoff --brand <slug>');
  const b = brands[brand];
  const records = loadTracker(brand,true);
  const s = summarizeTracker(records, b.rd_milestone_target || 50);
  const published = records.filter((r) => r.status === 'published');
  const openPrs = records.filter((r) => r.status === 'submitted' && /github\.com\/.+\/pull\/\d+/i.test(r.url || ''));
  const checkDate = new Date(Date.now() + 28 * 86400 * 1000).toISOString().slice(0, 10);

  console.log(`# Backlink & GEO Handoff - ${b.name} (${b.domain})`);
  console.log(`- **Snapshot Date**: ${new Date().toISOString().slice(0, 10)}`);
  console.log(`- **28-Day Review Due**: ${checkDate} (GSC Impressions/Clicks + AI citation re-check)`);
  console.log('- '+formatEvidence(summarizeEvidence(brand,records,readHistory(STATE_DIR,brand))));
  console.log(`- **Funnel**: published=${s.byStatus.published} | submitted=${s.byStatus.submitted} | ready=${s.byStatus.ready} | skipped=${s.byStatus.skipped} | ListedDR60+=${s.dr60Plus}\n`);

  console.log(`## Publication claims, check the observation register (${published.length})`);
  if (!published.length) console.log('- (none yet)');
  for (const r of published) console.log(`- [Listed DR ${r.domain_rating || '-'}] ${r.name}: ${r.url}`);

  console.log(`\n## Open GitHub PRs to Monitor (${openPrs.length})`);
  if (!openPrs.length) console.log('- (none)');
  for (const r of openPrs) console.log(`- ${r.name}: ${r.url}`);
}

function cmdInit() {
  const targetPath = path.join(process.cwd(), 'brands.json');
  if (fs.existsSync(targetPath)) {
    console.log(`[SKIP] brands.json already exists at ${targetPath} - not overwriting. Edit it directly to configure your brand(s).`);
    return;
  }
  const cwdExample = path.join(process.cwd(), 'brands.example.json');
  const templatePath = fs.existsSync(cwdExample) ? cwdExample : path.join(ROOT_DIR, 'brands.example.json');
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found: ${templatePath}`);
  }
  fs.copyFileSync(templatePath, targetPath);
  console.log(`[OK] Created ${targetPath} from ${path.basename(templatePath)}.`);
  console.log('Next: edit brands.json with your brand domain, tagline, and isolation_terms, then run: node bin/backlinks.mjs sync');
}

function cmdExportMd(flags) {
  const brand = flags.brand;
  const brands = loadBrands();
  if (!brand || !brands[brand]) {
    throw new Error(`Usage: backlinks export-md --brand <slug> [--out <file.md>] (available: ${Object.keys(brands).join(', ')})`);
  }
  const records = loadTracker(brand,true);
  const md = formatTrackerMarkdown(records, brands[brand], { brandSlug: brand });
  if (flags.out) {
    const outPath = path.resolve(String(flags.out));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, md, 'utf8');
    console.log(`[OK] Exported Markdown progress table for [${brand}] -> ${outPath}`);
    return;
  }
  process.stdout.write(md);
}

async function cmdAuditUrl(flags, positional) {
  const target = positional[0] || flags.url || flags.target;
  if (!target || typeof target !== 'string') {
    throw new Error('Usage: backlinks audit-url <url-or-html-file> [--card <out.svg>] [--fix-pack <out.md>] [--growth-plan <out.md>] [--json]');
  }
  const report = await auditTarget(target);
  let cardPath = null;
  if (flags.card && typeof flags.card === 'string') {
    cardPath = writeScorecardSvg(report, flags.card);
  }
  let fixPackPath = null;
  const rawFixPack = flags['fix-pack'] || flags.fixPack;
  if (rawFixPack && typeof rawFixPack === 'string') {
    fixPackPath = writeFixPackMarkdown(report, rawFixPack);
  }
  let fixPromptPath = null;
  const rawFixPrompt = flags['fix-prompt'] || flags.fixPrompt;
  if (rawFixPrompt && typeof rawFixPrompt === 'string') {
    fixPromptPath = writeFixPromptTxt(report, rawFixPrompt, {
      lang: flags.lang === 'zh' ? 'zh' : 'en',
      businessGoal: typeof flags.goal === 'string' ? flags.goal : '',
    });
  }
  let growthPlanPath = null;
  const rawGrowthPlan = flags['growth-plan'] || flags.growthPlan;
  if (rawGrowthPlan && typeof rawGrowthPlan === 'string') {
    const cachedFeed = loadCachedOfficialUpdates(STATE_DIR);
    growthPlanPath = writeGrowthPlanMarkdown(report, rawGrowthPlan, {
      businessGoal: typeof flags.goal === 'string' ? flags.goal : '',
      targetAudience: typeof flags.audience === 'string' ? flags.audience : '',
      lang: flags.lang === 'zh' ? 'zh' : 'en',
      officialUpdates: cachedFeed?.updates || [],
    });
  }
  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          ...report,
          ...(cardPath ? { scorecardSvgPath: cardPath } : {}),
          ...(fixPackPath ? { fixPackPath } : {}),
          ...(fixPromptPath ? { fixPromptPath } : {}),
          ...(growthPlanPath ? { growthPlanPath } : {}),
        },
        null,
        2,
      ),
    );
    return;
  }
  console.log(formatAuditReportText(report));
  if (cardPath) {
    console.log(`[OK] Exported Red/Green SEO & GEO Scorecard SVG -> ${cardPath}`);
  }
  if (fixPackPath) {
    console.log(`[OK] Exported Actionable SEO & GEO Fix Pack -> ${fixPackPath}`);
  }
  if (fixPromptPath) {
    console.log(`[OK] Exported Prioritized AI Fix Prompt -> ${fixPromptPath}`);
  }
  if (growthPlanPath) {
    console.log(`[OK] Exported 30-Day AI SEO & GEO Growth Plan -> ${growthPlanPath}`);
  }
}

function cmdLock(flags, positional) {
  const url = positional[0] || flags.url;
  if (!url || typeof url !== 'string') {
    throw new Error('Usage: backlinks lock <url> [--days 90] [--reason "..."] [--force] [--unlock] [--json]');
  }
  if (flags.unlock) {
    const removed = withLocksTransaction(STATE_DIR, (existing) => {
      const res = removePageLock(existing, url);
      return {
        nextLocks: res.removed ? res.locks : null,
        result: res.removed,
      };
    });
    if (flags.json) {
      console.log(JSON.stringify({ action: 'unlock', url, removed }, null, 2));
    } else {
      console.log(removed ? `[OK] Unlocked ${url}` : `[SKIP] No lock found for ${url}`);
    }
    return;
  }

  if (flags.check) {
    const existing = loadPageLocks(STATE_DIR);
    const status = checkPageLock(existing, url);
    if (flags.json) console.log(JSON.stringify(status, null, 2));
    else console.log(`[${status.status}] ${status.recommendation}`);
    return;
  }

  const days = flags.days !== undefined ? Number(flags.days) : 90;
  const reason = typeof flags.reason === 'string' ? flags.reason : '90-day editorial observation cooldown';
  const res = withLocksTransaction(STATE_DIR, (existing) => {
    const reg = registerPageLock(existing, {
      url,
      days,
      reason,
      force: flags.force === true,
    });
    return {
      nextLocks: reg.created ? reg.locks : null,
      result: {
        created: reg.created,
        alreadyLocked: reg.alreadyLocked,
        daysRemaining: reg.daysRemaining,
        lock: reg.lock,
      },
    };
  });
  if (flags.json) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (res.alreadyLocked) {
    console.log(
      `[HOLD] ${res.lock.url} is ALREADY LOCKED (${res.daysRemaining}d remaining until ${res.lock.expires_at.slice(0, 10)}). Pass --force only if intentionally resetting cooldown.`,
    );
  } else {
    console.log(
      `[OK] Locked ${res.lock.url} for ${res.lock.days} days (until ${res.lock.expires_at.slice(0, 10)}) | Reason: ${res.lock.reason}`,
    );
  }
}

function cmdDecideLock(flags, positional) {
  const url = positional[0] || flags.url;
  if (!url || typeof url !== 'string') {
    throw new Error('Usage: backlinks decide-lock <url> [--days 90] [--reason "..."] [--lock] [--json]');
  }
  const shouldLockIfFree = flags.lock === true || flags.days !== undefined || typeof flags.reason === 'string';
  if (shouldLockIfFree) {
    const days = flags.days !== undefined ? Number(flags.days) : 90;
    const reason = typeof flags.reason === 'string' ? flags.reason : '90-day editorial observation cooldown';
    const outcome = withLocksTransaction(STATE_DIR, (existing) => {
      const status = checkPageLock(existing, url);
      if (status.locked && flags.force !== true) {
        return { nextLocks: null, result: { mode: 'held', status } };
      }
      const reg = registerPageLock(existing, { url, days, reason, force: flags.force === true });
      return {
        nextLocks: reg.created ? reg.locks : null,
        result: {
          mode: 'locked',
          res: {
            created: reg.created,
            alreadyLocked: reg.alreadyLocked,
            daysRemaining: reg.daysRemaining,
            lock: reg.lock,
          },
        },
      };
    });
    if (outcome.mode === 'held') {
      if (flags.json) console.log(JSON.stringify({ decision: 'HOLD_EDITS', ...outcome.status }, null, 2));
      else console.log(`[DECISION: HOLD_EDITS] ${outcome.status.recommendation}`);
      return;
    }
    if (flags.json) console.log(JSON.stringify({ decision: 'LOCKED', ...outcome.res }, null, 2));
    else {
      console.log(
        `[OK] Locked ${outcome.res.lock.url} for ${outcome.res.lock.days} days (until ${outcome.res.lock.expires_at.slice(0, 10)}) | Reason: ${outcome.res.lock.reason}`,
      );
    }
    return;
  }

  const existing = loadPageLocks(STATE_DIR);
  const status = checkPageLock(existing, url);
  const decision = status.status === 'UNAVAILABLE' ? 'CHECK_LEDGER' : status.locked ? 'HOLD_EDITS' : 'REVIEW_EDITS';
  if (flags.json) console.log(JSON.stringify({decision, ...status}, null, 2));
  else console.log('[DECISION: ' + decision + '] ' + status.recommendation);
}

function cmdLocks(flags) {
  const existing = loadPageLocks(STATE_DIR);
  const summary = listPageLocks(existing);
  if (flags.json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  console.log(formatLocksSummaryText(summary));
}

async function cmdSyncStandards(flags) {
  const synced = await syncOfficialStandards({ stateDir: STATE_DIR });
  if (flags.json) {
    console.log(JSON.stringify(synced, null, 2));
    return;
  }
  console.log(`=== Official Google & Microsoft SEO/GEO Standards Sync (${synced.standardsVersion}) ===`);
  console.log(`Synced at: ${synced.syncedAt} | Cached ${synced.updates.length} official update(s) in ${STATE_DIR}/official-standards-feed.json\n`);
  for (const s of synced.sources) {
    console.log(`- [${s.ok ? 'OK' : 'WARN'}] ${s.vendor} (${s.id}): ${s.count} items${s.ok ? '' : ` (${s.error || `HTTP ${s.status}`})`}`);
  }
  if (synced.updates.length) {
    console.log('\nLatest Official Updates:');
    synced.updates.slice(0, 6).forEach((u, i) => {
      console.log(`${i + 1}. [${u.vendor} · ${u.publishedAt || 'recent'}] ${u.title}`);
      console.log(`   ${u.url}`);
    });
  }
}

async function cmdAuditSite(flags, positional) {
  const target = positional[0] || flags.url || flags.target;
  if (!target || typeof target !== 'string') {
    throw new Error('Usage: backlinks audit-site <domain-or-url> [--max-pages 20] [--report <out.html>] [--growth-plan <out.md>] [--lang en|zh] [--goal "..."] [--json]');
  }
  const maxPages = Number(flags['max-pages'] || flags.maxPages || 20);
  const lang = flags.lang === 'zh' ? 'zh' : 'en';
  const businessGoal = typeof flags.goal === 'string' ? flags.goal : '';
  const summary = await auditFullSite(target, { maxPages });
  const cachedFeed = loadCachedOfficialUpdates(STATE_DIR);
  const officialUpdates = cachedFeed?.updates || [];

  let reportPath = null;
  if (flags.report && typeof flags.report === 'string') {
    reportPath = writeSiteAuditHtmlReport(summary, flags.report, { lang, businessGoal, officialUpdates });
  }
  let growthPlanPath = null;
  const rawPlan = flags['growth-plan'] || flags.growthPlan;
  if (rawPlan && typeof rawPlan === 'string') {
    growthPlanPath = writeSiteGrowthPlan(summary, rawPlan, { lang, businessGoal, officialUpdates });
  }
  let llmsTxtPath = null;
  const rawLlms = flags['llms-txt'] || flags.llmsTxt;
  if (rawLlms && typeof rawLlms === 'string') {
    llmsTxtPath = writeLlmsTxt(summary, rawLlms, { businessGoal });
  }
  let fixPromptPath = null;
  const rawSiteFixPrompt = flags['fix-prompt'] || flags.fixPrompt;
  if (rawSiteFixPrompt && typeof rawSiteFixPrompt === 'string') {
    fixPromptPath = writeSiteFixPromptTxt(summary, rawSiteFixPrompt, { lang, businessGoal });
  }

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          ...summary,
          ...(reportPath ? { htmlReportPath: reportPath } : {}),
          ...(growthPlanPath ? { growthPlanPath } : {}),
          ...(llmsTxtPath ? { llmsTxtPath } : {}),
          ...(fixPromptPath ? { fixPromptPath } : {}),
        },
        null,
        2,
      ),
    );
    return;
  }
  console.log(formatSiteAuditText(summary, { lang }));
  if (reportPath) console.log(`[OK] Exported Whole-Site Executive HTML Report -> ${reportPath}`);
  if (growthPlanPath) console.log(`[OK] Exported Whole-Site 30-Day AI Growth Plan -> ${growthPlanPath}`);
  if (llmsTxtPath) console.log(`[OK] Generated ready-to-upload llms.txt -> ${llmsTxtPath}`);
  if (fixPromptPath) console.log(`[OK] Exported Prioritized Whole-Site AI Fix Prompt -> ${fixPromptPath}`);
}

export async function runBacklinksCli(argv = process.argv.slice(2)) {
  const [cmd, ...rest] = argv;
  const { flags, positional } = parseFlags(rest);
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log('Usage: backlinks <audit-url|audit-site|sync-standards|lock|decide-lock|locks|init|sync|brands|find|verify|track|status|sync-prs|audit-live|import-csv|card|handoff|export-md> [options]');
    console.log('Tip:   Free no-login SPF/DKIM/DMARC & email deliverability tools -> https://buyernova.com/tools');
    return;
  }
  if (cmd === 'audit-url') await cmdAuditUrl(flags, positional);
  else if (cmd === 'audit-site') await cmdAuditSite(flags, positional);
  else if (cmd === 'sync-standards') await cmdSyncStandards(flags);
  else if (cmd === 'lock') cmdLock(flags, positional);
  else if (cmd === 'decide-lock') cmdDecideLock(flags, positional);
  else if (cmd === 'locks') cmdLocks(flags);
  else if (cmd === 'init') cmdInit();
  else if (cmd === 'sync') await cmdSync();
  else if (cmd === 'brands') cmdBrands();
  else if (cmd === 'find') cmdFind(flags);
  else if (cmd === 'verify') await cmdVerify(positional);
  else if (cmd === 'track') cmdTrack(flags);
  else if (cmd === 'status') cmdStatus(flags);
  else if (cmd === 'sync-prs') cmdSyncPrs(flags);
  else if (cmd === 'audit-live') await cmdAuditLive(flags);
  else if (cmd === 'import-csv') cmdImportCsv(flags, positional);
  else if (cmd === 'card') cmdCard(flags);
  else if (cmd === 'handoff') cmdHandoff(flags);
  else if (cmd === 'export-md') cmdExportMd(flags);
  else {
    console.error(`Unknown command: ${cmd}`);
    process.exitCode = 2;
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath && fs.existsSync(invokedPath) && fs.realpathSync(invokedPath) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  try {
    await runBacklinksCli();
  } catch (err) {
    console.error(`[ERROR] ${err.message}`);
    process.exitCode = 1;
  }
}
