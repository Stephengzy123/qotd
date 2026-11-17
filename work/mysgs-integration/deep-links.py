from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/integrations/announcements.js';s=p.read_text()
marker='export async function getAnnouncementData('
helpers='''function linkSchoolData(data, base, resource, from) {
  const absolute = path => new URL(path, base).href;
  const calendarUrl = (item, kind) => {
    if (item.url) {
      const url = new URL(item.url, base);
      if (url.origin === base.origin && url.pathname === '/live/calendar') return url.href;
    }
    const params = new URLSearchParams({ date: item.date || from });
    if (kind === 'lunch') params.set('kind', 'lunch');
    else if (kind === 'schedule') params.set('view', 'day');
    else {
      const uid = String(item.id || '').match(/^([a-f0-9]{64})@/i)?.[1];
      if (uid) params.set('uid', uid);
      else if (item.kind === 'manual' || item.kind === 'announcement') params.set('event', item.id);
      else { params.set('kind', 'imported'); params.set('title', item.title || ''); }
    }
    return absolute(`/live/calendar?${params}`);
  };
  return {
    ...data,
    ...(data.menus ? { menus: data.menus.map(item => ({ ...item, url: calendarUrl(item, 'lunch') })) } : {}),
    ...(data.days ? { days: data.days.map(item => ({ ...item, url: calendarUrl(item, 'schedule') })) } : {}),
    ...(data.events ? { events: data.events.map(item => ({ ...item, url: calendarUrl(item, 'event') })) } : {}),
    ...(data.messages ? { messages: data.messages.map(item => ({ ...item, url: absolute(`/live?announcement=${encodeURIComponent(item.id)}#live-message-${encodeURIComponent(item.id)}`) })) } : {}),
    sourceUrl: resource === 'announcements' ? absolute('/live') : calendarUrl({ date: from }, resource === 'lunch' ? 'lunch' : 'schedule'),
  };
}

export function announcementSources(data) {
  return [
    ...(data.menus || []).map(item => ({ type: 'calendar', label: `Announcement Bot: lunch · ${item.date}`, url: item.url })),
    ...(data.days || []).filter(item => item.rotation).map(item => ({ type: 'calendar', label: `Announcement Bot: rotation · ${item.date}`, url: item.url })),
    ...(data.events || []).slice(0, 8).map(item => ({ type: 'calendar', label: `${item.title} · ${item.date}`, url: item.url })),
    ...(data.messages || []).slice(0, 8).map(item => ({ type: 'calendar', label: `Announcement: ${String(item.message).replace(/[#*_~]/g, '').replace(/\\s+/g, ' ').trim().slice(0, 70)}`, url: item.url })),
  ].filter(item => item.url);
}

'''
s=s.replace(marker,helpers+marker)
s=s.replace("const value = { ...data, fetchedAt: new Date().toISOString(), sourceUrl: new URL(resource === 'announcements' ? '/live' : '/live/calendar', base).href };", "const value = { ...linkSchoolData(data, base, resource, from), fetchedAt: new Date().toISOString() };")
p.write_text(s)
p=root/'src/ai/tools.js';s=p.read_text().replace('announcementBotEnabled, getAnnouncementData }', 'announcementBotEnabled, getAnnouncementData, announcementSources }')
s=s.replace("      addSource({ type: 'calendar', label: resource === 'announcements' ? 'Announcement Bot: live announcements' : `Announcement Bot: ${resource}`, url: data.sourceUrl });", "      const sources = announcementSources(data);\n      if (sources.length) sources.forEach(addSource);\n      else addSource({ type: 'calendar', label: `Announcement Bot: ${resource}`, url: data.sourceUrl });")
p.write_text(s)
p=root/'src/ai/agent.js';s=p.read_text().replace('Only claim what the returned data supports.', 'Only claim what the returned data supports. When discussing a particular event, menu, or announcement, use its returned url for a markdown link so the user can open the actual item.')
p.write_text(s)
p=root/'public/source-links.js';p.write_text('''// Source cards accept web links while rejecting executable URLs and embedded credentials.
export function safeSourceUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
''')
p=root/'public/app.js';s=p.read_text().replace("import { renderMarkdown } from './markdown.js';", "import { renderMarkdown } from './markdown.js';\nimport { safeSourceUrl } from './source-links.js';")
s=s.replace("    const safe = s.url && /^https:\\/\\/(discord\\.com|ptb\\.discord\\.com|canary\\.discord\\.com)\\//.test(s.url);", "    const safe = safeSourceUrl(s.url);")
s=s.replace("href: s.url, target: '_blank'", "href: safe, target: '_blank'")
p.write_text(s)
p=root/'test/announcements.test.js';s=p.read_text().replace("assert.equal(ctx.sources[0].url, 'https://announcements.example/live/calendar');", "assert.equal(new URL(ctx.sources[0].url).searchParams.get('date'), '2026-11-16');\n  assert.equal(new URL(ctx.sources[0].url).searchParams.get('view'), 'day');")
s=s.replace("  assert.equal(data.menus[0].date, '2026-11-23');", "  assert.equal(new URL(data.menus[0].url).searchParams.get('kind'), 'lunch');\n  assert.equal(new URL(data.menus[0].url).searchParams.get('date'), '2026-11-23');\n  assert.equal(new URL(data.messages[0].url).searchParams.get('announcement'), 'sent-1');\n  assert.equal(new URL(data.messages[0].url).hash, '#live-message-sent-1');\n  assert.equal(data.menus[0].date, '2026-11-23');")
p.write_text(s)
p=root/'test/source-links.test.js';p.write_text('''import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeSourceUrl } from '../public/source-links.js';
test('source cards link to school items and local previews safely', () => {
  for (const url of ['https://announcement-bot.vercel.app/live/calendar?date=2026-11-16&kind=lunch', 'http://localhost:3001/live?announcement=abc#live-message-abc', 'https://discord.com/channels/1/2/3']) assert.equal(safeSourceUrl(url), url);
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'file:///etc/passwd', 'https://user:password@example.com', null, undefined, '/relative']) assert.equal(safeSourceUrl(url), null);
});
''')
p=root.parent/'README.md';s=p.read_text();s+='''
Source cards now open a particular lunch date, rotation day, calendar event, or published
announcement. Calendar event links from the ICS compatibility path use the feed's stable
UID; the bot resolves that UID to its public calendar item. Announcement links include the
dispatch ID and load older posts on demand. These destination changes must be deployed to
Announcement Bot before production links can focus the item; a local bot preview can be
used instead via `ANNOUNCEMENT_BOT_URL`. No production deployment is performed by setup.
''';p.write_text(s)
