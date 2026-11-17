from pathlib import Path
import shutil
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website');scratch=Path('/Users/stephengzy/Documents/Codex/2026-09-09/create-an-image-of/work/grade-announcements')
shutil.copy(scratch/'citations.js',root/'src/ai/citations.js')
p=root/'src/ai/agent.js';t=p.read_text();t="import { attributedAnswer, citationStream } from './citations.js';\n"+t;t=t.replace("  const args = { stable: stablePrompt(), context: contextPrompt({ surface, user }), history: trimHistory(messages), ctx, onEvent, signal };", """  const stream = citationStream(text => onEvent({type:'text',text}));
  const forward = event => event.type === 'text' ? stream.write(event.text) : onEvent(event);
  const args = { stable: stablePrompt(), context: contextPrompt({ surface, user }), history: trimHistory(messages), ctx, onEvent:forward, signal };""");t=t.replace('  return { text: text.trim(), sources: ctx.sources };','  stream.end();\n  return attributedAnswer(text, ctx.sources);');p.write_text(t)
p=root/'src/sources/connectors/grade-announcements.js';t=p.read_text().replace('retrieved ${snapshot.fetchedAt}.',"retrieved ${new Date(snapshot.fetchedAt).toLocaleString('en-CA', { timeZone: 'America/Vancouver' })} Pacific.");p.write_text(t)
