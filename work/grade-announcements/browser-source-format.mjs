import {chromium} from '/tmp/bcma-latex-environments/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try {
 const context=await browser.newContext();await context.request.get('http://localhost:3000/auth/dev');
 const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://localhost:3000/#c=102d1290-9869-4638-b7a1-dc895933b3c8');
 await page.locator('#thread .msg-ai .sources').last().waitFor();
 const reply=page.locator('#thread .msg-ai').last();
 assert.ok(!(await reply.locator('.md').innerText()).includes('Source: Live Announcements and Grade 9 Announcements'));
 assert.ok(!/[ \t]+[.,;!?](?=\s|$)/.test(await reply.locator('.md').innerText()));
 const labels=await reply.locator('.sources .source').allTextContents();
 assert.ok(labels.some(text=>text==='Grade 9 · Calendar at a glance'));
 assert.ok(labels.every(text=>!text.includes('announcements: Grade 9')));
 assert.ok(labels.some(text=>text==='Live Announcements · November 18 Flex Day'));
 await reply.locator('.sources a').filter({hasText:'Live Announcements'}).first().click();
 await page.locator('#source-reader[open]').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#sr-body').hasAttribute('aria-busy'));
 const text=await page.locator('#sr-body').innerText();
 assert.match(text,/Announcements for November 18/);assert.match(text,/English Deep Dive/);
 assert.ok(!/<a?:\w+:\d+>/.test(text));assert.ok(!text.includes('1372767087612657724'));
 assert.ok(await page.locator('#sr-body a').count()>0);
 assert.deepEqual(errors,[]);
 console.log('Exact saved reply: compact labels, no duplicate footer, no Discord emoji codes, and working announcement links.');
} finally {await browser.close();}
