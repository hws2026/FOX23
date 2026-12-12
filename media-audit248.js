import {renderGraphics} from './graphics.js?v=update248';
import {caseState233} from './graphics-audit233-model.js?v=update240';
import {saveSplitVideo} from './split192.js?v=update248';
import {splitCaptureHub} from './split-capture238.js?v=update240';
const $=id=>document.getElementById(id),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const root=$('stage'),results=[],errors=[];
let busy=false,canvasTimer,sourceStream,fileKey,cameraCalls=0;
const fit=()=>root.style.transform=`scale($('frame').clientWidth/1920)`;
new ResizeObserver(fit).observe($('frame'));fit();
function report(){const value={build:248,complete:!busy,syntheticOnly:true,realHardwareRequests:0,injectedCameraRequests:cameraCalls,passed:!busy&&results.length===8&&results.every(x=>x.passed)&&!errors.length,results,errors};$('report').textContent=JSON.stringify(value,null,2);window.mediaAudit248Report=value;document.body.dataset.complete=String(!busy);return value;}
function assert(condition,message){if(!condition)throw Error(message);}
async function waitFor(predicate,label,limit=6000){const start=performance.now();while(!predicate()){if(performance.now()-start>limit)throw Error('Timed out: '+label);await sleep(20);}}
async function settle(){await waitFor(()=>root.getAnimations({subtree:true}).every(a=>!Number.isFinite(a.effect?.getComputedTiming().endTime)||['idle','finished'].includes(a.playState)),'graphics settling');await sleep(80);}
function pattern(){const canvas=$('pattern'),ctx=canvas.getContext('2d');let frame=0;const draw=()=>{ctx.fillStyle='#1761a6';ctx.fillRect(0,0,640,360);ctx.fillStyle='white';ctx.font='32px system-ui';ctx.fillText('Synthetic frame '+(++frame),40,160);ctx.fillRect(40+frame%400,240,25,25);};draw();canvasTimer=setInterval(draw,20);return canvas.captureStream(30);}
async function recordVideo(stream){const chunks=[],recorder=new MediaRecorder(stream);const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=e=>reject(e.error);recorder.onstop=()=>resolve(new File(chunks,'synthetic-exit248.webm',{type:recorder.mimeType}));});recorder.start();await sleep(1100);recorder.stop();return done;}
async function removeTestVideo(key){if(!key)return;const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('gridiron-local-split-media',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await new Promise((resolve,reject)=>{const tx=db.transaction('videos','readwrite');tx.objectStore('videos').delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();}
async function runCase(data,mode,interrupted){
 root.replaceChildren();
 const entry=data.cases.find(x=>x.cue.type==='splitview'),s=caseState233(data,entry,{logos:true,mainBug:false});
 Object.assign(s.program,{bug:false,watermark:false,qbStats:{visible:false},countdown:{visible:false},timeoutNotice:null});s.bottomScores.visible=false;s.bottomScores.feedBugVisible=false;
 Object.assign(s.program.graphic,{type:'splitview',splitSource1:mode,splitSource2:'none',splitVideo1:fileKey,splitCapture1:'synthetic-media-audit248',splitUrl1:'',transition:'auto',outTransition:'auto'});
 s.program.takeId++;renderGraphics(root,s);
 const layer=root.querySelector('.graphics-layer'),media=layer.querySelector(mode==='browser'?'iframe':'video');
 let iframeLoads=0;
 if(mode==='browser'){media.addEventListener('load',()=>iframeLoads++);media.srcdoc='<body style="background:#146e42;color:white;font:32px sans-serif">Local browser counter <b id="n"></b><script>window.audit={id:Math.random(),ticks:0};setInterval(()=>{document.getElementById("n").textContent=++audit.ticks},20)<\/script>';await waitFor(()=>media.contentWindow?.audit?.ticks>0,'iframe counter');}
 else await waitFor(()=>media.readyState>=2&&!media.paused,'synthetic '+mode+' playback');
 if(interrupted){for(const animation of layer.getAnimations({subtree:true})){if(Number.isFinite(animation.effect?.getComputedTiming().endTime)){animation.currentTime=80;animation.pause();}}}else await settle();
 const src=media.src,stream=media.srcObject,iframeIdentity=mode==='browser'?media.contentWindow.audit:null,ticks=iframeIdentity?.ticks,time=media.currentTime,loads=iframeLoads,cameraBefore=cameraCalls;
 s.program.graphic={type:'none'};s.program.takeId++;renderGraphics(root,s);
 assert(layer.parentElement===root&&layer.classList.contains('leaving'),'Original split layer must remain in place for OUT');
 assert(layer.querySelector(mode==='browser'?'iframe':'video')===media,'Original media node must survive OUT');
 await sleep(35);
 assert(layer.isConnected,'Media layer disappeared before its OUT could play');
 if(mode==='browser'){assert(media.contentWindow.audit===iframeIdentity&&iframeLoads===loads,'Iframe reloaded during OUT');assert(iframeIdentity.ticks>ticks,'Iframe counter stopped during OUT');}
 else{assert(media.src===src&&media.srcObject===stream,'Media source changed during OUT');assert(!media.paused&&media.readyState>=2,'Video stopped during OUT');assert(media.currentTime!==time,'Video playback did not advance during OUT');}
 assert(cameraCalls===cameraBefore,'OUT requested a new camera stream');
 await waitFor(()=>!layer.isConnected,'outgoing layer retirement');await sleep(40);
 if(mode!=='browser')assert(media.srcObject===null&&!media.getAttribute('src'),'Retired media resources were not released');
 if(mode==='camera')assert(stream.getTracks().every(t=>t.readyState==='ended'),'Retired camera tracks were not stopped');
 return {mode,phase:interrupted?'OUT during IN':'normal OUT',passed:true,identityPreserved:true,playbackContinued:true,retired:true};
}
$('run').onclick=async()=>{
 if(busy)return;busy=true;$('run').disabled=true;results.length=0;errors.length=0;cameraCalls=0;report();
 const media=navigator.mediaDevices,descriptor=Object.getOwnPropertyDescriptor(media,'getUserMedia');
 const onError=event=>errors.push(String(event.error?.stack||event.reason||event.message));addEventListener('error',onError);addEventListener('unhandledrejection',onError);
 try{
  const data=await fetch('./graphics-audit233-data.json?v=update240').then(r=>r.json());sourceStream=pattern();
  Object.defineProperty(media,'getUserMedia',{configurable:true,value:async()=>{cameraCalls++;return sourceStream.clone();}});
  fileKey=await saveSplitVideo(await recordVideo(sourceStream),'media-audit248');splitCaptureHub().setRemote('synthetic-media-audit248',sourceStream,'media-audit248');
  for(const mode of ['camera','video','capture','browser'])for(const interrupted of [false,true]){
   $('status').textContent=mode+' · '+(interrupted?'OUT during IN':'normal OUT');
   try{results.push(await runCase(data,mode,interrupted));}catch(error){results.push({mode,phase:interrupted?'OUT during IN':'normal OUT',passed:false,error:String(error.stack||error)});}report();
  }
 }catch(error){errors.push(String(error.stack||error));}
 finally{
  root.replaceChildren();splitCaptureHub().clearRemote('media-audit248');clearInterval(canvasTimer);sourceStream?.getTracks().forEach(t=>t.stop());
  if(descriptor)Object.defineProperty(media,'getUserMedia',descriptor);else delete media.getUserMedia;
  try{await removeTestVideo(fileKey);}catch(error){errors.push(error.message);}fileKey=null;
  removeEventListener('error',onError);removeEventListener('unhandledrejection',onError);busy=false;$('run').disabled=false;const value=report();$('status').textContent=value.passed?'All 8 synthetic media transitions passed':'Media audit found issues; see report';
 }
};
report();
