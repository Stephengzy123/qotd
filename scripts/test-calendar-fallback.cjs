const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file, deps) {
  const out = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', code)(name => {
    if (!(name in deps)) throw new Error(`Unexpected dependency: ${name}`);
    return deps[name];
  }, out.exports);
  return out.exports;
}
const calendar = load('lib/calendar.ts', {
  'server-only': {}, 'node:net': require('node:net'), 'node:dns/promises': require('node:dns/promises'), '@/lib/security': {},
});
assert.equal(calendar.calendarHeading(['Day 1 (XB)', 'Day 2 (ABCD)', 'Assembly']), '## Flex Day\n## Day 2 (ABCD)\n## Assembly');
assert.equal(calendar.calendarHeading([' Day 9 ( xb ) ', 'Day x (XB)', 'XB']), '## Flex Day\n## Flex Day\n## Flex Day');
assert.equal(calendar.calendarHeading(['Day 1 (XB) assembly', 'Day 2 (EFGH)']), '## Day 1 (XB) assembly\n## Day 2 (EFGH)');
const text = load('lib/live-text.ts', {});
const qotd = load('lib/qotd.ts', {
  '@/lib/webhook-destinations': {}, '@/lib/log': {}, '@/lib/live-text': text, '@/lib/db': {}, '@/lib/security': {}, '@/lib/calendar': {},
});
async function fallbackCase({ existing = false, feed = true, titles = ['A B C D', 'Assembly'], race = false, outage = false } = {}) {
  const inserts = [], dates = [];
  const sql = async (parts, ...values) => {
    const query = parts.join('?');
    if (query.includes('union all')) {
      assert.match(query, /d.success = true/);
      assert.match(query, /d.created_at >=/);
      assert.match(query, /time '18:00'/);
      assert.match(query, /America\/Los_Angeles/);
      assert.doesNotMatch(query, /status in/);
      assert.match(query, /q.question_type = 'announcement'/);
      return existing ? [{ id: 'existing' }] : [];
    }
    if (query.includes('from settings')) return [{ calendar_feed_url_encrypted: feed ? 'encrypted' : null }];
    if (query.includes('insert into dispatches')) {
      assert.match(query, /where not exists/);
      assert.match(query, /on conflict \(calendar_fallback_date\) do nothing/);
      assert.match(query, /'announcement', 'live'/);
      inserts.push(values);
      return race ? [] : [{ id: 'fallback' }];
    }
    throw new Error(query);
  };
  const mod = load('lib/calendar-fallback.ts', {
    'server-only': {}, '@/lib/db': { dbReady: async () => sql }, '@/lib/qotd': qotd,
    '@/lib/live-text': text, '@/lib/calendar': {
      calendarHeading: calendar.calendarHeading,
      getCalendarByDate: async (_, date) => { dates.push(date); if (outage) throw new Error('offline'); return titles; },
    },
  });
  const result = await mod.sendCalendarFallback('2026-09-18', '2026-09-17');
  return { result, inserts, dates };
}
async function run(now, { trigger = 'cron', fails = false } = {}) {
  const calls = [], pushes = [];
  const mod = load('lib/scheduled-delivery.ts', {
    'server-only': {}, '@/lib/db': { dbReady: async () => async () => [] },
    '@/lib/qotd': qotd, '@/lib/log': { logEvent: async () => {}, errorDetail: String },
    '@/lib/web-push': { scheduleLivePush: id => pushes.push(id) },
    '@/lib/calendar-fallback': { sendCalendarFallback: async (...args) => { calls.push(args); if (fails) throw new Error('offline'); return { dispatchId: 'fallback' }; } },
  });
  return { result: await mod.sendDueAnnouncements(new Date(now), trigger), calls, pushes };
}
(async () => {
  const flex = await fallbackCase({ titles: ['Day 3 (XB)'] });
  assert.equal(flex.inserts[0][1], '# <:sgs:1372767087612657724> Block Rotation for September 18\n\n## Flex Day');
  const normal = await fallbackCase();
  assert.equal(normal.result.dispatchId, 'fallback');
  assert.equal(normal.inserts[0][1], '# <:sgs:1372767087612657724> Block Rotation for September 18\n\n## A B C D\n## Assembly');
  assert.deepEqual(normal.dates, ['2026-09-18']);
  for (const options of [{ existing: true }, { feed: false }, { titles: [] }, { race: true }]) {
    assert.equal((await fallbackCase(options)).result, null);
  }
  await assert.rejects(() => fallbackCase({ outage: true }), /offline/);
  assert.ok(!(await fallbackCase({ titles: ['Assembly @everyone <@&123>'] })).inserts[0][1].includes('@'));
  const summer = await run('2026-09-18T01:00:00Z');
  assert.deepEqual(summer.calls, [['2026-09-18', '2026-09-17']]);
  assert.deepEqual(summer.pushes, ['fallback']);
  const winter = await run('2026-12-02T02:30:00Z', { trigger: 'page_load' });
  assert.deepEqual(winter.calls, [['2026-12-02', '2026-12-01']]);
  assert.equal((await run('2026-09-18T01:10:00Z')).calls.length, 1, 'A late cron invocation must recover the 6 PM fallback');
  assert.equal((await run('2026-09-18T01:00:00Z', { fails: true })).result.success, false);
  const recovered = await run('2026-11-16T03:15:00Z');
  assert.deepEqual(recovered.calls, [['2026-11-16', '2026-11-15']], 'Missed 6 PM rotation recovers later in the evening');
  assert.equal(recovered.result.skipped, false);
  assert.equal(recovered.result.sent, 1);
  assert.deepEqual((await run('2026-11-16T07:59:00Z')).calls, [['2026-11-16', '2026-11-15']]);
  assert.equal((await run('2026-11-16T01:59:00Z')).calls.length, 0, 'Never publish before 6 PM Pacific');
  assert.equal((await run('2026-11-16T08:00:00Z')).calls.length, 0, 'Do not send the next day early after midnight');
  console.log('Calendar fallback checks passed: formatting, suppression, no events/feed, duplicate claim, no pings, failures, Pacific window, page-load fallback.');
})().catch(error => { console.error(error); process.exitCode = 1; });
