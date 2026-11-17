import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { snapshotDocs, fetchFeed } from '../src/sources/connectors/grade-announcements.js';
const source = {presentationId:'deck'};
const snapshot = {ok:true,version:1,source:{presentationId:'deck',grade:9,schoolYearStart:2026},live:false,fetchedAt:'2026-11-16',slides:[{id:'a',title:'Dates',text:'November 27 deadline. January 5 meeting. This Friday assembly.',needsVisualReview:true,blocks:[{links:[{text:'Form',url:'https://example.com/form'}]}]}]};
test('snapshot preserves dates, links and visual/relative-date caveats',()=>{
 const [doc]=snapshotDocs(snapshot,source);
 assert.match(doc.text,/2026-11-27/); assert.match(doc.text,/2027-01-05/);assert.match(doc.text,/https:\/\/example.com\/form/);assert.match(doc.text,/Manual PPTX/);assert.match(doc.text,/contains images/);assert.match(doc.text,/Do not infer/);
 assert.throws(()=>snapshotDocs(snapshot,{presentationId:'other'}));
});
test('feed posts secret only to script host and follows content redirect without secret',async()=>{
 const calls=[];
 const result=await fetchFeed('https://script.google.com/macros/s/abc/exec','x'.repeat(64),async(url,options)=>{calls.push({url:String(url),...options});return calls.length===1?new Response(null,{status:302,headers:{location:'https://script.googleusercontent.com/macros/echo?key=abc'}}):Response.json(snapshot);});
 assert.equal(result.ok,true);assert.equal(calls[0].method,'POST');assert.equal(calls[1].method,'GET');assert.equal(calls[1].body,undefined);assert.equal(calls[1].headers,undefined);assert.ok(!calls[0].url.includes('xxx'));
});
test('feed rejects unexpected hosts and login redirects',async()=>{
 await assert.rejects(fetchFeed('https://example.com/','x'.repeat(64)),/Invalid/);
 await assert.rejects(fetchFeed('https://script.google.com/macros/s/abc/exec','x'.repeat(64),async()=>new Response(null,{status:302,headers:{location:'https://accounts.google.com/signin'}})),/Unexpected/);
});
test('Apps Script rejects unauthenticated reads and reads grouped shapes/tables without writes',()=>{
 const token='s'.repeat(64), props={FEED_TOKEN:token,PRESENTATION_ID:'deck'};
 const text={textElements:[{textRun:{content:'November 27 deadline',style:{link:{url:'https://example.com'}}}}]};
 const context={PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},ContentService:{MimeType:{JSON:'json'},createTextOutput:body=>({body,setMimeType(){return this;}})},Slides:{Presentations:{get:()=>({title:'Grade',slides:[{objectId:'slide1',pageElements:[{elementGroup:{children:[{shape:{text}},{image:{}},{table:{tableRows:[{tableCells:[{text}]}]}}]}}]}]})}}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(new URL('../integrations/google-apps-script/GradeAnnouncements.gs',import.meta.url),'utf8'),context);
 assert.equal(JSON.parse(context.doGet().body).ok,false);assert.equal(JSON.parse(context.doPost({postData:{contents:'{}'}}).body).ok,false);
 const result=JSON.parse(context.doPost({postData:{contents:JSON.stringify({token})}}).body);
 assert.equal(result.ok,true);assert.equal(result.slides[0].blocks.length,2);assert.equal(result.slides[0].imageCount,1);assert.match(result.slides[0].sourceUrl,/#slide=id.slide1/);
});
