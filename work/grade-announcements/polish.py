from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/ai/agent.js';t=p.read_text().replace('Local data sources:\n','Local data sources:\n- For grade announcements, grade-specific upcoming dates, deadlines, immunizations and activities, also use search_school_knowledge with the grade and topic (for an overview search "Grade 9 Calendar at a glance"). If available, these passages come from a private Google Slides feed or a manual PPTX snapshot. Cite their slide/deck links. Check whether the passage says Live feed or Manual PPTX snapshot; retrieval time is not publication time. Explicit date references are mentions, not automatically confirmed calendar events. Never date "this Friday" from the fetch time. Image-only content and separate column relationships require visual review. Do not infer private student details or publish slide content into learned facts.\n');p.write_text(t)
p=root/'src/knowledge/index.js';t=p.read_text().replace('  return docs.filter(doc => (target && address(doc.source.url) === target) ||','  const matching = docs.filter(doc => (target && address(doc.source.url) === target) ||').replace('(!target && !file && label && doc.source.label === label));','(!target && !file && label && doc.source.label === label));\n  const exact = label ? matching.filter(doc => doc.source.label === label) : [];\n  return exact.length ? exact : matching;');p.write_text(t)
p=root/'test/source-preview.test.js';t=p.read_text();t+='''

test('grade slide previews read private cached content and preserve native slide selection', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('No Drive access'); });
  const base = 'https://docs.google.com/presentation/d/fixture/edit';
  setSourceDocs('grade-preview', 'Grade 9 announcements', [
    { id:'one', title:'First', text:'First slide', url:base+'#slide=id.first' },
    { id:'two', title:'Second', text:'Second slide', url:base+'#slide=id.second' },
  ], {kind:'grade-announcements'});
  const preview = await sourcePreview({url:base+'#slide=id.second'});
  assert.equal(preview.blocks.length,1);
  assert.equal(preview.blocks[0].text,'Second slide');
  setSourceDocs('grade-preview', 'Grade 9 announcements', [
    { id:'one', title:'First', text:'First slide', url:base },
    { id:'two', title:'Second', text:'Second slide', url:base },
  ]);
  const manual = await sourcePreview({url:base,label:'Grade 9 announcements: Second'});
  assert.equal(manual.blocks.length,1);
  assert.equal(manual.blocks[0].text,'Second slide');
});
''';p.write_text(t)
