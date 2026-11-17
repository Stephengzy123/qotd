import { chromium } from '/tmp/bcma-latex-environments/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1280,height:900}});
const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
page.setDefaultTimeout(15000);
try {
 const blocked=await context.request.get('http://localhost:3000/api/source-preview?label=Your%20timetable');
 assert.equal(blocked.status(),401);
 await page.goto('http://localhost:3000/auth/dev');
 await page.locator('#input').waitFor();
 async function ask(question) {
  const previous=await page.locator('#thread .msg-ai').count();
  await page.locator('#input').fill(question);await page.locator('#send').click();
  await page.waitForFunction(count=>document.querySelectorAll('#thread .msg-ai').length>count && document.querySelector('#send').getAttribute('aria-label')==='Send',[previous],{timeout:75000});
  const reply=page.locator('#thread .msg-ai').last();
  await reply.locator('.actions').waitFor({timeout:1000});
  const text=await reply.locator('.md').innerText();
  assert.ok(!text.includes('[[source:'));
  return reply;
 }
 let reply=await ask('What does Live Announcements say about the November 18 Flex Day, the CSIMC time and location, and where to find extra info?');
 let cards=reply.locator('.sources a');assert.ok(await cards.count()>0,'First live answer has source cards');
 assert.ok((await cards.allTextContents()).some(text=>text.includes('Live Announcements')));
 console.log('Live answer rendered source cards.');
 const liveCard=cards.filter({hasText:'Live Announcements'}).first();
 await liveCard.click();await page.locator('#source-reader[open]').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#sr-body').hasAttribute('aria-busy'));
 assert.match(await page.locator('#sr-body').innerText(),/CSIMC|Flex|English|WorkSafe/i);
 assert.equal(await page.locator('#source-reader iframe').count(),0);
 await page.keyboard.press('Escape');
 reply=await ask('Repeat the CSIMC time and location.');assert.ok(await reply.locator('.sources a').count()>0,'Follow-up retains sources');
 await page.reload();await page.locator('#thread .msg-ai .actions').last().waitFor();
 assert.ok(await page.locator('#thread .msg-ai').last().locator('.sources a').count()>0,'Sources persist after reload');
 console.log('Follow-up and reloaded chat retained source cards.');
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'dark'});
 await page.evaluate(()=>{
  const box=document.createElement('div');box.className='sources';box.id='audit-deck';
  const link=document.createElement('a');link.href='https://docs.google.com/presentation/d/1oEHK0T7GAjuwe_P-ZXU4MWsSd5xWqX3GV55wb2EjtIw/edit?usp=sharing';link.textContent='Grade deck';box.append(link);document.body.append(box);
 });
 await page.locator('#audit-deck a').click();await page.locator('#source-reader[open]').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#sr-body').hasAttribute('aria-busy'));
 assert.ok(await page.locator('#sr-body .source-reader-section').count()>=13,'Shared deck URL reads cached private deck');
 const bounds=await page.locator('#source-reader').boundingBox();assert.ok(bounds.width<=390);
 await page.keyboard.press('Escape');assert.equal(await page.locator('#sr-body').getAttribute('aria-busy'),null);
 assert.deepEqual(errors,[]);
 console.log('Private deck reader, mobile dark layout, authentication and JavaScript checks passed.');
} finally {await browser.close();}
