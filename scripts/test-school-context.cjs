const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(file, deps = {}) {
  const result = {};
  new Function('require', 'exports', ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(key => {
    if (key === 'server-only') return {};
    if (!(key in deps)) throw Error(`Unexpected import ${key}`);
    return deps[key];
  }, result);
  return result;
}
const timetable = load('lib/timetable.ts');
let fail = false;
let calendarCalls = 0;
let liveCalls = 0;
const route = load('app/api/school-context/route.ts', {
  '@/lib/timetable': timetable,
  '@/lib/school-links': load('lib/school-links.ts'),
  '@/lib/admin-calendar': { loadPublicCalendar: async (from, to, strict) => {
    calendarCalls++;
    assert.equal(strict, true);
    if (fail) throw new Error('Private upstream error');
    return [
      { id: 'rotation', date: '2026-11-16', title: 'Day 1 (ABCD)', kind: 'imported', meta: 'PRIVATE-META' },
      { id: 'menu', date: '2026-11-16', title: 'Senior School Lunch', kind: 'lunch', items: [{ category: 'Main', dish: 'Rice bowl' }] },
      { id: 'trip', date: '2026-11-16', endDate: '2026-11-18', title: 'School trip', kind: 'announcement', details: '' },
    ];
  } },
  '@/lib/public-data': { publicTimetableConfig: async () => timetable.DEFAULT_TIMETABLE },
  '@/lib/live-messages': { getLiveMessages: async (type, before, after, hidden, search) => {
    liveCalls++;
    assert.equal(hidden, false);
    assert.equal(type, 'all');
    return { messages: [{ id: 'sent', message: 'Published update', sentAt: '2026-11-16T18:00:00Z', type: 'announcement', cursor: 'PRIVATE-CURSOR', senderAvatarUrl: 'PRIVATE-AVATAR' }], hasMore: true };
  } },
});
const get = query => route.GET(new Request(`https://school.example/api/school-context?${query}`));
(async () => {
  for (const query of ['from=2026-02-30', 'from=2026-11-18&to=2026-11-16', 'from=2026-11-01&to=2026-12-02', 'resource=private', `search=${'x'.repeat(101)}`]) {
    assert.equal((await get(query)).status, 400);
  }
  assert.equal(calendarCalls, 0);
  const response = await get('from=2026-11-16&to=2026-11-17');
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.deepEqual(data.days[0].rotation.letters, [...'ABCD']);
  assert.equal(data.days[0].periods.filter(period => period.kind === 'class').length, 4);
  assert.equal(data.days[0].periods[0].start, '08:30');
  assert.equal(data.days[1].rotation, null);
  assert.deepEqual(data.days[1].periods, []);
  assert.equal(data.menus[0].items[0].dish, 'Rice bowl');
  assert.equal(new URL(data.menus[0].url, 'https://school.example').searchParams.get('kind'), 'lunch');
  assert.equal(new URL(data.days[0].url, 'https://school.example').searchParams.get('view'), 'day');
  assert.equal(new URL(data.messages[0].url, 'https://school.example').searchParams.get('announcement'), 'sent');
  assert.equal(data.events.find(event => event.id === 'trip').endDate, '2026-11-18');
  assert.equal(data.events.find(event => event.id === 'trip').details, '');
  assert.equal(data.messages[0].message, 'Published update');
  assert.doesNotMatch(JSON.stringify(data), /PRIVATE/);
  const beforeLive = liveCalls;
  assert.equal((await get('from=2026-11-16&resource=lunch')).status, 200);
  assert.equal(liveCalls, beforeLive);
  const beforeCalendar = calendarCalls;
  const searched = await get('from=2026-11-16&resource=announcements&search=assembly');
  assert.equal(searched.headers.get('cache-control'), 'no-store');
  assert.equal(calendarCalls, beforeCalendar);
  fail = true;
  const unavailable = await get('from=2026-11-16&resource=events');
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(await unavailable.text(), /Private upstream/);
  console.log('School context checks passed: date limits, rotations and period times, menus, public-only projection, selective reads, search caching and failures.');
})().catch(error => { console.error(error); process.exitCode = 1; });
