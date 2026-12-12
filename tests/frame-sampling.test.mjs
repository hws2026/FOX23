import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../graphics-frames234.js',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('async function freezeRenderedFrame246('),source.indexOf('function diagnostics('));
function harness(){
 const events=[],timers=new Map(),frames=new Map();let id=0,currentTime=266;
 const context={
  setTimeout:callback=>{const key=++id;timers.set(key,callback);return key;},
  clearTimeout:key=>timers.delete(key),
  requestAnimationFrame:callback=>{const key=++id;frames.set(key,callback);return key;},
  cancelAnimationFrame:key=>frames.delete(key),
  freezeFrame234:stage=>{events.push(['freeze',currentTime]);return {stage,animations:[{time:currentTime}]};}
 };
 vm.createContext(context);vm.runInContext(helper+';this.capture=freezeRenderedFrame246;',context);
 return {capture:context.capture,events,timers,frames,tick(time){currentTime=time;for(const [key,callback]of [...frames]){frames.delete(key);callback(time);}},timeout(){for(const callback of [...timers.values()])callback();}};
}

test('positive-time sample waits for the next display tick before freezing CSS motion',async()=>{
 const h=harness(),job={target:300,stage:{}};
 const pending=h.capture(job,()=>true);
 assert.deepEqual(h.events,[],'the stale266ms CSS pose must not be captured as300ms');
 h.tick(316);
 const capture=await pending;
 assert.equal(capture.animations[0].time,316);
 assert.equal(job.renderFrameAt,316);
 assert.equal(h.timers.size,0);
});

test('explicit zero-time frame is frozen immediately after the caller pins its timeline',async()=>{
 const h=harness(),job={target:0,stage:{},timelineZero:true};
 await h.capture(job,()=>true);
 assert.equal(h.frames.size,0);
 assert.equal(h.events.length,1);
 assert.equal(job.renderFrameAt,undefined);
});

test('held frame also synchronizes to a rendered tick',async()=>{
 const h=harness(),job={target:null,stage:{}};
 const pending=h.capture(job,()=>true);assert.equal(h.events.length,0);
 h.tick(2200);await pending;assert.equal(job.renderFrameAt,2200);
});

test('replaced batch cannot freeze a stale stage after its frame callback returns',async()=>{
 const h=harness(),job={target:150,stage:{}};let current=true;
 const pending=h.capture(job,()=>current);current=false;h.tick(166);
 assert.equal(await pending,null);assert.deepEqual(h.events,[]);
});

test('a background tab with no display frames reports a bounded sampling error',async()=>{
 const h=harness(),pending=h.capture({target:300,stage:{}},()=>true);
 h.timeout();await assert.rejects(pending,/keep this audit tab visible/);
 assert.equal(h.frames.size,0);assert.deepEqual(h.events,[]);
});
