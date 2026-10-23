import assert from 'node:assert/strict';
import { queryRuntimeLogs, extractCheckpoints, queryWindows, BUILD } from '../query-wechat-runtime-logs.mjs';
const appid = 'wx0746535729cda551', appSecret = 'PRIVATE_APP_SECRET', now = Date.parse('2026-10-23T09:00:00Z');
const response = body => ({ ok: true, text: async () => JSON.stringify(body) });
const entry = (stage, extra = {}) => ({ build: BUILD, traceId: '1792746000000-abcd1234', checkpoint: { stage, ms: 10, ...extra } });
const body = rows => ({ errcode: 0, data: { total: rows.length, list: [{ id: 'PRIVATE_OPENID', url: 'PRIVATE_PAGE_QUERY', msg: rows.map(row => ({ msg: ['ENE_STARTUP', JSON.stringify(row)] })) }] } });
let calls = 0;
const noNetwork = async () => { calls++; throw Error('must not run'); };
assert.equal((await queryRuntimeLogs({ appid, now, fetcher: noNetwork })).status, 'configuration_required');
assert.equal((await queryRuntimeLogs({ appid: 'invalid', appSecret, enabled: true, now, fetcher: noNetwork })).status, 'configuration_required');
assert.equal((await queryRuntimeLogs({ appid, appSecret, now, fetcher: noNetwork })).status, 'prepared_not_requested');
assert.equal(calls, 0, 'missing credentials / disabled query never reaches network');
assert.equal((await queryRuntimeLogs({ appid, appSecret, enabled: true, minutes: 60, now, fetcher: noNetwork })).status, 'invalid_query_window');
assert.equal(calls, 0);
const windows = queryWindows(Date.parse('2026-10-23T16:05:00Z'), 15);
assert.deepEqual(windows.map(w => w.date), ['2026-10-23','2026-10-24']);
assert.equal(windows[0].endtime + 1, windows[1].begintime, 'Shanghai midnight splits without overlap/gap');
const events = extractCheckpoints(body([
  entry('app:module', { phone: '13800138000', cart: ['PRIVATE_CART'] }),
  entry('app:module', { phone: '13800138000' }),
  entry('app:error', { error: 'TypeError https://example.com?access_token=PRIVATE_TOKEN test@example.com 13800138000\nPRIVATE_SECOND_LINE' }),
  entry('PRIVATE_STAGE'), { ...entry('home:ready'), build: 'another-app' },
  { ...entry('home:ready'), traceId: 'PRIVATE_OPENID' }, entry('home:ready', { ms: -1 })
]));
assert.equal(events.length, 2);
for (const secret of ['PRIVATE_OPENID','PRIVATE_PAGE_QUERY','PRIVATE_CART','PRIVATE_STAGE','PRIVATE_TOKEN','PRIVATE_SECOND_LINE','13800138000','test@example.com']) assert.ok(!JSON.stringify(events).includes(secret), secret);
assert.ok(extractCheckpoints(body(Array.from({ length: 400 }, (_, i) => entry('home:ready', { ms: i })))).length <= 200);
const requests = [];
const report = await queryRuntimeLogs({ appid, appSecret, enabled: true, now, fetcher: async (url, options) => {
  requests.push({ url, options });
  return requests.length === 1 ? response({ access_token: 'PRIVATE_TOKEN' }) : response(body([entry('home:ready')]));
} });
assert.equal(report.status, 'checkpoints_received');
assert.equal(report.cloudDeliveryConfirmed, true);
assert.equal(report.events.length, 1);
assert.equal(JSON.parse(requests[0].options.body).force_refresh, false);
assert.equal(new URL(requests[1].url).searchParams.get('filterMsg'), 'ENE-PC-DIAG-02');
for (const secret of ['PRIVATE_TOKEN', appSecret, 'PRIVATE_OPENID','PRIVATE_PAGE_QUERY']) assert.ok(!JSON.stringify(report).includes(secret));
const empty = await queryRuntimeLogs({ appid, appSecret, enabled: true, now, fetcher: async url => String(url).includes('stable_token') ? response({ access_token: 'PRIVATE_TOKEN' }) : response({ data: { list: [], total: 0 } }) });
assert.equal(empty.status, 'query_ok_no_checkpoints');
assert.equal(empty.cloudDeliveryConfirmed, false, 'zero events never confirms delivery or proves JS did not execute');
for (const fetcher of [
  async () => { throw Error('https://api.weixin.qq.com/?access_token=PRIVATE_TOKEN ' + appSecret); },
  async () => response({ errcode: 40164, errmsg: 'PRIVATE_TOKEN ' + appSecret }),
  async () => ({ ok: true, text: async () => 'PRIVATE_TOKEN not-json' }),
  async () => ({ ok: false, status: 403 }),
  async () => response({ access_token: '' })
]) {
  const failure = await queryRuntimeLogs({ appid, appSecret, enabled: true, now, fetcher });
  assert.notEqual(failure.status, 'checkpoints_received');
  assert.equal(failure.cloudDeliveryConfirmed, false);
  assert.ok(!JSON.stringify(failure).includes(appSecret));
  assert.ok(!JSON.stringify(failure).includes('PRIVATE_TOKEN'));
}
console.log('PASS cloud log reader: disabled/missing credentials avoid network, Shanghai windows, strict event filtering, bounds, error redaction and no false delivery claims');
