from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/ai/citations.js';t=p.read_text();a=t.index('const MARKER =');b=t.index('\nexport function',a);t=t[:a]+r'''const IDS = String.raw`S\d+(?:\s*[,;]\s*(?:source\s*:\s*)?S\d+)*`;
const MARKER = new RegExp(String.raw`\[\[\s*source\s*:\s*${IDS}(?:\s*\]\s*,?\s*\[\s*(?:source\s*:\s*)?${IDS})*\s*\]\]|\[\s*source\s*:\s*${IDS}\s*\]`, 'gi');
const PARTIAL = /\[\[?\s*source\s*:[^\n]*$/i;'''+t[b:];t=t.replace("text.replace(MARKER, '').trim()", "text.replace(MARKER, '').replace(PARTIAL, '').trim()");t=t.replace("        if (!final && '[source:'.startsWith(pending.toLowerCase())) break;", "        const tail = pending.slice(1).trimStart().toLowerCase();\n        if (!final && pending.length < 320 && ('source'.startsWith(tail) || /^source\\s*$/.test(tail))) break;");t=t.replace("if (end < 0) { emit(pending[0]); pending=pending.slice(1); continue; }", "if (end < 0) { if (final && PARTIAL.test(pending)) {pending=''; break;} emit(pending[0]); pending=pending.slice(1); continue; }");p.write_text(t)
p=root/'test/answer-citations.test.js';t=p.read_text();t+='''

test('whitespace, multiline and interrupted markers behave consistently while streaming and reloading',()=>{
 for(const token of ['[ source : S1]','[[source:S1,\\n S2]]','[[source:S1],\\n[source:S2]]','[[source:S1']) {
  const raw='Known fact.'+token;
  const expected=attributedAnswer(raw,sources).text;
  for(let split=0;split<=raw.length;split++) {
   let output='';const stream=citationStream(text=>output+=text);stream.write(raw.slice(0,split));stream.write(raw.slice(split));stream.end();assert.equal(output,expected,JSON.stringify(token)+' split '+split);
  }
 }
 assert.equal(attributedAnswer('Math [[x+y]] and [ordinary text].',sources).text,'Math [[x+y]] and [ordinary text].');
});
''';p.write_text(t)
p=root/'test/grade-announcements.test.js';t=p.read_text();t+='''

test('ISO dates and September abbreviations are dated evidence, invalid dates are not',()=>{
 const input=structuredClone(snapshot);
 input.slides=[{id:'one',text:'Meeting 2026-11-24. Deadline Sept. 8.',blocks:[]}];
 const [doc]=snapshotDocs(input,source);
 assert.equal(doc.dateScope,'explicit');assert.match(doc.text,/2026-09-08/);assert.match(doc.text,/2026-11-24 \\(explicit ISO date\\)/);
 input.slides[0].text='No meeting on 2026-02-30 or February 30.';
 assert.equal(snapshotDocs(input,source)[0].dateScope,'undated');
 input.fetchedAt='bad timestamp';assert.throws(()=>snapshotDocs(input,source),/timestamp/);
});
''';p.write_text(t)
p=root/'test/grade-retrieval.test.js';t=p.read_text();needle=" const missing=await runTool";t=t.replace(needle," const general=await runTool('search_school_knowledge',{query:'grade 9 announcements evacuation locations'},{sources:[]});\n assert.equal(general.scope,'all');assert.equal(general.slides_read,3);\n"+needle);p.write_text(t)
p=root/'test/source-preview.test.js';t=p.read_text();needle="  const preview = await sourcePreview({url:base+'#slide=id.second'});";t=t.replace(needle,"  const overview = await sourcePreview({url:base+'?usp=sharing'});\n  assert.equal(overview.blocks.length,2);\n"+needle);p.write_text(t)
(root/'test/source-resilience.test.js').write_text('''import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'mysgs-resilience-'));
process.env.SOURCES_FILE=path.join(process.env.DATA_DIR,'test-sources.json');
process.env.DATABASE_URL='memory://';
fs.writeFileSync(process.env.SOURCES_FILE,JSON.stringify({sources:[{id:'audit-source',type:'audit-fixture',kind:'grade-announcements',refreshMinutes:15}]}));
const {sourceRefreshDue,registerConnector,startSources,refreshSource,listSources}=await import('../src/sources/index.js');
const {gradeAnnouncementDocs,setSourceDocs}=await import('../src/knowledge/index.js');
const {runTool}=await import('../src/ai/tools.js');
test('failed refreshes preserve the last good source and respect the retry interval',async()=>{
 let fail=false;
 registerConnector({type:'audit-fixture',async fetch(){if(fail)throw new Error('Fixture service offline');return {docs:[{id:'date',title:'Grade 9 · Calendar at a glance',text:'November 24 immunizations',dateScope:'explicit',url:'https://school.example/calendar'}]};}});
 await startSources();await refreshSource('audit-source');
 fail=true;await refreshSource('audit-source');
 assert.equal(listSources()[0].passages,1);assert.equal(listSources()[0].error,'Fixture service offline');
 assert.equal(gradeAnnouncementDocs(9).length,1);
 const now=Date.parse('2026-11-16T20:00:00Z');
 assert.equal(sourceRefreshDue({refreshMinutes:15},{lastRefresh:'2026-11-16T19:00:00Z',lastAttempt:'2026-11-16T19:59:00Z'},now),false);
 assert.equal(sourceRefreshDue({refreshMinutes:15},{lastAttempt:'2026-11-16T19:45:00Z'},now),true);
});
test('every returned search result can be cited, including results below the first four',async()=>{
 setSourceDocs('audit-search','Evidence',Array.from({length:8},(_,i)=>({id:String(i),title:'Audit keyword '+i,text:'Audit keyword evidence passage '+i,url:'https://evidence.example/'+i})));
 const ctx={sources:[]};const result=await runTool('search_school_knowledge',{query:'audit keyword'},ctx);
 assert.equal(result.results.length,8);
 assert.ok(result.results.every(hit=>result.citation_sources.some(source=>source.label===hit.source)));
});
''')
