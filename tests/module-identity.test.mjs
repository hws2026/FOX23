import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';

const root=new URL('../',import.meta.url);
const singletonPaths=['panel.js','bridge.js','cloud/sync.js','graphics.js','scores-render203.js','scores-bug224.js','scores-panel203.js','scores-data203.js','scores-players208.js','split192.js','split-capture238.js','playlist.js','deck-connect.js','stream-playlist208.js','asset-library228.js'];
function graph(html,overrides={}){
 const identities=new Map(),seen=new Set();
 const read=path=>overrides[path]??fs.readFileSync(new URL(path,root),'utf8');
 function imports(source,base){
  for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])([^'"\n]+)\1/g)){
   if(match[2].startsWith('.'))visit(new URL(match[2],base));
  }
 }
 function visit(url){
  if(url.origin!=='https://test.invalid'||seen.has(url.href))return;
  seen.add(url.href);const path=url.pathname.slice(1);
  if(!path.endsWith('.js'))return;
  const keys=identities.get(path)||new Set();keys.add(url.search);identities.set(path,keys);
  imports(read(path),url);
 }
 for(const tag of read(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
  if(!/type=["']module["']/.test(tag[1]))continue;
  const src=tag[1].match(/src=["']([^"']+)["']/)?.[1];
  if(src)visit(new URL(src,'https://test.invalid/'+html));
  else imports(tag[2],'https://test.invalid/'+html);
 }
 return identities;
}
for(const entry of ['index.html','overlay.html','graphics-frames234.html','graphics-audit233.html','broadcast-rehearsal.html'])test(entry+' loads one instance of each shared controller and renderer module',()=>{
 const found=graph(entry);assert.ok(found.size>0);
 for(const path of singletonPaths)if(found.has(path))assert.equal(found.get(path).size,1,path+' has competing versions: '+[...found.get(path)].join(', '));
});
test('controller and both Stream Deck adapters resolve the same panel module',()=>{
 const found=graph('index.html');assert.ok(found.has('deck-connect.js'));assert.ok(found.has('stream-playlist208.js'));
 assert.equal(found.get('panel.js').size,1);
});
test('the import audit detects the stale Stream Deck panel reference that caused duplicate polling',()=>{
 const source=fs.readFileSync(new URL('stream-playlist208.js',root),'utf8');
 const stale=source.replace(/panel\.js\?v=update\d+/,'panel.js?v=stale-test');
 const found=graph('index.html',{'stream-playlist208.js':stale});assert.equal(found.get('panel.js').size,2);
});
test('every renderer review page uses the production renderer module identity',()=>{
 const expected=graph('overlay.html');let count=0;
 for(const entry of fs.readdirSync(root).filter(name=>name.endsWith('.html'))){
  const found=graph(entry);
  if(!found.has('graphics.js')&&!found.has('scores-render203.js'))continue;
  count++;
  for(const path of ['graphics.js','scores-render203.js','scores-bug224.js'])if(found.has(path)){
   assert.deepEqual([...found.get(path)],[...expected.get(path)],entry+': '+path);
  }
 }
 assert.ok(count>=20,'include inline-module review pages, not only external boot scripts');
});
test('renderer audit detects a stale team-library import and a competing direct score renderer',()=>{
 const library=fs.readFileSync(new URL('team-library.js',root),'utf8');
 const staleLibrary=library.replace(/graphics\.js\?v=update\d+/,'graphics.js?v=stale-test');
 assert.equal(graph('index.html',{'team-library.js':staleLibrary}).get('graphics.js').size,2);
 const review=fs.readFileSync(new URL('scores-review225.html',root),'utf8');
 const staleReview=review.replace(/scores-render203\.js\?v=update\d+/,'scores-render203.js?v=stale-test');
 assert.equal(graph('scores-review225.html',{'scores-review225.html':staleReview}).get('scores-render203.js').size,2);
});
test('control-panel program, preview and output links request the current release document',()=>{
 const html=fs.readFileSync(new URL('index.html',root),'utf8');
 const boot=html.match(/src=["']([^"']*boot\.js[^"']*)["']/)?.[1];
 const release=new URL(boot,'https://test.invalid/').searchParams.get('v');assert.ok(release);
 const links=[...html.matchAll(/(?:src|href)=["']([^"']*overlay\.html[^"']*)["']/g)].map(m=>new URL(m[1],'https://test.invalid/'));
 assert.equal(links.length,3);assert.equal(links.filter(url=>url.searchParams.get('preview')==='1').length,1);
 for(const url of links)assert.equal(url.searchParams.get('v'),release);
});
