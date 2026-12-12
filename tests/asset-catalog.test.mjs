import assert from 'node:assert/strict';
import test from 'node:test';
import {mergeCatalogAssets247,assetUses} from '../asset-library228.js';
import {starterSummary247,starterCard247} from '../team-setup247.js';
import {groupedPlayerOptions} from '../player-options228.js';

test('catalog merge preserves uploaded assets and renamed saved images without duplicating sources',()=>{
 const saved=[{id:'saved',src:'assets/headshots/nfl-1.png',name:'My label',kind:'player'},{id:'upload',src:'data:image/png;base64,abc',name:'Upload'}];
 const catalog=[{id:'catalog-player-nfl-1',src:saved[0].src,name:'Catalog name',assignments:[{teamAbbr:'NYG',name:'Player'}]},{id:'coach',src:'assets/headshots/coach-ab.png',name:'Coach'}];
 const merged=mergeCatalogAssets247(saved,[...catalog,catalog[1]]);
 assert.equal(merged.length,3);assert.equal(merged[0].id,'saved');assert.equal(merged[0].name,'My label');
 assert.deepEqual(merged[0].assignments,catalog[0].assignments);assert.deepEqual(merged[1],saved[1]);assert.equal(saved[0].assignments,undefined);
});
test('asset usage includes off-matchup catalog assignments and current live assignments',()=>{
 const src='assets/headshots/nfl-1.png',target={teamAbbr:'BUF',name:'Player One',role:'QB'};
 const uses=assetUses({teams:{home:{abbr:'BUF',roster:[{name:'Player One',number:'17',photo:src}]}}},[{src,assignments:[target,target]}]);
 assert.deepEqual(uses.get(src),['BUF · Player One · QB · Saved team','BUF · 17 Player One']);
});
test('starter summary excludes stale IDs and reports a preserved manual lineup separately from the source',()=>{
 const team={catalogId:'nfl-buf',roster:[{id:'qb'},{id:'one'}],lineupSource:'manual',source:{depthChart:'https://example.com/depth',depthChartFetchedAt:'2026-12-12T03:00Z'},startingLineup:{quarterback:'qb',offense:['one'],defense:[],specialTeams:{kicker:'gone'}}};
 const summary=starterSummary247(team,{quarterback:'qb',offense:['one','gone'],defense:[],specialTeams:{}});
 assert.equal(summary.offense,1);assert.equal(summary.special,0);assert.equal(summary.manual,true);assert.equal(summary.published,true);
 assert.match(starterCard247(team,team.startingLineup,String),/Saved manual lineup/);
 team.source.depthChart='javascript:alert(1)';assert.equal(starterSummary247(team).url,'');assert.equal(starterSummary247(team).published,false);

});
test('player picker makes non-active roster statuses visible and escapes their text',()=>{
 const options=groupedPlayerOptions([{id:'1',name:'Player',position:'QB',status:'Injured Reserve'},{id:'2',name:'Other',position:'QB',status:'Active'},{id:'3',name:'Safe',position:'QB',status:'<script>'}]);
 assert.match(options,/Player · Injured Reserve/);assert.doesNotMatch(options,/Other · Active/);assert.match(options,/Safe · &lt;script&gt;/);
});
