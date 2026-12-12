import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../motion-audit248.js',import.meta.url),'utf8')
 .replace(/^import[^\n]+\n/,'').replace('export async function auditMotion248','async function auditMotion248');
const rectangle={left:0,top:0,right:1920,bottom:1080,width:1920,height:1080};
class Element {
 constructor(){this.style={};this.dataset={};this.attributes=[];this.children=[];this.clientWidth=320;this.className='';this.css={display:'block',visibility:'visible',opacity:'1'};}
 append(...nodes){for(const node of nodes){this.children.push(node);node.parentElement=this;}}
 replaceChildren(){this.children=[];}
 getAnimations(){return [];}
 querySelectorAll(){return [];}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 getBoundingClientRect(){return rectangle;}
 remove(){this.removed=true;}
 matches(selector){return selector.split(',').some(s=>this.className.split(' ').includes(s.slice(1)));}
 get firstElementChild(){return this.children[0]||null;}
}
function harness(){
 let now=0;
 const context=vm.createContext({structuredClone,Set,Map,performance:{now:()=>now},
  setTimeout(fn,ms){now+=ms;queueMicrotask(fn);},
  getComputedStyle:node=>node.css,
  document:{createElement:()=>new Element(),getElementById:()=>new Element()},
  addEventListener(){},removeEventListener(){},renderGraphics(){},updateClocks(){},qbLiveStats:()=>[['YDS','100']]});
 vm.runInContext(source,context);return context;
}
function state(type='intro',extra={}){return{preview:{type},program:{graphic:{type,...extra},takeId:1,bug:false},bottomScores:{}};}
function job(type='intro'){
 const stage=new Element(),root=new Element(),layer=new Element(),content=new Element();
 layer.className='graphics-layer';layer.dataset.type=type;layer.append(content);root.append(layer);stage.append(root);
 root.querySelectorAll=selector=>selector.startsWith('.graphics-layer:not(')?[layer]:selector==='.graphics-layer'?[layer]:[];
 return{root,stage,layer,content,result:{assertions:[],errors:[],residue:[],visibilityExemptions:[],phasesExercised:[]}};
}

test('a renderer which never creates a graphic fails the actual full audit',async()=>{
 const h=harness(),result=await h.auditMotion248({entries:[{id:'missing-intro'}],makeState:()=>state(),container:new Element(),onProgress(){}});
 assert.equal(result.cases,1);assert.ok(result.failedChecks>0);
 assert.ok(result.results[0].errors.some(e=>e.check==='main graphic has content'));
 assert.equal(result.checks,result.results[0].assertions.length);
 assert.equal(result.phasesExercised,result.results[0].phasesExercised.length);
 assert.equal(result.visualReview,false);
});

test('animation deadline fails only the case still paused or moving',async()=>{
 const h=harness(),stuck=job(),quiet=job();
 stuck.stage.getAnimations=()=>[{playState:'paused',animationName:'stuck-rail',effect:{getComputedTiming:()=>({endTime:1000})}}];
 assert.equal(await h.settle([stuck,quiet],'entrance',360),false);
 assert.match(stuck.result.errors[0].message,/Timed out.*stuck-rail/);
 assert.equal(quiet.result.errors.length,0);assert.equal(quiet.result.assertions[0].passed,true);
});

test('decorative infinite loops do not falsely fail the finite animation deadline',async()=>{
 const h=harness(),j=job();j.stage.getAnimations=()=>[{playState:'running',effect:{getComputedTiming:()=>({endTime:Infinity})}}];
 assert.equal(await h.settle([j],'entrance',500),true);assert.equal(j.result.errors.length,0);
});

test('return and repeated take assertions catch wrong type and duplicate active layers',()=>{
 const h=harness(),j=job();j.root.querySelectorAll=selector=>selector.startsWith('.graphics-layer:not(')?[j.layer,j.layer]:[];
 h.assertActive(j,state('quarterback'),'return during exit');
 assert.ok(j.result.errors.some(e=>e.check==='one active graphic layer'));
 assert.ok(j.result.errors.some(e=>e.check==='active layer matches requested type'));
});

