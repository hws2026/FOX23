import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const source=read('graphics.js'),css=read('qb-intro246.css'),shell=read('qb-shell246.svg');
const lines=source.split('\n');
const line=name=>lines.find(s=>s.startsWith('function '+name+'(')||s.startsWith('export function '+name+'(')).replace(/^export /,'');
const between=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const context=vm.createContext({});
vm.runInContext([
 lines.find(s=>s.startsWith('export const esc=')).replace('export const','const'),
 ...['teamStyle','logo','player','portrait'].map(line),
 between('export function passerRating(', '\nfunction qbSeason(').replace(/^export /,''),
 line('qbSeason'),line('quarterback'),
 between('function fitQbPortrait246(', '\nfunction fitGraphicLabels('),
 between('function retireInterruptedGraphic233(', '\nfunction freezeGraphicFrame('),
 line('retireGraphic'),
 'this.api={quarterback,fitQbPortrait246,retireGraphic,retireInterruptedGraphic233};'
].join('\n'),context);
const {quarterback,fitQbPortrait246}=context.api;
const fixture=(person={},cue={})=>{
 const p={id:'qb',name:'Jordan Love',number:'10',photo:'portrait.png',stats:{YARDS:'2,150'},...person};
 return [{teams:{away:{name:'Green Bay',abbr:'GB',logo:'team.png',color:'#204039',secondary:'#f9ce20',roster:[p]}},lineups:{away:{quarterback:'qb'}}},{team:'away',...cue}];
};
const rules=[...css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([,selector,body])=>({selector:selector.trim(),body}));
function rule(selector){
 const found=rules.find(r=>r.selector===selector);assert.ok(found,'Missing rule '+selector);
 return Object.fromEntries(found.body.split(';').filter(s=>s.includes(':')).map(s=>{const i=s.indexOf(':');return [s.slice(0,i).trim(),s.slice(i+1).trim()];}));
}
const px=value=>{assert.match(value,/^-?\d+(?:\.\d+)?px$/);return parseFloat(value);};
const close=(actual,expected,tolerance=3)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from measured ${expected} by more than ${tolerance}px`);

test('QB custom copy, names, and image attributes remain escaped',()=>{
 const [state,cue]=fixture({name:'Jo<rdan O\'Love & Sons',photo:'photo.png?x=" onerror="alert(1)'},{qbValue:'<img src=x>',qbLabel:'A & B',qbDetail:'"quoted" <script>alert(1)</script>'});
 state.teams.away.name='<b>Team</b>';state.teams.away.logo='logo.png?x=" onload="oops';
 const html=quarterback(state,cue);
 assert.ok(html.includes('<small>Jo&lt;rdan</small><strong>O&#39;Love &amp; Sons</strong>'));
 assert.ok(html.includes('src="photo.png?x=&quot; onerror=&quot;alert(1)"'));
 assert.ok(html.includes('src="logo.png?x=&quot; onload=&quot;oops"'));
 assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
 assert.ok(html.includes('&lt;img src=x&gt;'));
 assert.equal((html.match(/<img\b/g)||[]).length,3,'Only shell, team logo, and portrait can create image nodes');
 assert.equal(html.includes('<script>'),false);
});

test('QB mononyms, absent artwork, and roster stats retain usable content',()=>{
 const html=quarterback(...fixture({name:'Nene',photo:'',number:'8'}));
 assert.ok(html.includes('<small></small><strong>Nene</strong>'));
 assert.ok(html.includes('<div class="jersey-number">8</div>'));
 assert.ok(html.includes('<b>2,150</b><strong>YARDS</strong>'));
 assert.equal(html.includes('class="portrait"'),false);
});

test('season mode preserves zero values and editable heading without emitting nonfinite rating',()=>{
 const html=quarterback(...fixture({}, {qbIntroMode:'season',qbSeasonLabel:'SINCE <WEEK> 11',qbSeasonComp:0,qbSeasonAtt:0,qbSeasonYards:0,qbSeasonTD:0,qbSeasonINT:0}));
 assert.ok(html.includes('SINCE &lt;WEEK&gt; 11'));
 assert.ok(html.includes('<dt>COMP/ATT</dt><dd>0/0</dd>'));
 assert.ok(html.includes('<dt>INT</dt><dd>0</dd>'));
 assert.ok(html.includes('<dt>PASSER RATING</dt><dd>—</dd>'));
 assert.doesNotMatch(html,/NaN|Infinity/);
});

function portraitFixture(width,height,missing=false){
 const img=missing?null:{naturalWidth:width,naturalHeight:height};
 const card={dataset:{},querySelector:()=>img};
 const layer={querySelectorAll:()=>[card]};
 return {img,card,layer};
}
test('cached roster headshots, square photos, and tall uploads choose the correct layout',()=>{
 for(const [w,h,layout] of [[600,436,'headshot'],[800,800,'headshot'],[800,999,'headshot'],[800,1000,'full'],[600,1400,'full']]){
  const f=portraitFixture(w,h);fitQbPortrait246(f.layer);assert.equal(f.card.dataset.portraitLayout,layout,`${w}x${h}`);
 }
});
test('uncached and replaced portrait assets classify when their natural dimensions arrive',()=>{
 const f=portraitFixture(0,0);fitQbPortrait246(f.layer);
 assert.equal(f.card.dataset.portraitLayout,undefined);assert.equal(typeof f.img.onload,'function');
 f.img.naturalWidth=600;f.img.naturalHeight=436;f.img.onload();assert.equal(f.card.dataset.portraitLayout,'headshot');
 f.img.naturalWidth=600;f.img.naturalHeight=1200;f.img.onload();assert.equal(f.card.dataset.portraitLayout,'full');
});
test('a missing portrait selects the jersey-number fallback layout',()=>{
 const f=portraitFixture(0,0,true);fitQbPortrait246(f.layer);assert.equal(f.card.dataset.portraitLayout,'fallback');
});

test('reference shell stays undistorted, reaches the field edge, and keeps portrait above logo and below copy',()=>{
 const card=rule('.stage .graphics-layer>.qb-sidebar.qb-reference246');
 const outer=rule('.stage .qb-reference246 .qb-outer-shell');
 const cutout=rule('.stage .qb-reference246 .qb-cutout');
 const logo=rule('.stage .qb-reference246 .qb-top-logo');
 const plate=rule('.stage .qb-reference246 .qb-info-plate');
 const vb=shell.match(/viewBox="([\d\s]+)"/)[1].split(/\s+/).map(Number);
 assert.equal(px(outer.width)/px(outer.height),vb[2]/vb[3],'SVG must not be stretched');
 assert.equal(card.bottom,'0');assert.equal(card.transform,'none');
 close(1080-px(card.height),72);close(px(cutout.left),82);
 close(px(card.width)-px(cutout.right),490);close(1080-px(card.height)+px(plate.top),486);
 assert.equal(cutout.left,plate.left);assert.equal(cutout.right,plate.right);
 assert.ok(Number(outer['z-index'])<Number(logo['z-index']));
 assert.ok(Number(logo['z-index'])<Number(cutout['z-index']));
 assert.ok(Number(cutout['z-index'])<Number(plate['z-index']));
 const withTicker=rule('.stage:has(> .bottom-scores203) .graphics-layer>.qb-sidebar.qb-reference246');
 assert.equal(withTicker.bottom,card.bottom);assert.equal(withTicker.transform,card.transform,'Ticker must not shrink the measured reference silhouette');
});

function keyframes(name){
 const begin=css.indexOf('@keyframes '+name+'{');assert.ok(begin>=0);
 const block=css.slice(begin,css.indexOf('\n',begin));
 return [...block.matchAll(/([\d.]+)%\{translate:0 ([-\d.]+)(?:px)?\}/g)].map(([,p,y])=>[Number(p)/100,Number(y)]);
}
function duration(name){
 const m=css.match(new RegExp('animation:'+name+' ([.\\d]+)s linear both'));assert.ok(m,'Measured motion must retain linear interpolation');return Number(m[1])*1000;
}
function sample(name,time){
 const points=keyframes(name),progress=Math.max(0,Math.min(1,time/duration(name)));
 for(let i=1;i<points.length;i++){const [p,y]=points[i], [prior,from]=points[i-1];if(progress<=p)return from+(y-from)*(progress-prior)/(p-prior);}
 return points.at(-1)[1];
}
// Independent observations from the supplied 07-18-02 recording. These are
// displacements, not CSS keyframe offsets. The duplicate source frame is omitted.
const bodySamples=[[33.334,770],[66.667,594],[100,458],[133.334,350],[166.667,262],[200,192],[233.334,134],[266.667,90],[300,56],[333.334,30],[366.667,12],[400,4],[433.334,0]];
const copySamples=[[200,488],[233.334,380],[266.667,294],[300,222],[333.334,162],[366.667,114],[400,76],[433.334,48],[466.667,26],[500,12],[533.334,2],[566.667,0]];
test('whole-card entrance follows the measured portrait track',()=>{
 for(const [ms,y]of bodySamples)close(sample('qb246-enter',ms),y);
 assert.ok(sample('qb246-enter',0)>=1080,'First pose must be fully below the stage');
});
test('nested copy entrance sums with shell movement and settles 133ms later',()=>{
 for(const [ms,y]of copySamples)close(sample('qb246-enter',ms)+sample('qb246-copy-in',ms),y);
 close(duration('qb246-copy-in')-duration('qb246-enter'),133,1);
});
test('automatic exit follows the measured accelerating downward track',()=>{
 const samples=[[0,0],[33.333,2],[66.667,14],[100,42],[133.333,90],[166.667,166],[200,282],[233.333,460],[266.667,734]];
 for(const [ms,y]of samples)close(sample('qb246-exit',ms),y);
 assert.ok(sample('qb246-exit',300)>=1080);
});

test('retirement waits for remaining exit time and ignores infinite decorative motion',()=>{
 const timers=[],ticks=[];context.requestAnimationFrame=fn=>ticks.push(fn);context.setTimeout=(fn,ms)=>timers.push({fn,ms});
 let removed=0;const layer={getAnimations:()=>[{currentTime:120,effect:{getComputedTiming:()=>({endTime:300})}},{currentTime:20,effect:{getComputedTiming:()=>({endTime:Infinity})}}],querySelector:()=>null,remove:()=>removed++};
 context.api.retireGraphic(layer);assert.equal(timers.length,0);ticks[0]();
 assert.equal(timers[0].ms,214);assert.equal(removed,0);timers[0].fn();assert.equal(removed,1);
});
test('reduced-motion retirement clears the outgoing node after one frame without waiting for a nonexistent animation',()=>{
 const timers=[];context.requestAnimationFrame=fn=>fn();context.setTimeout=(fn,ms)=>timers.push({fn,ms});
 let removed=0;const layer={getAnimations:()=>[],querySelector:()=>null,remove:()=>removed++};
 context.api.retireGraphic(layer);assert.equal(timers[0].ms,34);timers[0].fn();assert.equal(removed,1);
});
test('an interrupted QB entrance freezes its current pose before the short fade',()=>{
 const calls=[];context.matchMedia=()=>({matches:false});context.freezeGraphicFrame=()=>calls.push('freeze');
 const fade={},outgoing={dataset:{},style:{getPropertyValue:()=>'.75',setProperty:()=>calls.push('preserve-opacity')},animate:(frames,options)=>{calls.push(['fade',frames,options]);return fade;},remove:()=>calls.push('remove')};
 context.api.retireInterruptedGraphic233({append:()=>calls.push('append')},{},outgoing);
 assert.equal(outgoing.dataset.motion,'fade');assert.equal(calls[0],'freeze');assert.equal(calls[2],'append');
 assert.deepEqual(JSON.parse(JSON.stringify(calls[3])),['fade',[{opacity:'.75'},{opacity:0}],{duration:120,easing:'ease-out',fill:'forwards'}]);
 fade.onfinish();assert.equal(calls.at(-1),'remove');
});
test('reduced motion removes an interrupted QB entrance immediately without freezing or replaying it',()=>{
 const calls=[];context.matchMedia=()=>({matches:true});context.freezeGraphicFrame=()=>calls.push('freeze');
 context.api.retireInterruptedGraphic233({append:()=>calls.push('append')},{},{remove:()=>calls.push('remove')});
 assert.deepEqual(calls,['remove']);
});
