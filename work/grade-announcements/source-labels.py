from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'public/source-links.js';t=p.read_text();t+='''

export function sourceDisplayLabel(source) {
  return String(source.label || 'Source').replace(/\\bAnnouncement Bot\\b/g, 'Live Announcements')
    .replace(/^Grade (\\d+) announcements: Grade \\1 · Slide \\d+: /i, 'Grade $1 · ')
    .replace(/^Live Announcements:\\s*/i, 'Live Announcements · ');
}

export function sourceDisplayText(text, sources = []) {
  if (!sources.length) return text;
  const footer = text.match(/\\n+[ \\t]*[*_]{0,2}Sources?:[^\\n]*$/i);
  if (!footer || /https?:|\\]\\(/i.test(footer[0]) || !/live announcements|grade \\d+ announcements|school calendar|handbook|clubs catalogue/i.test(footer[0])) return text;
  return text.slice(0,footer.index).trimEnd();
}
''';p.write_text(t)
p=root/'src/ai/citations.js';t=p.read_text();t="import { sourceDisplayText } from '../../public/source-links.js';\n"+t;needle="  return { text: text.replace(MARKER, '').replace(PARTIAL, '').trim(), sources: candidates.filter((source, index) => ids.has(`S${index+1}`) || (source.url && urls.has(source.url))) };";replacement="""  const sources = candidates.filter((source, index) => ids.has(`S${index+1}`) || (source.url && urls.has(source.url)));
  return { text: sourceDisplayText(text.replace(MARKER, '').replace(PARTIAL, '').trim(), sources), sources };""";assert needle in t;t=t.replace(needle,replacement);p.write_text(t)
p=root/'public/app.js';t=p.read_text().replace("import { safeSourceUrl }", "import { safeSourceUrl, sourceDisplayLabel, sourceDisplayText }");t=t.replace("String(s.label).replace(/\\bAnnouncement Bot\\b/g, 'Live Announcements')", 'sourceDisplayLabel(s)');t=t.replace('function aiMsg(text, sources) {','function aiMsg(text, sources) {\n  text = sourceDisplayText(text, sources);');t=t.replace('          sources = ev.sources;', "          sources = ev.sources;\n          if (typeof ev.text === 'string') full = ev.text;");p.write_text(t)
p=root/'src/routes/api.js';t=p.read_text().replace("send({ type: 'sources', sources: result.sources });", "send({ type: 'sources', sources: result.sources, text: result.text });");p.write_text(t)
p=root/'src/knowledge/index.js';t=p.read_text().replace("label: `${label}: ${d.title}`.slice(0, 160)", "label: kind === 'grade-announcements' ? d.title.replace(/^(Grade \\d+) · Slide \\d+: /, '$1 · ').slice(0,160) : `${label}: ${d.title}`.slice(0,160)");p.write_text(t)
p=root/'src/integrations/announcements.js';t=p.read_text().replace(".replace(/[#*_~]/g, '').replace(/\\s+/g, ' ').trim().slice(0, 70)", ".replace(/[#*_~]/g, '').split(/\\r?\\n/).map(line => line.trim()).find(Boolean)?.slice(0,100) || 'Published announcement'");p.write_text(t)
p=root/'src/ai/agent.js';t=p.read_text().replace('Do not add a Sources list yourself.', 'Do not add a Sources list, a Source: sentence, or a source-summary footer yourself; the app already renders source cards.');p.write_text(t)
p=root/'test/source-links.test.js';t=p.read_text().replace("{ safeSourceUrl }", "{ safeSourceUrl, sourceDisplayLabel, sourceDisplayText }");t+='''

test('source labels stay compact and redundant footer prose gives way to the cards',()=>{
 assert.equal(sourceDisplayLabel({label:'Grade 9 announcements: Grade 9 · Slide 5: Calendar at a glance'}),'Grade 9 · Calendar at a glance');
 assert.equal(sourceDisplayLabel({label:'Live Announcements: Flex Day'}),'Live Announcements · Flex Day');
 const text='Assembly Friday.\\n\\n*Source: Live Announcements and Grade 9 Announcements.*';
 assert.equal(sourceDisplayText(text,[{label:'Grade 9'}]),'Assembly Friday.');
 assert.equal(sourceDisplayText(text,[]),text);
 const useful='Details.\\nSource: [Live Announcements](https://school.example/post)';
 assert.equal(sourceDisplayText(useful,[{label:'Live'}]),useful);
});
''';p.write_text(t)
p=root/'test/announcements.test.js';t=p.read_text();t+='''

test('live post card labels use the heading rather than flattened post body text',async()=>{
 const {announcementSources}=await import('../src/integrations/announcements.js');
 const [source]=announcementSources({messages:[{message:'# Announcements for November 18 Flex Day\\nWednesday afternoon includes WorkSafeBC films.',url:'https://school.example/post'}]});
 assert.equal(source.label,'Live Announcements: Announcements for November 18 Flex Day');
});
''';p.write_text(t)
