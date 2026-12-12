import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../graphics.js',import.meta.url),'utf8');
const between=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const context=vm.createContext({});
vm.runInContext(between('function canUpdateLineupInPlace248(', '\nexport function renderGraphics(')+'\n'+between('function hasUnfinishedGraphicMotion233(', '\nfunction retireInterruptedGraphic233(')+'\nthis.canUpdate=canUpdateLineupInPlace248;',context);
const cue={type:'offense',team:'away'};
function layer({entering=false,handoff=null,animations=[]}={}){
 return {dataset:{team:'away'},firstElementChild:{},_handoffMotion232:handoff,
  classList:{contains:name=>name==='animate-in'&&entering},getAnimations:()=>animations};
}
const motion=(playState,endTime=600)=>({playState,effect:{getComputedTiming:()=>({endTime})}});

test('repeated lineup take cannot bypass a queued scorebug handoff',()=>{
 for(const playState of ['running','paused','pending'])assert.equal(context.canUpdate(layer({entering:true,handoff:motion(playState)}),cue,'offense'),false);
});

test('a lineup take during rail entrance uses interruption handling instead of exposing held rails',()=>{
 for(const playState of ['running','paused'])assert.equal(context.canUpdate(layer({entering:true,animations:[motion(playState)]}),cue,'offense'),false);
});

test('settled lineups retain in-place title and player updates',()=>{
 assert.equal(context.canUpdate(layer(),cue,'offense'),true);
 assert.equal(context.canUpdate(layer({entering:true,handoff:motion('finished'),animations:[motion('finished')]}),cue,'offense'),true);
 assert.equal(context.canUpdate(layer({entering:true,animations:[motion('running',Infinity)]}),cue,'offense'),true,'a decorative loop must not block a held lineup');
 assert.equal(context.canUpdate(layer({animations:[motion('running')]}),cue,'offense'),true,'existing title/player update behavior remains available');
});

test('team switches, offense/defense switches, and empty layers still require normal entry',()=>{
 assert.equal(context.canUpdate(layer(),{...cue,team:'home'},'offense'),false);
 assert.equal(context.canUpdate(layer(),{...cue,type:'defense'},'offense'),false);
 assert.equal(context.canUpdate({...layer(),firstElementChild:null},cue,'offense'),false);
 assert.equal(context.canUpdate(layer(),{type:'player',team:'away'},'player'),false);
});
