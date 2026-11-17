from pathlib import Path
import shutil

root = Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
here = Path(__file__).resolve().parent
shutil.copyfile(here / 'announcements.js', root / 'src/integrations/announcements.js')

p = root / 'src/ai/agent.js'
s = p.read_text().replace("    const calls = new Map();", "    const calls = new Map();\n    const unindexedPositions = new Map();")
s = s.replace("          const index = part.index ?? position;", """          const index = part.index !== undefined ? `index:${part.index}`
            : part.id ? `id:${part.id}` : unindexedPositions.get(position) || `position:${position}`;
          if (part.index === undefined) unindexedPositions.set(position, index);""")
p.write_text(s)

p = root / 'test/gemini.test.js'
s = p.read_text().replace("      }] }], 'tool_calls');", """      }] }, { tool_calls: [{
        id: 'search-2', type: 'function',
        function: { name: 'search_school_knowledge', arguments: '{"query":"principal"}' },
      }] }], 'tool_calls');""")
s = s.replace("      const result = body.messages.at(-1);", "      const results = body.messages.filter(message => message.role === 'tool');\n      assert.equal(results.length, 2);\n      const result = results[0];")
s = s.replace("body.messages.at(-2).tool_calls[0].extra_content", "body.messages.find(message => message.tool_calls)?.tool_calls[0].extra_content")
p.write_text(s)

p = root / 'src/routes/api.js'
s = p.read_text().replace("import { config } from '../config.js';", "import { config } from '../config.js';\nimport { announcementBotEnabled, getAnnouncementData, announcementBoard } from '../integrations/announcements.js';")
s = s.replace("    let mine = null;", """    let bot;
    const schoolFeed = { connected: announcementBotEnabled(), available: false };
    if (schoolFeed.connected) {
      try {
        const to = new Date(Date.parse(d) + 7 * 86400_000).toISOString().slice(0, 10);
        bot = announcementBoard(await getAnnouncementData({ resource: 'all', from: d, to }), d);
        schoolFeed.available = true;
      } catch { schoolFeed.note = 'Announcement Bot is temporarily unavailable.'; }
    }
    let mine = null;""")
s = s.replace("      today: today.map(fmtEvent),", "      today: [...(bot?.today || []), ...today.map(fmtEvent)],")
s = s.replace("      upcoming: upcoming.filter((e) => !today.some((t) => t.id === e.id)).map(fmtEvent),", "      upcoming: [...(bot?.upcoming || []), ...upcoming.filter((e) => !today.some((t) => t.id === e.id)).map(fmtEvent)].slice(0, 8),")
s = s.replace("      menu: getMenu(d).entries.map((e) => e.text.slice(0, 600)),\n      news,", "      menu: bot?.menu.length ? bot.menu : getMenu(d).entries.map((e) => e.text.slice(0, 600)),\n      menuDate: bot?.menuDate || d,\n      schoolFeed,\n      news: [...(bot?.news || []), ...news].slice(0, 3),")
p.write_text(s)

p = root / 'public/app.js'
s = p.read_text().replace("    const cols = [", """    const feedError = t.schoolFeed?.connected && !t.schoolFeed.available;
    const empty = text => feedError ? 'School feed is temporarily unavailable.' : text;
    const menuLabel = t.menuDate && t.menuDate !== t.date
      ? new Date(`${t.menuDate}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }) : null;
    const cols = [""")
s = s.replace("'Nothing on the school calendar.'", "empty('No school events today.')")
s = s.replace("col('Lunch', null,", "col('Lunch', menuLabel,")
s = s.replace("'Today’s menu hasn’t been posted.'", "empty('No lunch menu for today or the coming week.')")
s = s.replace("'Nothing in the next week.'", "empty('No upcoming events in the next week.')")
s = s.replace("col('On the server', null,", "col(t.schoolFeed?.available ? 'Announcements' : 'On the server', null,")
s = s.replace("What's the latest on this from #${n.channel}", "What's the latest on this from ${n.channel}")
s = s.replace("`#${n.channel}`), h('span'", "n.channel === 'Announcement Bot' ? n.channel : `#${n.channel}`), h('span'")
p.write_text(s)
