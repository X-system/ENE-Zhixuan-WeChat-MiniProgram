import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUILD = 'PC-DIAG-02';
export const FILTER = 'ENE-' + BUILD;
const MAX_EVENTS = 200;
const MAX_BODY = 512 * 1024;
const stages = new Set(['app:module','app:layout-ready','app:launch','app:launch-ready','app:show','app:error','app:rejection','app:environment','home:load','home:show','home:layout-ready','home:ready','dock:ready','dock:error','startup:watchdog','cad:package','cad:download','cad:module','cad:decode','cad:mesh','cad:ready','cad:failed','cad:viewer','cad:parameter']);

function clean(value, max = 160) {
  return String(value ?? '').split(/[\r\n]/)[0]
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/\S+@\S+\.[^\s]+/g, '[email]')
    .replace(/\b\d{6,}\b/g, '[number]')
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[opaque]')
    .slice(0, max);
}

export function queryWindows(now, minutes = 15) {
  if (!Number.isFinite(now) || now < 0) throw new Error('invalid_time');
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 30) throw new Error('invalid_window');
  const offset = 8 * 3600000, day = 86400000;
  const result = [];
  let cursor = now - minutes * 60000;
  while (cursor < now) {
    const boundary = (Math.floor((cursor + offset) / day) + 1) * day - offset;
    const end = Math.min(boundary, now);
    result.push({ date: new Date(cursor + offset).toISOString().slice(0, 10), begintime: Math.floor(cursor / 1000), endtime: Math.floor((end - 1) / 1000) });
    cursor = end;
  }
  return result;
}

// Never retain the platform's account IDs, page queries or complete raw response.
export function extractCheckpoints(body) {
  const events = [], seen = new Set();
  const list = body?.data?.list;
  if (!Array.isArray(list)) throw new Error('invalid_platform_payload');
  for (const batch of list.slice(0, 20)) {
    const groups = Array.isArray(batch.msg) ? batch.msg : [];
    for (const group of groups) {
      const parts = typeof group === 'string' ? [group] : Array.isArray(group?.msg) ? group.msg : [];
      for (const part of parts) {
        if (typeof part !== 'string' || part.length > 6000) continue;
        let data;
        try { data = JSON.parse(part); } catch { continue; }
        if (data?.build !== BUILD || !/^\d{10,16}-[a-z0-9]{1,10}$/.test(data?.traceId || '')) continue;
        const row = data.checkpoint;
        if (!row || !stages.has(row.stage) || !Number.isFinite(row.ms) || row.ms < 0 || row.ms > 86400000) continue;
        const event = { traceId: data.traceId, stage: row.stage, ms: row.ms };
        if (stages.has(row.lastStage)) event.lastStage = row.lastStage;
        if (['windows','mac','devtools','ios','android','ohos','unknown'].includes(row.platform)) event.platform = row.platform;
        for (const key of ['version','SDKVersion']) if (typeof row[key] === 'string') event[key] = row[key].replace(/[^0-9a-z.-]/gi, '').slice(0, 24);
        if (typeof row.error === 'string') event.error = clean(row.error);
        const key = JSON.stringify(event);
        if (!seen.has(key)) { seen.add(key); events.push(event); }
        if (events.length >= MAX_EVENTS) return events;
      }
    }
  }
  return events;
}

class QueryFailure extends Error {
  constructor(status, code) { super(status); this.status = status; this.code = code; }
}

async function readJson(fetcher, url, options) {
  let response;
  try { response = await fetcher(url, { ...options, signal: AbortSignal.timeout(12000) }); }
  catch { throw new QueryFailure('network_error'); }
  if (!response.ok) throw new QueryFailure('http_error', response.status);
  let raw;
  try { raw = await response.text(); } catch { throw new QueryFailure('network_error'); }
  if (Buffer.byteLength(raw) > MAX_BODY) throw new QueryFailure('payload_error');
  let body;
  try { body = JSON.parse(raw); } catch { throw new QueryFailure('payload_error'); }
  if (body?.errcode && Number(body.errcode) !== 0) {
    const code = Number(body.errcode);
    throw new QueryFailure('wechat_api_error', Number.isFinite(code) ? code : undefined);
  }
  return body;
}

