from pathlib import Path
import shutil
work=Path('/Users/stephengzy/Documents/Codex/2026-09-09/create-an-image-of/work')
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
(root/'src/knowledge/sources').mkdir(exist_ok=True)
shutil.copyfile(work/'clubs-catalogue-static.json',root/'src/knowledge/sources/clubs-catalogue-2026-27.json')
shutil.copyfile(work/'clubs-integration/clubs.js',root/'src/knowledge/clubs.js')
p=root/'src/knowledge/index.js';s=p.read_text()
s=s.replace("import { graphDocs, mentionedIn, onGraphChange } from './graph.js';", "import { graphDocs, mentionedIn, onGraphChange } from './graph.js';\nimport { clubCatalogueDocs } from './clubs.js';")
s=s.replace('return [...handbook, ...graphDocs(),', 'return [...handbook, ...clubCatalogueDocs(), ...graphDocs(),')
s=s.replace("    if (d.source.type === 'graph')", "    if (d.source.type === 'catalogue') s *= 1.25; // dated public club catalogue; preserve tentative details\n    if (d.source.type === 'graph')")
p.write_text(s)
p=root/'src/ai/tools.js';s=p.read_text()
s=s.replace("import { config } from '../config.js';", "import { config } from '../config.js';\nimport { catalogueInfo, searchClubCatalogue } from '../knowledge/clubs.js';")
s=s.replace('export const TOOL_DEFS = [', '''export const TOOL_DEFS = [
  {
    name: 'get_club_catalogue',
    description: 'Read the saved public Clubs Catalogue 2026-27, imported 2026-11-16. Use first for club descriptions, public leaders/contacts, listed sponsors, meeting days, rooms, grades, recommendations and complete club lists. This is a static incomplete snapshot, not live approval or room availability. Keep tentative/preferred/TBD wording. Duplicate club names can be separate rows. With no query, lists every matching club; narrow the query for full descriptions and contact details.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Club name or interest keywords, e.g. AI Foundry, robotics, writing, chess. Omit to list all clubs.' },
        day: { type: 'string', enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] },
        grade: { type: 'integer', minimum: 8, maximum: 12 },
        category: { type: 'string', description: 'Optional category, such as STEM, culture, sports, community, or business.' },
      },
    },
  },''')
s=s.replace("  switch (name) {", '''  switch (name) {
    case 'get_club_catalogue': {
      const query = String(input.query || '').slice(0, 200);
      const day = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(input.day) ? input.day : '';
      const grade = Number.isInteger(input.grade) && input.grade >= 8 && input.grade <= 12 ? input.grade : undefined;
      ctx.onStatus?.('Checking the clubs catalogue');
      const matches = searchClubCatalogue({ query, day, grade, category: String(input.category || '').slice(0, 100) });
      const detailed = matches.length <= 8;
      if (matches.length > 4) addSource({ type: 'catalogue', label: `Clubs catalogue 2026-27 · snapshot ${catalogueInfo.snapshotDate}`, url: catalogueInfo.sourceUrl });
      else matches.forEach(club => addSource({ type: 'catalogue', label: `Clubs catalogue: ${club.name} (row ${club.row})`, url: club.sourceUrl }));
      const clubs = matches.map(club => detailed ? club : ({
        name: club.name, category: club.category, meetingTime: club.meetingTime,
        location: club.location, grades: club.grades, sameNameEntries: club.sameNameEntries, sourceUrl: club.sourceUrl,
      }));
      return {
        snapshot_date: catalogueInfo.snapshotDate, is_live: false, total_catalogue_entries: catalogueInfo.totalEntries,
        matching_entries: matches.length, note: catalogueInfo.note,
        detail_note: detailed ? undefined : 'Narrow to a club name for full descriptions, public leader/contact details, and extra info.',
        content: `<untrusted source="clubs-catalogue">${fence(JSON.stringify(clubs), 50000)}</untrusted>`,
      };
    }''')
p.write_text(s)
p=root/'src/ai/agent.js';s=p.read_text().replace('How to answer:\n', '''How to answer:
- For clubs, use get_club_catalogue first. It is a static snapshot of the public Clubs Catalogue 2026-27 imported on November 16, 2026. It can list all clubs or filter by meeting day, grade and category. Prefer its specific club information over older handbook/directory summaries; newer dated Live Announcements or admin corrections can supersede it. The catalogue is incomplete: preserve tentative sponsors, room requests, preferences, old rooms, TBD, and unknown approval/permission status. Do not present them as confirmed bookings. Keep separate entries with the same name distinct. Public student club leaders and published school club contact addresses may be used solely in their public club roles; do not infer personal information about them. Cite the relevant sheet row. Mention the snapshot date when freshness or permissions matter.
''')
p.write_text(s)
p=root.parent/'README.md';s=p.read_text();s+='''
## Static clubs catalogue

The full public **Clubs Catalogue 2026-27**, tab **Clubs Description**, range **A1:I66**,
is saved in `website/src/knowledge/sources/clubs-catalogue-2026-27.json` as of
**2026-11-16**. It contains 60 club rows across five categories, all nine columns,
and the source cell notes. The original wording and duplicate names are retained.

The `get_club_catalogue` tool supports name/interest, weekday, grade and category
queries. All entries also participate in normal knowledge search. Responses link
to the original row and identify the data as a static, incomplete snapshot;
room preferences, tentative sponsors and permission status are not treated as
confirmed. No Google credentials, runtime downloads, or automatic refresh are used.

To update later, replace the snapshot JSON (keeping its headers and row positions),
set `importedOn` to the new import date, update the tool/prompt date, then restart
the website. Asking Codex to refresh the catalogue will perform this same manual
snapshot update. The live spreadsheet is never edited by this integration.
''';p.write_text(s)
