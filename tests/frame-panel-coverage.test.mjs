import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {campaignGraphic,campaignAsset240} from '../campaign240.js';
import {caseState233,updateFixture233} from '../graphics-audit233-model.js';

const root=new URL('../',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const source=read('graphics-frames234.js');
const inventory=JSON.parse(read('graphics-audit233-data.json'));
const registry=(file,name,values={})=>new Function(...Object.keys(values),'return '+read(file).match(new RegExp('export const '+name+'=(\\{[^\\n]+?\\});'))[1])(...Object.values(values));
const graphicNames=registry('graphics.js','graphicNames',{names219:registry('additions219.js','names219'),extraNames:registry('extras194.js','extraNames')});
// Execute the real panel's fixture construction, before any browser/UI work.
const fixtureCode=source.slice(source.indexOf('const defaultSpecimens234='),source.indexOf('\nconst names='));
const build=()=>{
 const data=structuredClone(inventory);
 const update=new Function('data','updateFixture233',fixtureCode+';return updateFrameFixture246;')(data,updateFixture233);
 return {data,update};
};
const styles=html=>[...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)].map(m=>m[1].split('?')[0]);

test('the frame panel offers one default specimen for every current renderer graphic',()=>{
 const {data}=build();
 for(const type of Object.keys(graphicNames))assert.equal(data.cases.filter(c=>c.type===type&&c.variant==='default').length,1,type);
 assert.equal(new Set(data.cases.map(c=>c.id)).size,data.cases.length,'case IDs must remain unique');
});

test('campaign specimens exercise both layouts, QR/artwork, separate logo and text-only branches',()=>{
 const entries=build().data.cases.filter(c=>c.type==='inspirechange');
 for(const layout of ['ribbon','compact']){
  const cases=entries.filter(c=>c.cue.campaignLayout===layout);
  assert.equal(cases.length,6);
  assert.ok(cases.some(c=>!c.cue.campaignImage&&!c.cue.campaignLogo));
  assert.ok(cases.some(c=>c.cue.campaignImage&&c.cue.campaignImageMode==='qr'));
  assert.ok(cases.some(c=>c.cue.campaignImage&&c.cue.campaignImageMode==='art'));
  assert.ok(cases.some(c=>c.cue.campaignLogo&&c.cue.campaignImage));
  assert.ok(cases.some(c=>!c.cue.campaignKicker&&c.cue.campaignAlign==='center'));
  assert.ok(cases.some(c=>c.cue.campaignImageSize===140&&c.cue.campaignHeadline.length>40));
  for(const entry of cases){
   const html=campaignGraphic(inventory.base,entry.cue);
   assert.match(html,new RegExp('data-campaign-layout="'+layout+'"'));
   assert.equal(html.includes('alt="QR code"'),!!entry.cue.campaignImage&&entry.cue.campaignImageMode==='qr');
   assert.equal(html.includes('alt="Campaign artwork"'),!!entry.cue.campaignImage&&entry.cue.campaignImageMode==='art');
   assert.equal(html.includes('alt="Campaign logo"'),!!entry.cue.campaignLogo);
   assert.equal(html.includes('campaign240-tab'),!!entry.cue.campaignKicker);
  }
 }
});

test('campaign fixtures use actual decodable local assets and a full-size QR specimen',()=>{
 for(const {cue} of build().data.cases.filter(c=>c.type==='inspirechange'))for(const key of ['campaignImage','campaignLogo']){
  const image=cue[key];if(!image)continue;
  assert.equal(campaignAsset240(image),image);
  if(image.startsWith('data:')){
   const png=Buffer.from(image.split(',')[1],'base64');
   assert.equal(png.subarray(1,4).toString(),'PNG');
   assert.ok(png.readUInt32BE(16)>=140&&png.readUInt32BE(20)>=140,'QR must expose scaling and quiet-zone problems');
  }else assert.ok(existsSync(new URL(image,root)),image);
 }
});

test('campaign content-update changes the visible text without changing the held source',()=>{
 const {data,update}=build(),entry=data.cases.find(c=>c.id==='inspirechange:compact-qr');
 const state=caseState233(data,entry),before=structuredClone(state),next=update(state);
 assert.deepEqual(state,before);
 assert.notEqual(next.preview.campaignHeadline,state.preview.campaignHeadline);
 assert.notEqual(next.preview.campaignMessage,state.preview.campaignMessage);
 assert.notEqual(next.preview.campaignFooter,state.preview.campaignFooter);
 assert.equal(next.preview.campaignImage,state.preview.campaignImage);
 assert.equal(next.preview.campaignLayout,state.preview.campaignLayout);
 assert.deepEqual(next.program.graphic,next.preview);
});

test('QB portrait cases use the selected lineup player, both sides and feature/season layouts',()=>{
 const {data}=build(),entries=data.cases.filter(c=>c.type==='quarterback'&&c.variant.startsWith('portrait-'));
 assert.equal(entries.length,6);
 assert.ok(entries.some(c=>c.cue.team==='home'));
 assert.ok(entries.some(c=>c.cue.qbIntroMode==='season'));
 assert.ok(entries.some(c=>c.auditFeed?.surface==='bottom-feed'&&c.cue.qbIntroMode==='season'));
 assert.ok(entries.some(c=>c.auditFeed?.surface==='bottom-feed'&&c.cue.qbIntroMode==='feature'));
 for(const entry of entries){
  const state=caseState233(data,entry),team=state.teams[entry.cue.team],id=state.lineups[entry.cue.team].quarterback;
  const player=team.roster.find(p=>p.id===id);
  assert.equal(id,entry.cue.playerId);
  assert.ok(player.photo&&existsSync(new URL(player.photo,root)),'selected QB portrait must be packaged');
  assert.equal(player.stats.YDS,'248');
  if(entry.variant==='portrait-long-name')assert.ok(player.name.length>20);
 }
 const original=data.cases.find(c=>c.id==='quarterback:default'),state=caseState233(data,original);
 assert.equal(state.teams.away.roster.find(p=>p.id===state.lineups.away.quarterback).photo,'','default fallback must remain available');
 assert.equal(data.base.teams.away.roster[0].photo,'');
});

test('campaign specimens preserve the frame panel isolation and disable media sources',()=>{
 const {data}=build();
 for(const entry of data.cases.filter(c=>c.type==='inspirechange')){
  const state=caseState233(data,entry);
  assert.equal(state.preview.splitSource1,'none');
  assert.equal(state.preview.splitSource2,'none');
  assert.equal(state.game.clock.running,false);
  assert.equal(state.game.playClock.running,false);
  assert.deepEqual(state.program.cueLibrary,{});
 }
 assert.deepEqual(inventory,JSON.parse(read('graphics-audit233-data.json')));
 assert.doesNotMatch(source,/\b(?:localStorage|indexedDB|getUserMedia|getDisplayMedia)\b/);
});

test('frame panel loads the production overlay styles in the same order',()=>{
 const actual=styles(read('graphics-frames234.html'));
 const expected=styles(read('overlay.html'));
 assert.deepEqual(actual.slice(0,-1),expected);
 assert.equal(actual.at(-1),'./graphics-frames234.css');
 assert.ok(expected.includes('./campaign240.css'));
 // scores-render203 loads its own sheet in both contexts; no second stale copy.
 assert.ok(!actual.includes('./scores224.css'));
 for(const path of actual)assert.ok(existsSync(new URL(path,root)),path);
});
