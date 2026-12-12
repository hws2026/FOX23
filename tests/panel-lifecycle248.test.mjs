import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source=fs.readFileSync(new URL('../panel.js',import.meta.url),'utf8');
const lifecycle=source.slice(source.indexOf('let lineupTimer='),source.indexOf('async function poll()'));
const formHelpers=source.slice(source.indexOf('function cueValueMatches241('),source.indexOf('\n',source.indexOf('async function saveCue(')));
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};

function fixture({type='lowerthird',form=null,outTransition=null,saveCue=async()=>{}}={}){
 const calls=[],timers=new Map(),requests=[];let timerId=0,gate=null;
 const context={queue:Promise.resolve(),state:{preview:{type,team:'away',title:'Saved'},program:{graphic:{type:'lowerthird'},takeId:1}},playlist:{pause(){}},saveCue,trackPreview241:p=>p,toast(){},clearTimeout:id=>timers.delete(id),setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId;},$:s=>s==='#pause-lineup'?{hidden:false}:s==='#cue-form'?form:s==='#cue-form [name=outTransition]'&&outTransition?{value:outTransition}:null,FormData:class extends Map{constructor(value){super(Object.entries(value.values||{}));}},navigationDrafts222:new Map(),draftKey222:()=>'',releaseUnusedSplitCaptures(){},imageFile:async()=>'',editableCueStats:()=>[],readCampaignImages240:async()=>{}};
 context.perform=async(action,payload)=>{
  const data=typeof payload==='function'?payload(context.state):payload;
  calls.push({action,payload:data});
  if(gate?.action===action){const current=gate;gate=null;requests.push(current);await current.promise;}
  if(action==='preview')context.state.preview={...context.state.preview,...data};
  if(action==='take'){
   if(type==='qbstats'||type==='countdown')context.state.program[type==='qbstats'?'qbStats':'countdown']={visible:true};
   else{context.state.program.graphic={...context.state.preview};context.state.program.takeId++;}
  }
  if(action==='lineup_step'){
   if(data.expectedTakeId!==context.state.program.takeId)throw Error('Lineup playback was replaced by another graphic.');
   context.state.program.graphic={...data.cue};context.state.program.takeId++;
  }
  if(action==='hide'||action==='clear'){context.state.program.graphic={type:'none'};context.state.program.takeId++;}
  if(action==='qb_stats_visibility')context.state.program.qbStats={visible:data.visible};
  if(action==='countdown_visibility')context.state.program.countdown={visible:data.visible};
  return context.state;
 };
 vm.createContext(context);vm.runInContext(lifecycle,context);
 return{context,calls,timers,requests,realSave(){vm.runInContext(formHelpers,context);},block(action){gate={action,...deferred()};return gate;},generation:()=>vm.runInContext('lineupRun',context)};
}

test('OUT cancels an earlier TAKE still preparing its cue, including side stats/countdown',async()=>{
 for(const type of ['lowerthird','qbstats','countdown']){
  const slow=deferred(),f=fixture({type,saveCue:()=>slow.promise});
  const take=f.context.autoTake();await f.context.safe('hide',{});
  slow.resolve();await take;await turn();
  assert.deepEqual(f.calls.map(x=>x.action),[type==='qbstats'?'qb_stats_visibility':type==='countdown'?'countdown_visibility':'hide'],type);
  assert.equal(f.timers.size,0,type);
 }
});

test('the latest TAKE wins when older preparation finishes last',async()=>{
 const first=deferred(),second=deferred();let prepared=0;
 const f=fixture({saveCue:()=>++prepared===1?first.promise:second.promise});
 const old=f.context.autoTake();f.context.state.preview={type:'reporter',team:'home',title:'Latest'};
 const latest=f.context.autoTake();second.resolve();await latest;
 const generation=f.generation();first.resolve();await old;
 assert.deepEqual(f.calls.map(x=>x.action),['take']);
 assert.equal(f.context.state.program.graphic.type,'reporter');
 assert.equal(f.generation(),generation);assert.equal(f.timers.size,1);
});

test('canceled image preparation cannot write a late preview or take it live',async()=>{
 const image=deferred(),f=fixture({type:'inspirechange',form:{values:{campaignHeadline:'Late change'}}});
 f.context.readCampaignImages240=async(form,payload)=>{await image.promise;payload.campaignImage='data:image/png;base64,new';};
 f.realSave();const take=f.context.autoTake();await f.context.safe('hide',{});
 image.resolve();await take;
 assert.deepEqual(f.calls.map(x=>x.action),['hide']);
 assert.equal(f.context.state.preview.campaignHeadline,undefined);
 assert.equal(f.context.state.preview.campaignImage,undefined);
});

test('an older OUT waiting for its preview save cannot hide a newer TAKE',async()=>{
 const f=fixture({outTransition:'fade'}),save=f.block('preview');
 const out=f.context.safe('hide',{});await turn();
 const take=f.context.autoTake();await turn();save.resolve();await Promise.all([out,take]);
 assert.deepEqual(f.calls.map(x=>x.action),['preview','take']);
 assert.equal(f.context.state.program.graphic.type,'lowerthird');assert.equal(f.timers.size,1);
});

test('an obsolete failed TAKE cannot stop a newer lineup',async()=>{
 const f=fixture(),failed=f.block('take');
 const old=f.context.autoTake();await turn();
 const latest=f.context.runLineup('play',{type:'offense',team:'away'});const generation=f.generation();
 failed.reject(Error('Old request failed'));await Promise.all([old,latest]);
 assert.equal(f.generation(),generation);
 assert.equal(f.context.state.program.graphic.type,'offense');assert.equal(f.timers.size,1);
});

test('a newer lineup starts after the earlier in-flight TAKE completes',async()=>{
 const f=fixture(),pending=f.block('take');
 const old=f.context.autoTake();await turn();
 const latest=f.context.runLineup('play',{type:'offense',team:'away'}),generation=f.generation();
 pending.resolve();await Promise.all([old,latest]);
 assert.equal(f.generation(),generation);
 assert.equal(f.context.state.program.graphic.type,'offense');assert.equal(f.timers.size,1);
});

test('an obsolete lineup-step failure cannot stop the newer TAKE',async()=>{
 const f=fixture(),failed=f.block('lineup_step');
 const old=f.context.runLineup('play',{type:'offense',team:'away'});await turn();
 const latest=f.context.autoTake(),generation=f.generation();failed.reject(Error('Old lineup step failed'));
 await Promise.all([old,latest]);
 assert.equal(f.generation(),generation);
 assert.equal(f.context.state.program.graphic.type,'lowerthird');assert.equal(f.timers.size,1);
});

test('an obsolete completed lineup step cannot schedule another old timer',async()=>{
 const f=fixture(),oldStep=f.block('lineup_step');
 const old=f.context.runLineup('play',{type:'offense',team:'away'});await turn();
 const latest=f.context.autoTake();oldStep.resolve();await Promise.all([old,latest]);
 assert.equal(f.context.state.program.graphic.type,'lowerthird');assert.equal(f.timers.size,1);
});
