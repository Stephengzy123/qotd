const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { createHash } = require('node:crypto');
function load(file, deps = {}) {
  const result = {};
  new Function('require', 'exports', ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText)(key => {
    if (['react', 'react/jsx-runtime', 'node:crypto'].includes(key)) return require(key);
    if (key.endsWith('.css')) return {};
    if (!(key in deps)) throw Error(`Unexpected import ${key}`);
    return deps[key];
  }, result);
  return result;
}
const links = load('lib/school-links.ts');
const { calendarLinkTarget } = load('lib/calendar-link-target.ts', { '@/lib/school-links': links });
const uuid = '10000000-0000-4000-8000-000000000001';
const events = [
  { id: 'lunch-2026-11-16', date: '2026-11-16', kind: 'lunch', title: 'Senior School Lunch', items: [{ category: 'Main', dish: 'Pasta' }] },
  { id: 'imported-position-2', date: '2026-11-16', kind: 'imported', title: 'Day 1 (BADC)' },
  { id: `announcement-${uuid}`, date: '2026-11-18', endDate: '2026-11-20', kind: 'announcement', title: 'Trip', details: '' },
];
const params = url => Object.fromEntries(new URL(url, 'https://school.example').searchParams);
assert.deepEqual(calendarLinkTarget(events, params(links.calendarItemLink(events[0]))), { date: '2026-11-16', eventId: 'lunch-2026-11-16', unavailable: false });
const importedLink = links.calendarItemLink(events[1]);
assert.doesNotMatch(importedLink, /imported-position/);
assert.equal(calendarLinkTarget([{ ...events[1], id: 'imported-reordered' }], params(importedLink)).eventId, 'imported-reordered');
for (const event of events) {
  const identity = event.kind === 'imported' ? `${event.date}:${event.title}` : event.id;
  const uid = createHash('sha256').update(identity).digest('hex');
  assert.equal(calendarLinkTarget(events, { date: event.date, uid }).eventId, event.id, 'ICS compatibility links resolve to the actual item');
}
assert.equal(calendarLinkTarget(events, { date: '2026-11-16', event: 'deleted' }).unavailable, true);
assert.equal(calendarLinkTarget(events, { date: '2026-02-30' }).date, undefined);
assert.equal(links.announcementTarget(`https://school.example${links.announcementLink(uuid)}`), uuid);
assert.equal(links.announcementTarget('https://school.example/live?announcement=invalid'), null);
assert.equal(links.validSchoolDate('2026-02-30'), false);
const { AdminCalendar } = load('components/admin-calendar.tsx', {
  '@/lib/school-links': links,
  '@/components/discord-preview': { DiscordMarkdown: ({ value }) => React.createElement('div', null, value) },
  '@/components/calendar-day-view': { CalendarDayView: ({ date }) => React.createElement('p', null, `Day view ${date}`) },
});
const { default: Page } = load('app/live/calendar/page.tsx', {
  '@/components/admin-calendar': { AdminCalendar },
  '@/components/public-calendar-with-timetable': { PublicCalendarWithTimetable: props => React.createElement(AdminCalendar, props) },
  '@/components/calendar-subscriptions': { CalendarSubscriptions: () => null },
  '@/lib/admin-calendar': { loadPublicCalendar: async () => events },
  '@/lib/qotd': { pacificParts: () => ({ localDate: '2026-11-15' }) },
  '@/lib/timetable': { rotationForDate: () => null, scheduleForDate: () => [] },
  '@/lib/public-data': { publicTimetableConfig: async () => ({}) },
  '@/lib/calendar-link-target': { calendarLinkTarget },
  '@/lib/school-links': links,
});
(async () => {
  const render = async query => renderToStaticMarkup(await Page({ searchParams: Promise.resolve(query) }));
  const lunch = await render(params(links.calendarItemLink(events[0])));
  assert.match(lunch, /role="dialog"/);
  assert.match(lunch, /Pasta/);
  assert.match(lunch, /Monday, November 16, 2026/);
  const trip = await render(params(links.calendarItemLink(events[2])));
  assert.match(trip, /id="calendar-detail-title">Trip/);
  assert.doesNotMatch(trip, /lunch-detail-list/);
  const schedule = await render({ date: '2026-11-16', view: 'day' });
  assert.match(schedule, /Day view 2026-11-16/);
  const unavailable = await render({ date: '2026-11-16', event: 'deleted' });
  assert.match(unavailable, /unavailable or no longer public/);
  assert.doesNotMatch(unavailable, /role="dialog"/);
  console.log('School link checks passed: lunch/event dialogs, rotation dates, stable imported links and ICS UIDs, missing items, announcement IDs and server-rendered destinations.');
})().catch(error => { console.error(error); process.exitCode = 1; });
