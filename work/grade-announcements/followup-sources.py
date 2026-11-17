from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/integrations/announcements.js';t=p.read_text().replace('(data.events || []).slice(0, 8).map','(data.events || []).map').replace('(data.messages || []).slice(0, 8).map','(data.messages || []).map');p.write_text(t)
p=root/'src/ai/tools.js';t=p.read_text().replace('items.slice(0, 4).forEach((d) => addSource(', 'items.forEach((d) => addSource(');p.write_text(t)
p=root/'src/routes/api.js';t=p.read_text().replace('convo.messages.map(({ role, content }) => ({ role, content }))','convo.messages.map(({ role, content, sources }) => ({ role, content, sources }))');p.write_text(t)
p=root/'src/ai/agent.js';t=p.read_text();needle="  const ctx = { user, sources: [], onStatus: (text) => onEvent({ type: 'status', text }) };";t=t.replace(needle,needle+'''
  for (const message of messages.slice(-MAX_HISTORY)) {
    if (message.role !== 'assistant') continue;
    for (const source of message.sources || []) {
      if (source?.label && !ctx.sources.some(existing => existing.label === source.label && existing.url === source.url)) ctx.sources.push(source);
    }
  }''');needle='  let context = contextPrompt({ surface, user });';t=t.replace(needle,needle+'''
  if (ctx.sources.length) context += `\\nPreviously cited source references from this conversation (locators only, not newly verified facts). Reuse a reference only when it supports your current answer; recheck changing facts when needed. A follow-up must retain citations for information reused from earlier turns. Merely being in this list does not mean a source should be displayed:\\n${JSON.stringify(ctx.sources.map((source,index)=>({id:`S${index+1}`,label:source.label,url:source.url})))}`;''');p.write_text(t)
p=root/'test/announcements.test.js';t=p.read_text();t+='''

test('every returned live post and event remains citable beyond the eighth entry',async()=>{
 const {announcementSources}=await import('../src/integrations/announcements.js');
 const messages=Array.from({length:12},(_,i)=>({message:'Post '+i,url:'https://school.example/post/'+i}));
 const events=Array.from({length:12},(_,i)=>({title:'Event '+i,date:'2026-11-18',url:'https://school.example/event/'+i}));
 const sources=announcementSources({messages,events});
 assert.equal(sources.length,24);assert.ok(sources.some(source=>source.url.endsWith('/post/9')));assert.ok(sources.some(source=>source.url.endsWith('/event/11')));
});
''';p.write_text(t)
header=(root/'test/grade-agent.test.js').read_text().split("test('vague grade")[0]
(root/'test/followup-citations.test.js').write_text(header+'''
test('a follow-up can cite reused evidence without displaying unrelated earlier sources',async(t)=>{
 const used={type:'calendar',label:'Live Announcements: Flex Day details',url:'https://school.example/live?announcement=known'};
 const unused={type:'catalogue',label:'Unrelated club',url:'https://school.example/club'};
 t.mock.method(globalThis,'fetch',async(input,init)=>{
  const body=await new Request(input,init).json();
  assert.match(body.messages[0].content,/Previously cited source references/);
  return streamReply([{role:'assistant',content:'The session starts at 8:30. [Live Announcements](https://school.example/live?announcement=known)'}]);
 });
 const result=await runAgent({messages:[{role:'user',content:'Tell me the schedule'},
 {role:'assistant',content:'The session is at 8:30.',sources:[used,unused]},
 {role:'user',content:'Can you repeat when it starts?'}]});
 assert.deepEqual(result.sources,[used]);
});
''')
