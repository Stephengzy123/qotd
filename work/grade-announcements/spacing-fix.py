from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'public/source-links.js';t=p.read_text();needle='export function sourceDisplayText(text, sources = []) {';t=t.replace(needle,'''// Correct prose punctuation without rewriting code, math or URLs.
export function normalizeProseSpacing(value) {
  const text = String(value || '');
  const protectedText = /(```[\\s\\S]*?```|`[^`\\n]*`|\\$\\$[\\s\\S]*?\\$\\$|\\\\\\([\\s\\S]*?\\\\\\)|\\[[^\\]\\n]*\\]\\([^\\s)]+\\)|https?:\\/\\/[^\\s]+)/g;
  return text.split(protectedText).map((part,index) => index % 2 ? part : part.replace(/[ \\t]+([.,;!?])(?=\\s|$)/g, '$1')).join('');
}

''' +needle+'\n  text = normalizeProseSpacing(text);');p.write_text(t)
p=root/'public/markdown.js';t=p.read_text();t="import { normalizeProseSpacing } from './source-links.js';\n"+t;t=t.replace('esc(cleanDiscordText(src))','esc(cleanDiscordText(normalizeProseSpacing(src)))');p.write_text(t)
p=root/'.env';t=p.read_text();import re
if re.search(r'^LEARN_FROM_CHATS=.*$',t,re.M):t=re.sub(r'^LEARN_FROM_CHATS=.*$','LEARN_FROM_CHATS=false',t,flags=re.M)
else:t+='\n# Disable optional background AI fact extraction while testing on the free API.\nLEARN_FROM_CHATS=false\n'
p.write_text(t)
p=root/'test/source-links.test.js';t=p.read_text().replace('{ safeSourceUrl, sourceDisplayLabel, sourceDisplayText }','{ safeSourceUrl, sourceDisplayLabel, sourceDisplayText, normalizeProseSpacing }');t+='''

test('prose spacing is corrected without changing code, math or links',()=>{
 const text='English Deep Dive . Lunch , then Career Ed !\\n\\n`value . member`\\n```js\\na . b\\n```\\n[Link](https://school.example/a.b) https://school.example/a.b\\n\\\\(x . y\\\\)';
 const clean=normalizeProseSpacing(text);
 assert.match(clean,/English Deep Dive\\. Lunch, then Career Ed!/);
 assert.ok(clean.includes('`value . member`'));assert.ok(clean.includes('a . b'));
 assert.ok(clean.includes('https://school.example/a.b'));assert.ok(clean.includes('\\\\(x . y\\\\)'));
 assert.equal(sourceDisplayText('Assembly in Dixon gym .',[]),'Assembly in Dixon gym.');
});
''';p.write_text(t)
p=root/'test/answer-citations.test.js';t=p.read_text().replace("{text:'Uniform reminder .',sources}", "{text:'Uniform reminder.',sources}").replace("{text:'Assembly .',sources:expected}","{text:'Assembly.',sources:expected}");p.write_text(t)
