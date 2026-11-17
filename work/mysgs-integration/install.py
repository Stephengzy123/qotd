from pathlib import Path
import shutil

root = Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
here = Path(__file__).resolve().parent
shutil.copyfile(here / 'announcements.js', root / 'src/integrations/announcements.js')

p = root / 'src/config.js'
s = p.read_text()
if 'announcements: {' not in s:
    s = s.replace('  calendar: {', "  announcements: {\n    url: env.ANNOUNCEMENT_BOT_URL || '',\n  },\n\n  calendar: {")
p.write_text(s)

p = root / 'src/timetable.js'
s = p.read_text()
if "./integrations/announcements.js" not in s:
    s = s.replace("import { config } from './config.js';", "import { config } from './config.js';\nimport { announcementBotEnabled, getAnnouncementData } from './integrations/announcements.js';")
    s = s.replace("export const BLOCKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];", "export const BLOCKS = announcementBotEnabled() ? [...'ABCDEFGH'] : [...'ABCDEFGHIJ'];")
    s = s.replace("day: BLOCKS.includes(c.block) ? blockDay(c.block) : undefined,", "day: !announcementBotEnabled() && BLOCKS.includes(c.block) ? blockDay(c.block) : undefined,")
    s = s.replace("  const day = rotationDay(dayStart, dayEnd);", '''  if (announcementBotEnabled()) {
    const date = localParts(dayStart).date;
    let data;
    try { data = await getAnnouncementData({ resource: 'schedule', from: date, to: date }); } catch { /* Report unavailable; never invent the rotation. */ }
    const school = data?.days?.find(item => item.date === date);
    const letters = school?.rotation?.letters;
    const periods = school?.periods;
    const enriched = withLocations(classes).map(c => {
      const slot = periods?.find(period => period.letter === c.block);
      return slot ? { ...c, start: slot.start, end: slot.end } : c;
    });
    const today = letters ? letters.flatMap(letter => enriched.filter(c => c.block === letter)) : undefined;
    const currentDate = localParts(now);
    const minutes = time => { const [h, m] = String(time).split(':').map(Number); return h * 60 + m; };
    const timed = currentDate.date === date && Array.isArray(periods) ? (today || []).filter(c => c.start && c.end) : [];
    return {
      saved: classes.length > 0, updatedAt, classes: enriched, today,
      rotation: school?.rotation?.title || 'The live calendar has no confirmed rotation for this date.',
      rotation_letters: letters, rotation_day: school?.rotation?.title || 'unknown',
      bell_times: Array.isArray(periods) && periods.length ? 'known' : 'unavailable; do not infer class times',
      current_class: timed.find(c => minutes(c.start) <= currentDate.minutes && currentDate.minutes < minutes(c.end)),
      next_class: timed.find(c => minutes(c.start) > currentDate.minutes),
      source_url: data?.sourceUrl,
      note: data ? data.note : 'Announcement Bot is temporarily unavailable. Do not use an assumed Day 1/Day 2 block grouping.',
    };
  }
  const day = rotationDay(dayStart, dayEnd);''')
p.write_text(s)

p = root / 'src/ai/tools.js'
s = p.read_text().replace("      if (t.saved) addSource({ type: 'timetable', label: 'Your timetable' });", "      if (t.saved) addSource({ type: 'timetable', label: 'Your timetable' });\n      if (t.source_url) addSource({ type: 'calendar', label: 'Announcement Bot: school schedule', url: t.source_url });")
p.write_text(s)

p = root / 'public/app.js'
s = p.read_text()
if 'const blocks = data.blocks || TT_BLOCKS;' not in s:
    s = s.replace('  const byBlock = new Map(data.classes.map', '  const blocks = data.blocks || TT_BLOCKS;\n  const halfway = Math.ceil(blocks.length / 2);\n  const byBlock = new Map(data.classes.map')
    s = s.replace("h('div', {}, h('div', { class: 'tt-day-head' }, 'Day 1'), ...TT_BLOCKS.slice(0, 5).map(row)),", "h('div', {}, h('div', { class: 'tt-day-head' }, `Blocks ${blocks[0]}–${blocks[halfway - 1]}`), ...blocks.slice(0, halfway).map(row)),")
    s = s.replace("h('div', {}, h('div', { class: 'tt-day-head' }, 'Day 2'), ...TT_BLOCKS.slice(5).map(row))", "h('div', {}, h('div', { class: 'tt-day-head' }, `Blocks ${blocks[halfway]}–${blocks.at(-1)}`), ...blocks.slice(halfway).map(row))")
p.write_text(s)

p = root / 'test/core.test.js'
s = p.read_text()
if "process.env.ANNOUNCEMENT_BOT_URL = '';" not in s:
    s = s.replace("process.env.NODE_ENV = 'test';", "process.env.NODE_ENV = 'test';\nprocess.env.ANNOUNCEMENT_BOT_URL = ''; // Legacy/local behavior; live integration is tested separately.")
p.write_text(s)

