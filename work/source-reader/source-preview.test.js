import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mysgs-preview-'));
process.env.ANNOUNCEMENT_BOT_URL = 'https://announcements.example';
process.env.DATABASE_URL = 'memory://';
const { sourcePreview } = await import('../src/source-preview.js');
const { setSourceDocs } = await import('../src/knowledge/index.js');

test('club row previews use the static snapshot and retain tentative fields without fetching Google', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('No external fetch allowed'); });
  const preview = await sourcePreview({ url: 'https://docs.google.com/spreadsheets/d/1lz-ZpFgNaocKsw3gKtPDQiqH2_ygjsarXYIGQHFeSxc/edit?gid=0&range=A3:I3' });
  assert.equal(preview.kind, 'Club');
  assert.equal(preview.title, 'AI Club');
  assert.match(preview.fields.find(item => item.label === 'Listed / requested room').value, /No, Preferably/);
  assert.match(preview.subtitle, /2026-11-16/);
  const all = await sourcePreview({ url: 'https://docs.google.com/spreadsheets/d/1lz-ZpFgNaocKsw3gKtPDQiqH2_ygjsarXYIGQHFeSxc/edit?gid=0' });
  assert.equal(all.links.length, 60);
  await assert.rejects(sourcePreview({ url: 'https://docs.google.com/spreadsheets/d/1lz-ZpFgNaocKsw3gKtPDQiqH2_ygjsarXYIGQHFeSxc/edit?gid=0&range=A999:I999' }), error => error.status === 404);
});

test('lunch, rotation and event previews render raw school data, including stable ICS event links', async (t) => {
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://announcements.example');
    return Response.json({ version: 1, range: { from: '2026-11-16', to: '2026-11-16' },
      menus: [{ date: '2026-11-16', items: [{ category: 'Main', dish: 'Pasta' }] }],
      days: [{ date: '2026-11-16', rotation: { title: 'Day 2 (XB)', letters: ['X'] }, periods: [{ label: 'Flex Day', start: '08:30', end: '15:15' }] }],
      events: [{ id: 'imported-1', date: '2026-11-16', kind: 'imported', title: 'Day 2 (XB)', details: 'Special programming' }],
    });
  });
  const menu = await sourcePreview({ url: 'https://announcements.example/live/calendar?date=2026-11-16&kind=lunch' });
  assert.deepEqual(menu.fields, [{ label: 'Main', value: 'Pasta' }]);
  const schedule = await sourcePreview({ url: 'https://announcements.example/live/calendar?date=2026-11-16&view=day' });
  assert.equal(schedule.title, 'Flex Day');
  assert.equal(schedule.table.rows[0][1], '08:30–15:15');
  const { createHash } = await import('node:crypto');
  const uid = createHash('sha256').update('2026-11-16:Day 2 (XB)').digest('hex');
  const event = await sourcePreview({ url: `https://announcements.example/live/calendar?date=2026-11-16&uid=${uid}` });
  assert.equal(event.title, 'Flex Day');
  assert.equal(event.blocks[0].text, 'Special programming');
});

test('exact announcement preview uses the public ID lookup and does not expose hidden posts', async (t) => {
  const id = '10000000-0000-4000-8000-000000000001';
  let hidden = false;
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    assert.equal(url.pathname, '/api/live');
    assert.equal(url.searchParams.get('target'), id);
    assert.equal(url.searchParams.has('hidden'), false);
    return Response.json({ message: { id, message: 'Assembly tomorrow', sentAt: '2026-11-15T18:00:00Z', hidden } });
  });
  const url = `https://announcements.example/live?announcement=${id}`;
  assert.equal((await sourcePreview({ url })).blocks[0].text, 'Assembly tomorrow');
  hidden = true;
  await assert.rejects(sourcePreview({ url }), error => error.status === 404);
});

test('indexed and handbook content opens locally; unsupported URLs cannot be fetched', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network request'); });
  setSourceDocs('preview-fixture', 'School news', [{ id: 'one', title: 'Cached update', text: 'Saved update body', url: 'https://school.example/news' }]);
  const cached = await sourcePreview({ url: 'https://school.example/news' });
  assert.equal(cached.blocks[0].text, 'Saved update body');
  const handbook = await sourcePreview({ file: '00-core.md' });
  assert.ok(handbook.blocks.length);
  for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'https://user:password@example.com']) {
    await assert.rejects(sourcePreview({ url }), error => error.status === 400);
  }
  await assert.rejects(sourcePreview({ file: '../../etc/passwd' }), error => error.status === 404);
  const blocked = await sourcePreview({ url: 'http://127.0.0.1:9/' });
  assert.match(blocked.note, /unavailable/);
});

test('private timetable previews use only the signed-in user', async () => {
  const { initDb, closeDb } = await import('../src/db.js');
  const { upsertUser } = await import('../src/users.js');
  const { saveTimetable } = await import('../src/timetable.js');
  await initDb();
  try {
    await upsertUser({ id: 'dev-preview-one', username: 'one' });
    await upsertUser({ id: 'dev-preview-two', username: 'two' });
    await saveTimetable('dev-preview-one', [{ block: 'A', course: 'Private Chemistry' }]);
    const one = await sourcePreview({ label: 'Your timetable', user: { id: 'dev-preview-one' } });
    const two = await sourcePreview({ label: 'Your timetable', user: { id: 'dev-preview-two' } });
    assert.equal(one.table.rows[0][1], 'Private Chemistry');
    assert.deepEqual(two.table.rows, []);
    await assert.rejects(sourcePreview({ label: 'Your timetable' }), error => error.status === 401);
  } finally { await closeDb(); }
});
