import {chromium} from '/tmp/bcma-latex-environments/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try {
 const page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://localhost:3000/auth/dev');
 await page.goto('http://localhost:3000/#c=102d1290-9869-4638-b7a1-dc895933b3c8');await page.reload();
 await page.locator('#thread .msg-ai .sources').last().waitFor();
 const reply=page.locator('#thread .msg-ai').last();
 assert.ok(!(await reply.locator('.md').innerText()).includes('Source: Live Announcements and Grade 9 Announcements'));
 const labels=await reply.locator('.sources .source').allTextContents();
 assert.ok(labels.some(text=>text==='Grade 9 · Calendar at a glance'));
 assert.ok(labels.every(text=>!text.includes('announcements: Grade 9')));
 await reply.locator('.sources .source').first().click();await page.locator('#source-reader[open]').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#sr-body').hasAttribute('aria-busy'));
 assert.ok((await page.locator('#sr-body').innerText()).includes('Calendar at a glance'));
 assert.deepEqual(errors,[]);
 console.log('Saved reply has compact labels, no redundant Source footer, and working in-site source reader.');
} finally {await browser.close();}