export async function queryRuntimeLogs({ appid, appSecret, enabled = false, now = Date.now(), minutes = 15, fetcher = fetch }) {
  const report = { schemaVersion: 1, build: BUILD, filter: FILTER, requestedAt: new Date(now).toISOString(),
    status: 'configuration_required', configuration: { appidConfigured: /^wx[0-9a-f]{16}$/i.test(appid || ''), appSecretConfigured: Boolean(appSecret) },
    cloudDeliveryConfirmed: false, events: [] };
  let windows;
  try { windows = queryWindows(now, minutes); } catch { report.status = 'invalid_query_window'; return report; }
  report.query = { timezone: 'Asia/Shanghai', minutes, windows, maxPlatformBatchesPerWindow: 20 };
  if (!report.configuration.appidConfigured || !report.configuration.appSecretConfigured) return report;
  if (!enabled) { report.status = 'prepared_not_requested'; return report; }
  try {
    // A non-forced stable token request avoids invalidating another backend's token.
    const tokenBody = await readJson(fetcher, 'https://api.weixin.qq.com/cgi-bin/stable_token', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ grant_type: 'client_credential', appid, secret: appSecret, force_refresh: false })
    });
    if (typeof tokenBody.access_token !== 'string' || !tokenBody.access_token) throw new QueryFailure('token_response_error');
    const events = [], seen = new Set();
    let batches = 0, truncated = false;
    for (const window of windows) {
      const url = new URL('https://api.weixin.qq.com/wxaapi/userlog/userlog_search');
      for (const [key, value] of Object.entries({ access_token: tokenBody.access_token, ...window, start: 0, limit: 20, filterMsg: FILTER })) url.searchParams.set(key, String(value));
      const body = await readJson(fetcher, url.toString(), { method: 'GET' });
      if (!Array.isArray(body?.data?.list)) throw new QueryFailure('log_response_error');
      batches += body.data.list.length;
      truncated ||= Number(body.data.total) > body.data.list.length;
      for (const event of extractCheckpoints(body)) {
        const key = JSON.stringify(event);
        if (!seen.has(key) && events.length < MAX_EVENTS) { seen.add(key); events.push(event); }
      }
    }
    report.status = events.length ? 'checkpoints_received' : 'query_ok_no_checkpoints';
    report.cloudDeliveryConfirmed = events.length > 0;
    report.counts = { platformBatches: batches, matchedCheckpoints: events.length, truncated };
    report.events = events;
  } catch (error) {
    // Never expose fetch URLs, token/secret values, raw API messages or Error causes.
    report.status = error instanceof QueryFailure ? error.status : 'log_response_error';
    if (Number.isFinite(error.code)) report.apiErrorCode = error.code;
  }
  return report;
}

async function main() {
  const output = path.resolve(process.argv[2] || '');
  const root = process.cwd();
  if (!process.argv[2] || output === root || output.startsWith(root + path.sep)) throw new Error('Output must be outside repository');
  const request = JSON.parse(fs.readFileSync('cloud-assets/diagnostics/query.json', 'utf8'));
  const report = await queryRuntimeLogs({ appid: process.env.WECHAT_APPID, appSecret: process.env.WECHAT_LOG_APPSECRET,
    enabled: request.enabled === true || process.env.WECHAT_LOG_QUERY_NOW === 'true', minutes: request.lookbackMinutes ?? 15 });
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'runtime-diagnostics.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ status: report.status, matchedCheckpoints: report.events.length, cloudDeliveryConfirmed: report.cloudDeliveryConfirmed }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(() => { console.error('Runtime log query did not complete; no raw error or credential data printed.'); process.exitCode = 1; });
}
