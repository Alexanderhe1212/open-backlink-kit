// Invoked only from the existing release workflow. No store logic is shipped to end users.
// API reference links and runner instructions live in chrome-extension/STORE_LISTING.md.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';

function requireSetup(values) {
  if (values.every(v => !v)) return false;
  if (values.some(v => !v?.trim())) throw Error('Incomplete store configuration');
  return true;
}

async function send(opts, url, headers, body) {
  const response = await opts.request(url, {
    method: body === undefined ? 'GET' : 'POST', headers, body,
    redirect: 'error', signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw Error('Store HTTP ' + response.status);
  return response;
}

async function poll(opts, query, getState, good, working) {
  for (let i=0; i<opts.attempts; i++) {
    await opts.pause(5000);
    const data = await query();
    const state = getState(data);
    if (state === good) return;
    if (state !== working) throw Error('Store operation did not succeed');
  }
  throw Error('Store status still pending. Inspect the existing operation before retrying.');
}

export async function submitEdge(opts) {
  const {EDGE_PRODUCT_ID:product, EDGE_CLIENT_ID:client, EDGE_API_KEY:key} = opts.env;
  if (!requireSetup([product,client,key])) return 'SKIPPED_NO_CONFIGURATION';
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(product)) throw Error('Check Edge product ID');
  const target = 'https://api.addons.microsoftedge.microsoft.com/v1/products/'+product+'/submissions';
  const auth = {Authorization:'ApiKey '+key, 'X-ClientID':client};
  async function operation(url, contentType, body) {
    const response = await send(opts,url,{...auth,'Content-Type':contentType},body);
    const location = response.headers.get('location');
    if (response.status !== 202 || !location) throw Error('Missing Edge operation receipt');
    const base = url+'/operations/';
    const id = location.startsWith(base) ? location.slice(base.length) : location;
    if (!/^[\w-]{1,160}$/.test(id)) throw Error('Unrecognized Edge operation reference');
    await poll(opts, async () => (await send(opts,base+id,auth)).json(), data => {
      if (data.id && data.id !== id) throw Error('Edge operation mismatch');
      return data.status;
    }, 'Succeeded','InProgress');
  }
  await operation(target+'/draft/package','application/zip',opts.zip);
  await operation(target, 'application/json', JSON.stringify({
    notes: 'Open the extension on a public page. Check its local evidence, comparison and export views. No login required.',
  }));
  return 'SUBMISSION_CREATED';
}

export async function submitChrome(opts) {
  const {CHROME_EXTENSION_ID:id,CHROME_CLIENT_ID:client,CHROME_CLIENT_SECRET:secret,
    CHROME_REFRESH_TOKEN:refresh,CHROME_PUBLISHER_ID:publisher} = opts.env;
  if (!requireSetup([client,secret,refresh])) return 'SKIPPED_NO_CONFIGURATION';
  if (!/^[a-p]{32}$/.test(id) || (publisher && !/^[a-z0-9_-]+$/i.test(publisher))) {
    throw Error('Check Chrome configuration');
  }
  const token = await send(opts,'https://oauth2.googleapis.com/token',
    {'Content-Type':'application/x-www-form-urlencoded'},new URLSearchParams({
      client_id:client,client_secret:secret,refresh_token:refresh,grant_type:'refresh_token',
    }));
  const access = (await token.json()).access_token;
  if (!access) throw Error('Chrome sign-in unavailable');
  const auth = {Authorization:'Bearer '+access};
  if (publisher) {
    const item = '/v2/publishers/'+publisher+'/items/'+id;
    const api = 'https://chromewebstore.googleapis.com';
    const same = data => {
      if (data.itemId !== id || data.takenDown) throw Error('Check the selected Chrome item');
      return data;
    };
    const response = await send(opts, api+'/upload'+item+':upload',
      {...auth,'Content-Type':'application/zip'},opts.zip);
    const up = same(await response.json());
    if (up.crxVersion && up.crxVersion !== opts.version) throw Error('Chrome version mismatch');
    if (up.uploadState === 'IN_PROGRESS') {
      await poll(opts, async () => (await send(opts,api+item+':fetchStatus',auth)).json(),
        data => same(data).lastAsyncUploadState,'SUCCEEDED','IN_PROGRESS');
    } else if (up.uploadState !== 'SUCCEEDED' || !up.crxVersion) {
      throw Error('Chrome upload unverified');
    }
    const result = await send(opts, api+item+':publish',{...auth,'Content-Type':'application/json'},'{}');
    const {state} = same(await result.json());
    if (!['PENDING_REVIEW','STAGED','PUBLISHED','PUBLISHED_TO_TESTERS'].includes(state)) {
      throw Error('Chrome submission unverified');
    }
    return state;
  }

  // Existing publishers can keep their configured v1 transport during migration.
  // Never fall back to another API after an ambiguous v2 response.
  const base = 'https://www.googleapis.com';
  const item = '/chromewebstore/v1.1/items/'+id;
  const legacy = {...auth,'x-goog-api-version':'2'};
  const upload = await opts.request(base+'/upload'+item, {method:'PUT',
    headers:{...legacy,'Content-Type':'application/zip'},body:opts.zip,
    redirect:'error',signal:AbortSignal.timeout(90000)});
  if (!upload.ok) throw Error('Chrome upload failed');
  const receipt = await upload.json();
  if (receipt.uploadState !== 'SUCCESS' || receipt.id !== id) throw Error('Chrome upload unverified');
  const result = await send(opts,base+item+'/publish',legacy,'');
  const {status} = await result.json();
  if (!Array.isArray(status) || !status.length || !status.every(s => ['OK','PUBLISHED_WITH_FRICTION_WARNING'].includes(s))) {
    throw Error('Chrome submission unverified');
  }
  return 'SUBMISSION_ACCEPTED';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const store = process.argv[2];
    if (!['release','workflow_dispatch'].includes(process.env.GITHUB_EVENT_NAME) ||
        !['chrome','edge'].includes(store)) throw Error('Use the release workflow.');
    const opts = {env:process.env, request:fetch, pause:wait, attempts:24,
      zip:fs.readFileSync('chrome-ext-release.zip'),
      version:JSON.parse(fs.readFileSync('chrome-extension/manifest.json','utf8')).version};
    const result = await (store === 'edge' ? submitEdge(opts) : submitChrome(opts));
    const message = store+' · '+result+'. Check the listing separately.';
    console.log(message);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, message+'\n\n');
  } catch {
    // Store response text and OAuth replies must never reach CI logs.
    console.error('Store operation incomplete. Check publisher settings and the latest submission before retrying.');
    process.exitCode=1;
  }
}
