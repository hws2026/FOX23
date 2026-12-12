import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(file,frameCount=51){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const start=source.indexOf('function animateScorebugOut(');
 const fn=source.slice(start,source.indexOf('\nfunction bugExitDuration(',start));
 const raf=[],covers=[],motions=[],classes=new Set();
 const animate=()=>{const motion={};motions.push(motion);return motion;};
 const surface={animate,append:cover=>{covers.push(cover);cover.isConnected=true;},querySelectorAll:()=>[]};
 const bug={dataset:{},querySelector:()=>surface,getAnimations:()=>[],animate,remove:()=>{bug.removed=true;covers.forEach(c=>c.isConnected=false);},classList:{add:(...values)=>values.forEach(v=>classes.add(v)),remove:(...values)=>values.forEach(v=>classes.delete(v)),contains:value=>classes.has(value)}};
 const context=vm.createContext({scorebugExitFrames211:Array.from({length:frameCount},(_,i)=>({src:'frame-'+i})),clearTimeout:()=>{},getComputedStyle:()=>({opacity:'1',transform:'none'}),matchMedia:()=>({matches:false}),document:{createElement:()=>({style:{},isConnected:false})},performance:{now:()=>1000},requestAnimationFrame:fn=>raf.push(fn)});
 vm.runInContext(fn+';this.animateScorebugOut=animateScorebugOut;',context);
 context.animateScorebugOut(bug,'auto');
 return {bug,cover:covers[0],raf,restart:()=>context.animateScorebugOut(bug,'auto'),tick:timestamp=>{assert.ok(raf.length,'Expected a pending animation frame');raf.shift()(timestamp);}};
}

for(const file of ['graphics.js','feed-scorebug225.js']){
 test(file+': early RAF callbacks hold the first exit frame instead of reading a negative index',()=>{
  const f=fixture(file);assert.equal(f.cover.src,'frame-0');
  for(const timestamp of [983.3,999.99,1000,1016]){assert.doesNotThrow(()=>f.tick(timestamp));assert.equal(f.cover.src,'frame-0');}
  f.tick(1833.5);assert.equal(f.cover.src,'frame-25');
 });
 test(file+': delayed callbacks clamp to the last available frame and stop scheduling',()=>{
  for(const frameCount of [1,3,51]){
   const f=fixture(file,frameCount);f.tick(100000);assert.equal(f.cover.src,'frame-'+(frameCount-1));assert.equal(f.raf.length,0);
  }
 });
 test(file+': canceled or removed exits do not paint or schedule stale frames',()=>{
  for(const detached of [false,true]){
   const f=fixture(file);if(detached)f.bug.remove();else f.bug.classList.remove('bug-exit');
   f.tick(1800);assert.equal(f.cover.src,'frame-0');assert.equal(f.raf.length,0);
  }
 });
 test(file+': a queued finish event from an old exit cannot remove a newer exit',()=>{
  const f=fixture(file),previous=f.bug._exitMotion;f.restart();
  previous.onfinish();assert.equal(f.bug.removed,undefined);
  f.bug._exitMotion.onfinish();assert.equal(f.bug.removed,true);
 });
}
