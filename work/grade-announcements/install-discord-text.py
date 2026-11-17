from pathlib import Path
import shutil
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website');scratch=Path('/Users/stephengzy/Documents/Codex/2026-09-09/create-an-image-of/work/grade-announcements')
shutil.copy(scratch/'discord-text.js',root/'public/discord-text.js')
p=root/'src/integrations/announcements.js';t=p.read_text();t="import { cleanDiscordText } from '../../public/discord-text.js';\n"+t;t=t.replace("title: rotationTitle(item.title), url: calendarUrl(item, 'event')", "title: rotationTitle(cleanDiscordText(item.title, config.timezone)), details: item.details ? cleanDiscordText(item.details, config.timezone) : item.details, url: calendarUrl(item, 'event')");t=t.replace("...item, url: absolute(`/live?announcement=", "...item, message: cleanDiscordText(item.message, config.timezone), url: absolute(`/live?announcement=");t=t.replace('  return data.message;', '  return {...data.message, message:cleanDiscordText(data.message.message, config.timezone)};');p.write_text(t)
p=root/'public/markdown.js';t=p.read_text();t="import { cleanDiscordText } from './discord-text.js';\n"+t;t=t.replace("esc(String(src || ''))", 'esc(cleanDiscordText(src))');p.write_text(t)
(root/'test/discord-text.test.js').write_text('''import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanDiscordText} from '../public/discord-text.js';
import {renderMarkdown} from '../public/markdown.js';
test('custom Discord emoji, pings and spoiler wrappers disappear while text and links survive',()=>{
 const raw='# <:sgs:1372767087612657724> Announcements\\n<a:dance:123> @everyone <@123> <@!123> <@&123> <#456>\\n**Flex Day** 😊 ||English Deep Dive|| [Details](https://school.example/info)';
 const text=cleanDiscordText(raw);
 assert.ok(!/<a?:|<@|<#|@everyone|\\|\\|/.test(text));
 assert.match(text,/English Deep Dive/);assert.match(text,/😊/);assert.match(text,/\\[Details\\]\\(https:\\/\\/school.example\\/info\\)/);
 const html=renderMarkdown(raw);assert.ok(!html.includes('1372767087612657724'));assert.match(html,/<strong>Flex Day<\\/strong>/);assert.match(html,/href="https:\\/\\/school.example\\/info"/);
 assert.ok(!renderMarkdown('<script>alert(1)</script>').includes('<script>'));
});
test('Discord timestamps and angle-wrapped web links become readable',()=>{
 const text=cleanDiscordText('Meet <t:1794931200:F>; see <https://school.example/info>.');
 assert.ok(!text.includes('<t:'));assert.match(text,/2026/);assert.match(text,/https:\\/\\/school.example\\/info/);
});
''')
p=root/'test/source-preview.test.js';t=p.read_text().replace("message: 'Assembly tomorrow', sentAt:", "message: '<:sgs:123456> Assembly tomorrow', sentAt:");# normalize expected leading blank through clean fn trim
p.write_text(t)
