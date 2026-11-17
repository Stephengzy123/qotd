import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mysgs-announcements-'));
process.env.ANNOUNCEMENT_BOT_URL = 'https://announcements.example';
process.env.DATABASE_URL = 'memory://';
const { getAnnouncementData, announcementBoard } = await import('../src/integrations/announcements.js');
const { runTool } = await import('../src/ai/tools.js');

test('homepage cards use live dates and label the next lunch when today has none', () => {
  const board = announcementBoard({ sourceUrl: 'https://announcements.example/live/calendar',
    events: [{ id: 'rotation', date: '2026-11-16', title: 'Day 1 (BADC)' }],
    menus: [{ date: '2026-11-17', items: [{ category: 'Main', dish: 'Rice' }] }, { date: '2026-11-16', items: [{ category: 'Main', dish: 'Pasta' }] }],
    messages: [{ message: 'School update', sentAt: '2026-11-15T18:00:00Z' }],
  }, '2026-11-15');
  assert.deepEqual(board.today, []);
  assert.equal(board.upcoming[0].title, 'Day 1 (BADC)');
  assert.equal(board.menuDate, '2026-11-16');
  assert.deepEqual(board.menu, ['Main: Pasta']);
  assert.equal(board.news[0].channel, 'Announcement Bot');
});

test('structured school data is read-only, cached, cited and fenced', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests++;
    assert.equal(options.method, undefined);
    assert.equal(options.redirect, 'error');
    assert.equal(new URL(url).searchParams.get('resource'), 'schedule');
    return Response.json({ version: 1, range: { from: '2026-11-16', to: '2026-11-16' }, days: [{ date: '2026-11-16', rotation: { title: 'ABCD', letters: [...'ABCD'] }, periods: [] }] });
  });
  const input = { resource: 'schedule', from: '2026-11-16', to: '2026-11-16' };
  const [one, two] = await Promise.all([getAnnouncementData(input), getAnnouncementData(input)]);
  assert.deepEqual(one.days[0].rotation.letters, [...'ABCD']);
  one.days[0].rotation.letters.push('Z');
  assert.deepEqual(two.days[0].rotation.letters, [...'ABCD']);
  const ctx = { sources: [] };
  const result = await runTool('get_announcement_bot_data', { resource: 'schedule', start_date: '2026-11-16' }, ctx);
  assert.equal(result.available, true);
  assert.match(result.content, /<untrusted source="announcement-bot">/);
  assert.equal(ctx.sources[0].url, 'https://announcements.example/live/calendar');
  assert.equal(requests, 1);
  const invalid = await runTool('get_announcement_bot_data', { start_date: '2026-02-30' }, ctx);
  assert.equal(invalid.available, false);
  assert.equal(requests, 1);
});

test('outages are not cached or described as an empty menu', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => { requests++; return new Response('', { status: 503 }); });
  for (let i = 0; i < 2; i++) {
    const result = await runTool('get_lunch_menu', { date: '2026-11-20' }, { sources: [] });
    assert.equal(result.available, false);
    assert.match(result.note, /temporarily unavailable/);
    assert.doesNotMatch(result.note, /No menu has been posted/);
  }
  assert.equal(requests, 2);
});

test('saved classes follow actual letter order and timed slots, rather than a day-number grouping', async (t) => {
  const { initDb, closeDb } = await import('../src/db.js');
  const { upsertUser } = await import('../src/users.js');
  const { saveTimetable, timetableFor, BLOCKS } = await import('../src/timetable.js');
  await initDb();
  try {
    await upsertUser({ id: 'schedule-test', username: 'schedule-test' }, { isMember: true, roles: [] });
    await saveTimetable('schedule-test', [...'ABCD'].map(block => ({ block, course: `Class ${block}` })));
    t.mock.method(globalThis, 'fetch', async () => Response.json({ version: 1, range: { from: '2026-11-19', to: '2026-11-19' },
      days: [{ date: '2026-11-19', rotation: { title: 'Day 1 (BADC)', letters: [...'BADC'] }, periods: [
        { letter: 'B', start: '08:30', end: '09:40' }, { letter: 'A', start: '09:50', end: '11:00' },
        { letter: 'D', start: '12:45', end: '13:55' }, { letter: 'C', start: '14:05', end: '15:15' },
      ] }] }));
    const result = await timetableFor('schedule-test', { dayStart: new Date('2026-11-19T08:00:00Z'), dayEnd: new Date('2026-11-20T07:59:59Z'), now: new Date('2026-11-19T16:45:00Z') });
    assert.deepEqual(BLOCKS, [...'ABCDEFGH']);
    assert.deepEqual(result.today.map(item => item.block), [...'BADC']);
    assert.equal(result.current_class.block, 'B');
    assert.equal(result.next_class.block, 'A');
    assert.equal(result.bell_times, 'known');
    assert.ok(result.classes.every(item => item.day === undefined));
  } finally { await closeDb(); }
});

test('existing live feed and ICS exports work before the new API is deployed', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const u = new URL(url);
    calls.push(u.pathname);
    if (u.pathname === '/api/school-context') return new Response('', { status: 404 });
    if (u.pathname === '/api/live') return Response.json({ messages: [{ id: 'sent-1', message: 'Assembly tomorrow', sentAt: '2026-11-15T20:00:00Z', type: 'announcement', hidden: false }], hasMore: false });
    assert.equal(u.pathname, '/api/calendar/custom.ics');
    return new Response('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:rotation\r\nDTSTART;VALUE=DATE:20261123\r\nDTEND;VALUE=DATE:20261124\r\nSUMMARY:Day 1 (ABCD)\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:menu\r\nDTSTART;VALUE=DATE:20261123\r\nDTEND;VALUE=DATE:20261124\r\nSUMMARY:Senior School Lunch\r\nDESCRIPTION:Main: Pasta\\nVegetarian: Tofu\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
  });
  const data = await getAnnouncementData({ resource: 'all', from: '2026-11-23', to: '2026-11-23' });
  assert.equal(data.menus[0].date, '2026-11-23');
  assert.match(data.menus[0].text, /Pasta/);
  assert.deepEqual(data.days[0].rotation.letters, [...'ABCD']);
  assert.equal(data.days[0].periods, null);
  assert.match(data.note, /do not infer times/);
  assert.equal(data.messages[0].message, 'Assembly tomorrow');
  assert.equal(calls.length, 3);
});