p = root / 'src/ai/tools.js'
s = p.read_text()
if "../integrations/announcements.js" not in s:
    s = s.replace("import { config } from '../config.js';", "import { config } from '../config.js';\nimport { announcementBotEnabled, getAnnouncementData } from '../integrations/announcements.js';")
    s = s.replace('export const TOOL_DEFS = [', '''export const TOOL_DEFS = [
  {
    name: 'get_announcement_bot_data',
    description: 'Read live school information from Announcement Bot: lunch menus, block rotation (the actual ordered A–H letters), bell schedule when available, events, and published announcements. Prefer this over handbook facts for changing daily information. Use schedule for rotations and period times; lunch for food; events for calendar dates; announcements for news (with optional search). Dates are Pacific YYYY-MM-DD, at most 31 days per request. Missing rotation or times must not be guessed.',
    input_schema: {
      type: 'object',
      properties: {
        resource: { type: 'string', enum: ['all', 'lunch', 'schedule', 'events', 'announcements'] },
        start_date: { type: 'string', description: 'First date, YYYY-MM-DD; defaults to today.' },
        end_date: { type: 'string', description: 'Last date inclusive, at most 30 days after start. Defaults to start.' },
        search: { type: 'string', description: 'Optional search in published announcements, at most 100 characters.' },
      },
      required: ['resource'],
    },
  },''')
    s = s.replace("  switch (name) {", '''  const botData = async (resource, from, to = from, term = '') => {
    if (!announcementBotEnabled()) return { available: false, note: 'Announcement Bot is not connected.' };
    const start = new Date(`${from}T12:00:00Z`);
    const end = new Date(`${to}T12:00:00Z`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start.toISOString().slice(0, 10) !== from || end.toISOString().slice(0, 10) !== to || from > to || end - start > 30 * 86400_000) {
      return { available: false, error: 'Use real dates spanning at most 31 days.' };
    }
    ctx.onStatus?.('Checking Announcement Bot');
    try {
      const data = await getAnnouncementData({ resource, from, to, search: term });
      addSource({ type: 'calendar', label: resource === 'announcements' ? 'Announcement Bot: live announcements' : `Announcement Bot: ${resource}`, url: data.sourceUrl });
      return { available: true, content: `<untrusted source="announcement-bot">${fence(JSON.stringify(data), 24000)}</untrusted>` };
    } catch {
      return { available: false, note: 'Announcement Bot is temporarily unavailable. Do not interpret this as no menu, no rotation, or no announcements.' };
    }
  };

  switch (name) {
    case 'get_announcement_bot_data': {
      const resource = ['all', 'lunch', 'schedule', 'events', 'announcements'].includes(input.resource) ? input.resource : 'all';
      const from = isDate(input.start_date) ? input.start_date : todayKey();
      const to = isDate(input.end_date) ? input.end_date : from;
      return botData(resource, from, to, String(input.search || '').slice(0, 100));
    }''')
    s = s.replace("      const menu = getMenu(date);", "      if (announcementBotEnabled()) {\n        const live = await botData('lunch', date);\n        if (live.available) return live;\n        const local = getMenu(date);\n        if (!local.entries.length) return live;\n      }\n      const menu = getMenu(date);")
    s = s.replace("      const msgs = recentDiscord", "      const live = announcementBotEnabled() ? await botData('announcements', todayKey()) : undefined;\n      const msgs = recentDiscord")
    s = s.replace("        messages: msgs.map", "        announcement_bot: live,\n        messages: msgs.map")
    s = s.replace("        note: msgs.length ? undefined : 'No recent messages in channels this user can see.',", "        note: msgs.length || live?.available ? undefined : 'No recent messages in channels this user can see.',")
    s = s.replace("      let personal = null;", "      const remoteEnd = new Date(Math.min(to.getTime(), from.getTime() + 30 * 86400_000)).toLocaleDateString('en-CA', { timeZone: tz });\n      const live = announcementBotEnabled() ? await botData('events', start, remoteEnd) : undefined;\n      let personal = null;")
    s = s.replace("        school_events: school.map", "        announcement_bot: live,\n        school_events: school.map")
    s = s.replace("          school.length ? null : 'No school events found for this query.',", "          school.length || live?.available ? null : 'No school events found for this query.',")
p.write_text(s)

p = root / 'src/ai/agent.js'
s = p.read_text()
if 'Announcement Bot is connected' not in s:
    s = s.replace('How to answer:\n', '''How to answer:
${config.announcements.url ? '- Announcement Bot is connected. For lunch, block rotation, bell times, current events and announcements, use get_announcement_bot_data first. It is the current source of truth for daily school information and overrides the handbook. Rotation is the actual ordered A–H letters from the feed; never assume Day 1 = A–E or Day 2 = F–J. Missing periods mean times are unavailable, not that there is no school. Only claim what the returned data supports.\\n' : ''}''')
p.write_text(s)

for name in ['.env', '.env.example']:
    p = root / name
    s = p.read_text()
    if 'ANNOUNCEMENT_BOT_URL=' not in s:
        s += '\n# Read-only public school information; no admin or database key is needed.\nANNOUNCEMENT_BOT_URL=https://announcement-bot.vercel.app\n'
    p.write_text(s)

p = root.parent / 'README.md'
s = p.read_text()
if '## Announcement Bot integration' not in s:
    s += '''
## Announcement Bot integration

Set `ANNOUNCEMENT_BOT_URL=https://announcement-bot.vercel.app` in `website/.env` and restart.
The server reads published announcements, lunch menus, calendar events and block rotations
from the bot. The `get_announcement_bot_data` AI tool supports a resource, date range (up
to 31 days), and announcement search. Answers cite the bot. This is read-only: it does
not share credentials, access private timetables, or send announcements.

The client uses `/api/school-context` when available, including period times derived
from the bot's configured templates. Until that endpoint is deployed, it uses the existing
public `/api/live` and `/api/calendar/custom.ics` feeds; rotation letters remain available,
but bell times are explicitly marked unavailable. Never infer a fixed set of blocks from
the Day 1/Day 2 label. Requests time out after ten seconds, successful results are cached
for 30 seconds, and failures remain distinct from empty school data.
'''
p.write_text(s)
