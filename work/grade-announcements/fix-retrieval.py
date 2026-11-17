from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/knowledge/index.js';t=p.read_text();t+='''

/** Read the complete indexed grade deck, bypassing keyword ranking of short slides. */
export function gradeAnnouncementDocs(grade = 9) {
  if (dirty || !index) build();
  const prefix = new RegExp(`^Grade ${Number(grade)}(?:\\\\s|[·:])`);
  return docs.filter(doc => doc.source.type === 'grade-announcements' && prefix.test(doc.title))
    .sort((a,b) => Number(/calendar at a glance/i.test(b.title)) - Number(/calendar at a glance/i.test(a.title)) ||
      Number(/explicit date references/i.test(b.text)) - Number(/explicit date references/i.test(a.text)));
}
''';p.write_text(t)
p=root/'src/ai/tools.js';t=p.read_text().replace('search, recentSourceUpdates','search, recentSourceUpdates, gradeAnnouncementDocs');t=t.replace('export const TOOL_DEFS = [', '''export const TOOL_DEFS = [
  {
    name: 'get_grade_announcements',
    description: 'Read the complete connected grade announcements deck, including Calendar at a glance, upcoming dates, deadlines and activities. Use first for grade announcements and grade-specific upcoming events. Reads all slides together so a keyword search cannot omit the calendar. A missing calendar search match does not mean no events exist.',
    input_schema: { type: 'object', properties: { grade: {type:'integer', minimum:8, maximum:12} } },
  },''');t=t.replace('export async function runTool(name, input = {}, ctx) {','''export async function runTool(name, input = {}, ctx) {
  const result = await executeTool(name, input, ctx);
  return { ...result, citation_sources: ctx.sources.map((source, i) => ({ id: `S${i+1}`, label: source.label, url: source.url })) };
}

async function executeTool(name, input = {}, ctx) {''');t=t.replace("  switch (name) {",'''  const gradeData = (grade) => {
    ctx.onStatus?.(`Reading Grade ${grade} announcements`);
    const slides = gradeAnnouncementDocs(grade);
    slides.forEach(slide => addSource(slide.source));
    return { available: Boolean(slides.length), slides_read: slides.length,
      note: slides.length ? 'Complete indexed deck, calendar first. Read explicit dates before claiming no events. Retrieval time is not publication time.' : 'No announcements source for this grade is connected. This does not mean there are no events.',
      slides: slides.map(slide => ({ source:slide.source.label, url:slide.source.url, content:`<untrusted source="grade-announcements">${fence(slide.text,8000)}</untrusted>` })) };
  };

  switch (name) {
    case 'get_grade_announcements': return gradeData(Number.isInteger(input.grade) ? input.grade : 9);''');needle="      if (!queries.length) return { results: [], note: 'Give at least one query.' };";t=t.replace(needle,needle+'''
      const gradeQuery = queries.join(' ').match(/\\bgrade\\s*(8|9|10|11|12)\\b/i);
      if (gradeQuery && /announc|upcoming|event|calendar|deadline|happening|coming up/i.test(queries.join(' '))) return gradeData(Number(gradeQuery[1]));''');p.write_text(t)
p=root/'src/ai/agent.js';t=p.read_text();start=t.index('- For grade announcements,');end=t.index('\n- For clubs,',start);t=t[:start]+'''- For grade announcements and grade-specific upcoming dates, use get_grade_announcements first. It reads the entire grade deck including Calendar at a glance. Do not conclude there are no upcoming events from partial keyword search results. Check explicit dates and describe the relevant activities. Retrieval time is not publication time or today's date; use the Pacific date in the context below. A UTC retrieval timestamp may fall on the following day. Manual snapshots are not live. Do not infer relative dates or image-only content. Do not publish private slide content into learned facts.\n- Cite only sources that actually support statements in your final answer. Tool results include citation_sources IDs. Place [[source:S1]] (using the correct ID) immediately after each supported statement or paragraph; the app hides these markers and shows the corresponding source cards. Never cite a source merely because you searched or inspected it. Do not add a Sources list yourself. Ordinary markdown links to specific useful items are also allowed.''' + t[end:];p.write_text(t)