test('settled handoff at opacity zero fails visibility even with matching markup',()=>{
 const h=harness(),j=job();j.layer.css.opacity='0';h.assertActive(j,state(),'repeated take settled',true);
 assert.ok(j.result.errors.some(e=>e.check==='settled main graphic is visible'));
});

test('one-shot transition may finish offscreen but still must have content and identity',()=>{
 const h=harness(),j=job('transition');j.content.css.opacity='0';h.assertActive(j,state('transition'),'entrance',true);
 assert.equal(j.result.errors.length,0);assert.equal(j.result.visibilityExemptions.length,1);
 j.layer.children=[];h.assertActive(j,state('transition'),'repeated take settled',true);
 assert.ok(j.result.errors.some(e=>e.check==='main graphic has content'));
});

test('clear catches live content, transition covers, bottom scores, and shadow feed output',()=>{
 const h=harness(),j=job(),cover=new Element(),bottom=new Element(),host=new Element(),feed=new Element(),light=new Element();
 cover.className='graphics-layer transition-cover';bottom.className='bottom-scores203';feed.className='bug-wrap';
 j.root.querySelectorAll=selector=>selector==='.graphics-layer'?[j.layer,cover]:[];
 light.className='feed-light231';host.shadowRoot={querySelectorAll:selector=>selector==='.bug-wrap,.feed-light231'?[feed,light]:[]};
 j.stage.querySelectorAll=selector=>selector==='.bottom-scores203'?[bottom]:selector==='.feed-scorebug224'?[host]:[];
 h.assertCleared(j,'final clear');
 assert.deepEqual([...j.result.residue[0].classes],['graphics-layer','graphics-layer transition-cover','bottom-scores203','bug-wrap','feed-light231']);
});

test('empty active layer and empty persistent feed host are valid cleared output',()=>{
 const h=harness(),j=job(),host=new Element();j.layer.children=[];host.shadowRoot={querySelectorAll:()=>[]};
 j.stage.querySelectorAll=selector=>selector==='.feed-scorebug224'?[host]:[];
 h.assertCleared(j,'final clear');assert.equal(j.result.errors.length,0);assert.equal(j.result.residue.length,0);
});

test('main scorebug must return after an exit that preserves its requested state',()=>{
 const h=harness(),j=job();j.layer.children=[];h.assertCleared(j,'normal exit',true);
 assert.ok(j.result.errors.some(e=>e.check==='scorebug returns after graphic exit'));
});

test('visibility traverses a shadow host and catches hidden feed surfaces',()=>{
 const h=harness(),j=job(),child=new Element(),host=new Element();host.css.opacity='0';host.parentElement=j.stage;child.getRootNode=()=>({host});
 assert.equal(h.visibleWithin(child,j.stage),false);
});

test('effective modes report independent overlays and asymmetric exits explicitly',()=>{
 const h=harness(),s=state('announcers',{transition:'fade',outTransition:'auto'});
 s.program.qbStats={visible:true,type:'qbstats',transition:'auto'};s.program.countdown={visible:true,type:'countdown',transition:'cut'};
 const modes=h.effectiveMotion(s);assert.equal(modes.graphic.outTransition,'auto');assert.equal(modes.sideStats.transition,'auto');assert.equal(modes.countdown.transition,'cut');
});

test('clear state does not mutate the fixture used for re-entry',()=>{
 const h=harness(),s=state();s.bottomScores.visible=true;s.program.qbStats={visible:true};const out=h.clearState(s);
 assert.equal(s.program.graphic.type,'intro');assert.equal(s.program.takeId,1);assert.equal(s.bottomScores.visible,true);assert.equal(s.program.qbStats.visible,true);
 assert.equal(out.program.graphic.type,'none');assert.equal(out.program.takeId,2);assert.equal(out.bottomScores.visible,false);
});
