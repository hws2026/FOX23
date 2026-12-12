import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const graphics=readFileSync(new URL('../graphics.js',import.meta.url),'utf8');
const split=readFileSync(new URL('../split192.js',import.meta.url),'utf8');

function outgoingFixture(interrupted=false){
 const appended=[],retired=[],frozen=[];
 const createLayer=()=>({dataset:{},style:{setProperty(){},getPropertyValue:()=>'.8'},children:[{}],firstElementChild:{},innerHTML:'original video and iframe',querySelector:()=>null,cloneNode(){throw Error('Live media must not be cloned');},remove(){this.removed=true;},animate(){return this.motion={};},classList:{contains:()=>false}});
 const layer=createLayer();layer.dataset={type:'splitview',motion:'auto',html:'old'};
 const root={dataset:{key:'1'},style:{setProperty(){}},querySelector:selector=>selector.startsWith('.graphics-layer')?layer:null,append:node=>{appended.push(node);node.parentElement=root;}};layer.parentElement=root;
 const context=vm.createContext({root,s:{program:{takeId:2,graphic:{type:'none'}},branding:{},teams:{away:{},home:{}}},c:{type:'none'},graphic:'',preview:false,suppressBug:['splitview'],selectedGraphicMotion:()=> 'auto',clearTransitionCover233(){},canUpdateLineupInPlace248:()=>false,cancelGraphicHandoff(){},hasUnfinishedGraphicMotion233:()=>interrupted,retireGraphic:node=>retired.push(node),freezeGraphicFrame:(source,target)=>frozen.push([source,target]),matchMedia:()=>({matches:false}),document:{createElement:()=>createLayer()}});
 const retireStart=graphics.indexOf('function retireInterruptedGraphic233(');
 vm.runInContext(graphics.slice(retireStart,graphics.indexOf('\nfunction freezeGraphicFrame(',retireStart)),context);
 const start=graphics.indexOf('const hidesBug=',graphics.indexOf('export function renderGraphics('));
 const end=graphics.indexOf('\nconst visible=',start);
 vm.runInContext(graphics.slice(start,end)+';this.active=layer;',context);
 return {layer,active:context.active,appended,retired,frozen};
}

test('normal split OUT retires its original media DOM without cloning, moving, or replacing it',()=>{
 const f=outgoingFixture();assert.equal(f.retired[0],f.layer);assert.equal(f.layer.innerHTML,'original video and iframe');
 assert.equal(f.layer.className,'graphics-layer leaving');assert.notEqual(f.active,f.layer);
 assert.deepEqual(f.appended,[f.active]);assert.equal(f.active.innerHTML,'');
});
test('interrupted split IN freezes and fades its original media DOM without reparenting it',()=>{
 const f=outgoingFixture(true);assert.deepEqual(f.frozen,[[f.layer,f.layer]]);assert.deepEqual(f.appended,[f.active]);
 assert.equal(f.layer.innerHTML,'original video and iframe');f.layer.motion.onfinish();
 assert.equal(f.layer.removed,true);assert.equal(f.active.removed,undefined);
});

function mediaFixture(mode){
 const observers=[],revoked=[],calls={camera:0,play:0,stop:0,captureRelease:0};
 const stream={getTracks:()=>[{stop:()=>calls.stop++}]};
 const video={dataset:{mode,splitSlot:'1',url:'https://example.test/feed.mp4',file:'saved-file',capture:'shared-screen'},isConnected:true,currentTime:42,ownerDocument:{body:{}},play:async()=>{calls.play++;},pause(){},removeAttribute:name=>{if(name==='src')delete video.src;},closest:()=>video.leaving?{}:null};
 const root={querySelectorAll:()=>video.isConnected?[video]:[]};
 class Observer{constructor(fn){this.fn=fn;observers.push(this);}observe(){}disconnect(){this.disconnected=true;}}
 const context=vm.createContext({URL:class extends URL{static createObjectURL(){return 'blob:saved';}static revokeObjectURL(url){revoked.push(url);}},MutationObserver:Observer,navigator:{mediaDevices:{getUserMedia:async()=>{calls.camera++;return stream;}}},bindSplitCapture:()=>()=>calls.captureRelease++,BroadcastChannel:class{postMessage(){}close(){}},location:{href:'https://example.test/'}});
 vm.runInContext(split.replace(/^import .*;\n/,'').replace(/export /g,'')+';readVideo=async()=>({});this.syncSplitMedia=syncSplitMedia;this.sourceCount=()=>sources.size;',context);
 return {video,stream,calls,revoked,observers,sync:()=>context.syncSplitMedia(root),flush:()=>observers.forEach(o=>{if(!o.disconnected)o.fn();}),sourceCount:context.sourceCount};
}

for(const mode of ['camera','video','video_url','capture']){
 test(mode+': media stays bound during OUT and releases after final removal without another render',async()=>{
  const f=mediaFixture(mode);f.sync();await new Promise(resolve=>setImmediate(resolve));
  const src=f.video.src,srcObject=f.video.srcObject,play=f.calls.play;assert.equal(f.sourceCount(),1);
  f.video.leaving=true;f.sync();f.flush();await Promise.resolve();
  assert.equal(f.sourceCount(),1);assert.equal(f.video.src,src);assert.equal(f.video.srcObject,srcObject);assert.equal(f.video.currentTime,42);
  assert.equal(f.calls.play,play);assert.equal(f.calls.stop,0);assert.equal(f.calls.captureRelease,0);
  if(mode==='camera'){assert.equal(f.calls.camera,1);assert.equal(f.video.srcObject,f.stream);}
  f.video.isConnected=false;f.flush();assert.equal(f.sourceCount(),0);
  assert.equal(f.calls.stop,mode==='camera'?1:0);assert.equal(f.calls.captureRelease,mode==='capture'?1:0);
  assert.deepEqual(f.revoked,mode==='video'?['blob:saved']:[]);f.flush();
  assert.equal(f.calls.stop,mode==='camera'?1:0,'Releasing the old layer must be idempotent');
 });
}
