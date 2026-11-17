from pathlib import Path
import json
w=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=w/'sources.json';p.write_text(json.dumps({'_readme':'Bundled local/public sources. data/sources.json or SOURCES_FILE can override this list. Clubs remain a manual JSON snapshot; no Google fetch is performed.','sources':[
 {'id':'clubs-catalogue','type':'club-catalogue','label':'Clubs catalogue 2026-27','kind':'catalogue','refreshMinutes':1440,'trust':1.1},
 {'id':'live-announcements','type':'live-announcements','label':'Live Announcements','refreshMinutes':15,'trust':1.2}
]},indent=2)+'\n')
p=w/'src/sources/connectors/school.js';p.write_text('''// Bundled integrations are tracked with the application, not hidden in data/.
import { clubCatalogueDocs } from '../../knowledge/clubs.js';
import { announcementBotEnabled, getAnnouncementData } from '../../integrations/announcements.js';
import { config } from '../../config.js';

export default [
  {
    type: 'club-catalogue',
    description: 'Bundled static public clubs catalogue; manual snapshot updates, no Google requests',
    async fetch() {
      return { docs: clubCatalogueDocs().map(doc => ({ id: doc.id, title: doc.title, text: doc.text, url: doc.source.url })) };
    },
  },
  {
    type: 'live-announcements',
    description: 'Read-only published announcements, lunch menus, rotations and school events',
    async fetch() {
      if (!announcementBotEnabled()) return { docs: [] };
      const from = new Date().toLocaleDateString('en-CA', { timeZone: config.timezone });
      const to = new Date(Date.parse(from) + 14 * 86400_000).toISOString().slice(0, 10);
      const data = await getAnnouncementData({ resource: 'all', from, to });
      return { docs: [
        ...(data.menus || []).map(menu => ({ id: `menu:${menu.date}`, title: `Lunch menu ${menu.date}`, text: menu.text || (menu.items || []).map(item => `${item.category}: ${item.dish}`).join('\\n'), url: menu.url })),
        ...(data.events || []).map(event => ({ id: `event:${event.id}`, title: `${event.title} (${event.date})`, text: `${event.title}: ${event.date}${event.endDate ? ` to ${event.endDate}` : ''}. ${event.details || ''}`, url: event.url })),
        ...(data.days || []).filter(day => day.rotation).map(day => ({ id: `rotation:${day.date}`, title: `${day.rotation.title} (${day.date})`, text: `${day.date}: ${day.rotation.title}. Ordered blocks: ${(day.rotation.letters || []).join(', ')}. Periods: ${JSON.stringify(day.periods)}. ${data.note || ''}`, url: day.url })),
        ...(data.messages || []).map(message => ({ id: `message:${message.id}`, title: `Announcement ${message.sentAt}`, text: message.message, url: message.url, updatedAt: message.sentAt })),
      ] };
    },
  },
];
''')
p=w/'src/sources/index.js';s=p.read_text().replace("const CONFIG_FILE = process.env.SOURCES_FILE ? path.resolve(process.env.SOURCES_FILE) : path.join(config.dataDir, 'sources.json');", "const LOCAL_CONFIG_FILE = path.join(config.dataDir, 'sources.json');\nconst CONFIG_FILE = process.env.SOURCES_FILE ? path.resolve(process.env.SOURCES_FILE)\n  : fs.existsSync(LOCAL_CONFIG_FILE) ? LOCAL_CONFIG_FILE : path.join(config.root, 'sources.json');")
s=s.replace('setSourceDocs(src.id, src.label || src.id, c?.docs || [], { trust: src.trust });','setSourceDocs(src.id, src.label || src.id, c?.docs || [], { trust: src.trust, kind: src.kind });')
p.write_text(s)
p=w/'test/announcements.test.js';s=p.read_text().replace("await upsertUser({ id: 'schedule-test', username: 'schedule-test' }, { isMember: true, roles: [] });", "await upsertUser({ id: 'schedule-test', username: 'schedule-test', email: 'test@stgeorges.bc.ca' });");p.write_text(s)
p=w.parent/'README.md';s=p.read_text();s+='''
## Bundled source configuration

`website/sources.json` is included in the repository and enables **Live Announcements**
and the **static clubs catalogue** out of the box. Its school connectors are in
`website/src/sources/connectors/school.js`; the complete clubs snapshot is in
`website/src/knowledge/sources/clubs-catalogue-2026-27.json`. No Google API credentials
or ignored local data files are required to load the catalogue.

An existing `website/data/sources.json`, or an explicit `SOURCES_FILE`, overrides
these defaults. Removing either bundled source from that override stops its registry
refresh; the clubs lookup tool continues to read the manually bundled snapshot.
The clubs registry refresh only indexes the saved JSON; it never refreshes Google.
Runtime caches, accounts, private timetable uploads and `.env` remain local.
''';p.write_text(s)
