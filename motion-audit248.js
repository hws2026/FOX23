import {renderGraphics,updateClocks,qbLiveStats} from './graphics.js?v=update248';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const activeLayerSelector='.graphics-layer:not(.leaving):not(.transition-cover):not(.transition-covered)';
const animations=root=>{const found=[...root.getAnimations({subtree:true})];for(const node of root.querySelectorAll('*'))if(node.shadowRoot)found.push(...animations(node.shadowRoot));return found;};
const label=node=>String(node?.className?.baseVal??node?.className??node?.nodeName??'unknown');
function check(job,phase,name,passed,detail=''){
 const assertion={phase,name,passed:!!passed};if(detail)assertion.detail=detail;
 job.result.assertions.push(assertion);
 if(!passed)job.result.errors.push({phase,check:name,message:detail||name});
}
function clearState(s){const next=structuredClone(s);next.preview={type:'none'};next.program.graphic={type:'none'};next.program.bug=false;next.program.qbStats={visible:false};next.program.countdown={visible:false};next.program.watermark=false;next.program.timeoutNotice=null;next.bottomScores.visible=false;next.bottomScores.feedBugVisible=false;next.program.takeId++;return next;}
function pendingMotion(job){
 return animations(job.stage||job.root).filter(a=>Number.isFinite(a.effect?.getComputedTiming()?.endTime)&&!['idle','finished'].includes(a.playState)&&!a.effect?.target?.matches?.('.bs-detail-text228'));
}
async function settle(jobs,phase,limit=6500){
 const start=performance.now(),quiet=new Map();let settled=false;
 while(performance.now()-start<limit){
  const now=performance.now();
  for(const job of jobs){if(pendingMotion(job).length)quiet.delete(job);else if(!quiet.has(job))quiet.set(job,now);}
  if(jobs.every(job=>quiet.has(job)&&now-quiet.get(job)>160)){settled=true;break;}
  await sleep(60);
 }
 const now=performance.now();
 for(const job of jobs){const pending=pendingMotion(job),ready=settled||(!pending.length&&quiet.has(job)&&now-quiet.get(job)>160);
  check(job,phase,'finite animations settled',ready,ready?'':`Timed out after ${limit}ms: ${pending.map(a=>(a.animationName||label(a.effect?.target))+' ('+a.playState+')').join(', ')||'no stable quiet window'}`);
 }
 return settled;
}
// Check the live layer itself and its ancestors. This catches a queued handoff
// left at opacity zero; it is not a pixel comparison or a reference-style test.
function visibleWithin(node,stage){
 if(!node)return false;
 for(let el=node;el;el=el.parentElement||el.getRootNode?.().host){const css=getComputedStyle(el);if(css.display==='none'||css.visibility==='hidden'||Number(css.opacity)<=.001)return false;if(el===stage)break;}
 const rect=node.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
 return rect.width>0&&rect.height>0&&rect.right>bounds.left&&rect.left<bounds.right&&rect.bottom>bounds.top&&rect.top<bounds.bottom;
}
function assertActive(job,s,phase,settled=false){
 const root=job.root,stage=job.stage||root,c=s.program.graphic,layers=[...root.querySelectorAll(activeLayerSelector)];
 check(job,phase,'one active graphic layer',layers.length===1,`Found ${layers.length}`);
 const layer=layers[0];check(job,phase,'active layer matches requested type',layers.length===1&&layer.dataset.type===c.type,`Expected ${c.type}; found ${layers.map(n=>n.dataset.type).join(', ')||'none'}`);
 const mainExpected=!['none','scorebug','qbstats','countdown'].includes(c.type);
 check(job,phase,mainExpected?'main graphic has content':'independent cue has no main content',mainExpected?!!layer?.children.length:!layer?.children.length);
 if(settled&&mainExpected){
  // Transition bumpers intentionally complete their one-shot animation offscreen.
  if(c.type==='transition'||(c.type==='break'&&c.breakLayout==='stinger'))job.result.visibilityExemptions.push({phase,reason:'one-shot transition may finish offscreen'});
  else check(job,phase,'settled main graphic is visible',visibleWithin(layer?.firstElementChild,stage));
 }
 if(settled){
  const temporary=[...root.querySelectorAll('.graphics-layer.leaving,.transition-cover,.transition-covered')];
  check(job,phase,'settled graphic has no outgoing or cover layers',temporary.length===0,temporary.map(label).join(', '));
  const bugs=[...root.querySelectorAll('.bug-wrap')];check(job,phase,'at most one main scorebug',bugs.length<=1,`Found ${bugs.length}`);
  if(s.program.bug&&['none','scorebug','qbstats','countdown'].includes(c.type))check(job,phase,'requested scorebug is visible',bugs.length===1&&visibleWithin(bugs[0],stage));
  if(s.program.countdown?.visible){const docks=[...root.querySelectorAll('.kickoff-dock:not(.out)')];check(job,phase,'requested countdown is visible',docks.length===1&&visibleWithin(docks[0],stage));}
  if(s.program.qbStats?.visible&&bugs.length&&!root.querySelector('.timeout-anchor,.timeout-alert234')&&qbLiveStats(s.program.qbStats).length){const docks=[...root.querySelectorAll('.qb-live-anchor:not(.qb-live-out)')];check(job,phase,'requested side stats are visible',docks.length===1&&visibleWithin(docks[0],stage));}
  if(s.program.watermark){const mark=root.querySelector('.network-watermark');check(job,phase,'requested watermark is visible',visibleWithin(mark,stage));}
  if(s.bottomScores.visible)check(job,phase,'requested bottom scores are visible',visibleWithin(stage.querySelector('.bottom-scores203'),stage));
  if(s.bottomScores.feedBugVisible){const host=stage.querySelector('.feed-scorebug224'),bug=host?.shadowRoot?.querySelector('.bug-wrap');check(job,phase,'requested feed scorebug is ready and visible',!!host?._ready&&visibleWithin(bug,stage),host?.dataset.error||'');}
 }
}
function clearResidue(job,allowBug=false){
 const root=job.root,stage=job.stage||root;
 const found=[...root.querySelectorAll('.graphics-layer')].filter(n=>n.children.length||n.matches('.leaving,.transition-cover,.transition-covered'));
 found.push(...root.querySelectorAll('.qb-live-anchor,.kickoff-dock,.timeout-anchor,.network-watermark'+(allowBug?'':',.bug-wrap')),...stage.querySelectorAll('.bottom-scores203'));
 // The feed host and its styles intentionally remain mounted when off air.
 for(const host of stage.querySelectorAll('.feed-scorebug224'))if(host.shadowRoot)found.push(...host.shadowRoot.querySelectorAll('.bug-wrap,.feed-light231'));
 return [...new Set(found)];
}
function assertCleared(job,phase,allowBug=false){
 const leftovers=clearResidue(job,allowBug);
 if(leftovers.length)job.result.residue.push({phase,classes:leftovers.map(label)});
 check(job,phase,'cleared output has no content or transition residue',leftovers.length===0,leftovers.map(label).join(', '));
 if(allowBug){const bugs=[...job.root.querySelectorAll('.bug-wrap')];check(job,phase,'scorebug returns after graphic exit',bugs.length===1&&visibleWithin(bugs[0],job.stage||job.root));}
}
function scopeSvgIds(root,prefix){
 const ids=new Map([...root.querySelectorAll('svg [id]')].filter(el=>!el.id.startsWith(prefix+'-')).map(el=>[el.id,prefix+'-'+el.id]));
 if(!ids.size)return;
 for(const el of root.querySelectorAll('*'))for(const attr of [...el.attributes]){let value=attr.value;if(attr.name==='id'&&ids.has(value))value=ids.get(value);else{value=value.replace(/url\(["']?#([^\s)'";]+)["']?\)/g,(whole,id)=>ids.has(id)?`url(#${ids.get(id)})`:whole);if((attr.name==='href'||attr.name==='xlink:href')&&value.startsWith('#')&&ids.has(value.slice(1)))value='#'+ids.get(value.slice(1));}if(value!==attr.value)el.setAttribute(attr.name,value);}
}
function effectiveMotion(s){const cue=c=>c?{type:c.type,transition:c.transition||'auto',outTransition:c.outTransition||c.transition||'auto'}:null;return{graphic:cue(s.program.graphic),sideStats:s.program.qbStats?.visible?cue(s.program.qbStats):null,countdown:s.program.countdown?.visible?cue(s.program.countdown):null};}
export async function auditMotion248({entries,makeState,container,onProgress,mode='auto',startWithBug=false}){
 const results=[],uncaught=[];let active=[];
 const record=error=>{const message=String(error?.stack||error),cases=active.map(j=>j.entry.id);uncaught.push({cases,message,attribution:'active batch; source case unknown'});for(const job of active)job.result.errors.push({phase:job.phase,check:'uncaught error during active batch',message,attribution:'batch'});};
 const onError=e=>record(e.error||e.message),onRejection=e=>record(e.reason);
 addEventListener('error',onError);addEventListener('unhandledrejection',onRejection);
 const render=(job,s,phase)=>{
  job.phase=phase;job.result.phasesExercised.push(phase);
  try{job.root.style.transform=s.bottomScores.visible?'translateY(-58px)':'none';renderGraphics(job.root,s);updateClocks(job.root,s);scopeSvgIds(job.root,job.svgKey);check(job,phase,'renderer completed without exception',true);}
  catch(error){check(job,phase,'renderer completed without exception',false,String(error.stack||error));}
 };
 const dispose=job=>{for(const a of animations(job.stage))a.cancel();job.stage.remove();};
 try{
  for(let offset=0;offset<entries.length;offset+=24){
   container.replaceChildren();
   active=entries.slice(offset,offset+24).map((entry,index)=>{
    const card=document.createElement('article'),title=document.createElement('h2');title.textContent=entry.id;
    const viewport=document.createElement('div');viewport.style.cssText='position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:#293e49';
    const stage=document.createElement('div');stage.className='stage';stage.style.cssText='position:absolute;width:1920px;height:1080px;transform-origin:0 0';
    const root=document.createElement('div');root.className='broadcast-content209';root.style.cssText='position:absolute;inset:0';stage.append(root);viewport.append(stage);card.append(title,viewport);container.append(card);stage.style.transform=`scale(${viewport.clientWidth/1920})`;
    const s=makeState(entry,mode),result={id:entry.id,mode,effectiveMotion:effectiveMotion(s),errors:[],residue:[],assertions:[],phasesExercised:[],visibilityExemptions:[]};
    return{entry,root,stage,s,result,svgKey:'motion248-'+(offset+index)};
   });
   onProgress(`${offset}/${entries.length} · ${mode} · normal entrance and exit`);
   if(startWithBug){for(const job of active){const initial=clearState(job.s);initial.program.graphic={type:'scorebug',transition:mode};initial.program.bug=true;initial.program.takeId=0;render(job,initial,'scorebug lead-in');}await settle(active,'scorebug lead-in');}
   for(const job of active)render(job,job.s,'entrance');
   await settle(active,'entrance');
   for(const job of active){assertActive(job,job.s,'entrance',true);const outgoing=clearState(job.s);if(startWithBug)outgoing.program.bug=true;render(job,outgoing,'normal exit');}
   await settle(active,'normal exit');await sleep(180);
   for(const job of active){assertCleared(job,'normal exit',startWithBug);job.s.program.takeId+=2;render(job,job.s,'re-entry');assertActive(job,job.s,'re-entry');}
   await sleep(180);
   for(const job of active)render(job,clearState(job.s),'interrupted exit');
   await sleep(80);
   for(const job of active){job.s.program.takeId+=2;render(job,job.s,'return during exit');assertActive(job,job.s,'return during exit');}
   await sleep(100);
   for(const job of active){job.s.program.takeId++;render(job,job.s,'repeated take');assertActive(job,job.s,'repeated take');}
   await settle(active,'repeated take');
   for(const job of active){assertActive(job,job.s,'repeated take settled',true);render(job,clearState(job.s),'final clear');}
   await settle(active,'final clear');await sleep(180);
   for(const job of active){assertCleared(job,'final clear');results.push(job.result);dispose(job);}
   document.getElementById('report').textContent=JSON.stringify({complete:false,mode,cases:results.length,uncaught,results},null,2);
   active=[];
   onProgress(`${results.length}/${entries.length} · ${mode} · ${results.filter(r=>r.errors.length||r.residue.length).length} failed cases`);
  }
 }finally{for(const job of active)dispose(job);removeEventListener('error',onError);removeEventListener('unhandledrejection',onRejection);}
 return{build:248,complete:true,mode,startWithBug,cases:results.length,
  checks:results.reduce((sum,r)=>sum+r.assertions.length,0),failedChecks:results.reduce((sum,r)=>sum+r.assertions.filter(a=>!a.passed).length,0),phasesExercised:results.reduce((sum,r)=>sum+r.phasesExercised.length,0),
  uncaught,results,visualReview:false,
  coverage:{renderer:'production',surface:'live',batchSize:24,finiteAnimationDeadlineMs:6500,interruptionMs:{entryToOut:180,outToReturn:80,returnToRepeat:100},visibility:'settled main/overlay geometry and ancestor opacity; one-shot transitions exempt',notCovered:['pixel or reference-design comparison','asset loading correctness','controller transport and persistence','OBS or hardware','all possible timing combinations']},
  scope:'Isolated fixture states through the live renderer and browser CSS/WAAPI. Checks count recorded assertions; phasesExercised counts render calls. No saved-show, hardware or OBS access. Structural visibility and cleanup checks do not certify reference design fidelity.'};
}
