from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/knowledge/index.js';t=p.read_text();a=t.index('  const prefix = new RegExp',t.index('export function gradeAnnouncementDocs'));b=t.index('\n    .sort(',a);t=t[:a]+"  return docs.filter(doc => doc.source.type === 'grade-announcements' && doc.title.startsWith(`Grade ${Number(grade)} ·`))"+t[b:];p.write_text(t)
p=root/'test/gemini.test.js';t=p.read_text().replace("{ content: 'McLean Hall.' }", "{ content: 'McLean Hall.[[source:S1]]' }");p.write_text(t)
(root/'test/answer-citations.test.js').write_text('''import test from 'node:test';
import assert from 'node:assert/strict';
import { attributedAnswer, citationStream } from '../src/ai/citations.js';
const sources = [{label:'Used calendar',url:'https://school.example/calendar'}, {label:'Inspected club',url:'https://school.example/club'}];
test('only sources explicitly used in the final answer produce cards',()=>{
 const result=attributedAnswer('Immunizations are Nov 24.[[source:S1]]',sources);
 assert.equal(result.text,'Immunizations are Nov 24.'); assert.deepEqual(result.sources,[sources[0]]);
 assert.deepEqual(attributedAnswer('Hello!',sources).sources,[]);
 assert.deepEqual(attributedAnswer('Thanks.[[source:S999]]',sources).sources,[]);
 assert.deepEqual(attributedAnswer('[Calendar](https://school.example/calendar)',sources).sources,[sources[0]]);
});
test('citation markers remain invisible at every streaming chunk boundary',()=>{
 const answer='See [form](https://example.com). Date.[[source:S12]] Next.[[source:S1]]';
 for(let split=0;split<=answer.length;split++) {
  let output='';const stream=citationStream(text=>output+=text);
  stream.write(answer.slice(0,split)); stream.write(answer.slice(split));stream.end();
  assert.equal(output,'See [form](https://example.com). Date. Next.');
 }
 let output='';const stream=citationStream(text=>output+=text);
 for(const c of answer)stream.write(c);stream.end();assert.equal(output,'See [form](https://example.com). Date. Next.');
});
''')
(root/'test/grade-retrieval.test.js').write_text('''import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'mysgs-grade-retrieval-'));
process.env.DATABASE_URL='memory://';
const {setSourceDocs,gradeAnnouncementDocs}=await import('../src/knowledge/index.js');
const {runTool}=await import('../src/ai/tools.js');
test('grade overview reads the complete deck and prioritizes the calendar over shorter slides',async()=>{
 const base='https://docs.google.com/presentation/d/fixture/edit';
 setSourceDocs('grades','Grade 9 announcements',[
 {id:'cover',title:'Grade 9 · Slide 1: Grade 9 announcements',text:'Grade 9 announcements',url:base+'#slide=id.cover'},
 {id:'map',title:'Grade 9 · Slide 10: Grade 8',text:'Grade 8 Grade 9 Grade 10',url:base+'#slide=id.map'},
 {id:'calendar',title:'Grade 9 · Slide 5: Calendar at a glance',text:'Wednesday Nov. 18: FLEX DAY. Nov. 24: Grade 9 immunizations. Nov. 27: Term 1 co-curriculars end.',url:base+'#slide=id.calendar'},
 ],{kind:'grade-announcements'});
 assert.equal(gradeAnnouncementDocs(9)[0].id,'src:grades:calendar');
 const ctx={sources:[]};
 const direct=await runTool('get_grade_announcements',{grade:9},ctx);
 assert.equal(direct.slides_read,3);assert.match(direct.slides[0].content,/immunizations/);
 assert.ok(direct.citation_sources.some(s=>s.url.endsWith('id.calendar')));
 const fallback=await runTool('search_school_knowledge',{queries:['Grade 9 upcoming events','grade 9 announcements']},{sources:[]});
 assert.equal(fallback.slides_read,3);assert.match(fallback.slides[0].content,/Nov. 27/);
 const missing=await runTool('get_grade_announcements',{grade:11},{sources:[]});
 assert.equal(missing.available,false);assert.match(missing.note,/does not mean/);
});
''')
