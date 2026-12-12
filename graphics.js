import {campaignGraphic,fitCampaign240} from './campaign240.js?v=update240';
import{graphic219,names219,fitAdditions219}from'./additions219.js?v=update240';
import{renderBottomScores}from'./scores-render203.js?v=update248';
// Warm the exit artwork before the first operator OUT command.
const scorebugExitFrames211=Array.from({length:51},(_,i)=>{const img=new Image();img.src=new URL('./assets/scorebug-out219/'+String(i).padStart(2,'0')+'.svg',import.meta.url).href;return img;});
import{extraGraphic,extraNames}from'./extras194.js?v=update240';
import{splitGraphic,syncSplitMedia,preserveSplitSource}from'./split192.js?v=update248';
import{applyCueHighlights}from'./highlights233.js?v=update240';
import{conferenceTransition,playerTeaser,seriesHistory,crewLowerThird}from'./custom192.js?v=teaser209';
import {newsGraphic,pregamePlayer,studioTransition,countdownMarkup,updateKickoff} from './pregame.js?v=update240';
export function gameStatusText(g){if(['FINAL','FINAL/OT'].includes(g.bottomStatus))return g.quarter==='OT'?'FINAL/OT'+(Number(g.overtimePeriod)>1?g.overtimePeriod:''):'FINAL';return g.bottomStatus&&g.bottomStatus!=='LIVE'?g.bottomStatus:'';}
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const formations={'4-3-4':[4,3,4],'3-4-4':[3,4,4],'4-2-5':[4,2,5],'3-3-5':[3,3,5],'5-2-4':[5,2,4],'4-1-6':[4,1,6]};
export const defensePositions={"4-3-4":["DL","DL","DL","DL","LB","LB","LB","CB","FS","SS","CB"],"3-4-4":["DL","DL","DL","LB","LB","LB","LB","CB","FS","SS","CB"],"4-2-5":["DL","DL","DL","DL","LB","LB","CB","CB","FS","SS","CB"],"3-3-5":["DL","DL","DL","LB","LB","LB","CB","CB","FS","SS","CB"],"5-2-4":["DL","DL","DL","DL","DL","LB","LB","CB","FS","SS","CB"],"4-1-6":["DL","DL","DL","DL","LB","CB","CB","FS","SS","CB","CB"]};
export const offensePositions=['LT','LG','C','RG','RT','WR','WR','TE','RB','WR'];
export const graphicNames={inspirechange:'Inspire Change · campaign',...names219,...extraNames,splitview:'Two-feed split view',crewfour:'Four-person crew lower third',playertease:'Player-name teaser',serieshistory:'Series history',talent:'Studio talent credentials',storytease:'Story teaser',breaking:'News ribbon',countdown:'Kickoff countdown',pregameplayer:'Pregame player feature',intro:'Game opening intro',referee:'Referee',standings:'Division standings',transition:'Broadcast transition',scoringdrive:'Scoring drive',scorebug:'Scorebug',qbstats:'Player side stats',none:'No graphic',matchup:'Matchup banner',offense:'Offensive lineup',defense:'Defensive lineup',quarterback:'QB introduction',player:'Player spotlight',coach:'Coaching staff',lowerthird:'Lower third',stats:'Player statistics',teamstats:'Team comparison',roster:'Roster',event:'Scoring & alerts',period:'Period summary',final:'Final-score banner',announcers:'Commentators',sponsor:'Sponsor promo',weather:'Weather',reporter:'Reporter nameplate',situation:'Situational stats',break:'Commercial break'};
export function clockSeconds(c,now=Date.now()/1000){return Math.max(0,Math.ceil(c.remaining-(c.running?now-c.anchor:0)));}
export function clockText(c,now){const sec=clockSeconds(c,now);return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;}
function teamStyle(t){return `--team:${esc(t.color)};--secondary:${esc(t.secondary)}`;}
function logo(t){return t.logo?`<img class="team-logo" src="${esc(t.logo)}" alt="${esc(t.name)}">`:`<span class="team-monogram">${esc(t.abbr)}</span>`;}
function player(t,id){return t.roster.find(p=>p.id===id)||{id:'',name:'',number:'',position:'',photo:'',stats:{}};}
function portrait(p){return p.photo?`<img class="portrait" src="${esc(p.photo)}" alt="${esc(p.name)}">`:`<div class="jersey-number">${esc(p.number)}</div>`;}
function bars(n){return `<div class="timeout-bars" aria-label="${n} timeouts remaining">${[0,1,2].map(i=>`<i class="${i<n?'available':''}"></i>`).join('')}</div>`;}
function teamWing(t,side,g){return `<div class="team-wing ${side}" style="${teamStyle(t)}"><span class="record">${esc(t.record)}</span><div class="bug-logo-crop">${logo(t)}</div>${bars(g.timeouts[side])}</div>`;}
// Reference scorebug occupies about 35.5% of the 1920px field frame.
function bugRenderScale(s){return .74*(Number(s.branding.bugScale)||1);}
function scorebug(s){const g=s.game,b=s.branding,penalty=s.program.graphic.type==='event'&&s.program.graphic.event==='FLAG'&&s.program.graphic.flagVariant!=='generic'?s.program.graphic.team:'';return `<div class="bug-wrap ${penalty?'penalty-'+penalty:''} ${g.showInfo===false?'info-hidden':''}" style="bottom:${b.bugBottom}px;--bug-scale:${bugRenderScale(s)}"><div class="flag-tab ${g.flag?'on':''}"><svg class="flag-face" viewBox="0 0 420 70" aria-hidden="true"><path fill="#101317" d="M55 0H365L420 70H0Z"/><path fill="#ffdc16" d="M148 0H272L326 70H94Z"/><path class="flag-stripes" fill="#ffdc16" d="M112 0H132L78 70H58Z M288 0H308L362 70H342Z"/><path fill="#d6dee1" d="M55 0H365L368 3H52Z"/></svg><svg class="flag-rim-outline" viewBox="0 0 420 70" aria-hidden="true"><path d="M55 1H365L419 69H1Z"/></svg><span class="flag-label">FLAG</span><span class="flag-outline" aria-hidden="true">FLAG</span></div><div class="scorebug"><div class="bug-top-rail-reveal" aria-hidden="true"><img src="./scorebug-top-rails.svg?v=20260923-controls105" alt=""></div><div class="bug-intro-mask" aria-hidden="true"><svg viewBox="0 0 920 200" preserveAspectRatio="none"><defs><linearGradient id="helmet-metal" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#adb2b5"/><stop offset=".22" stop-color="#45494c"/><stop offset=".64" stop-color="#17191b"/><stop offset="1" stop-color="#777b80"/></linearGradient></defs><path fill="#020304" d="M0 0H920V200H0Z"/><g fill="url(#helmet-metal)" stroke="#555b60" stroke-width="3"><path d="M30 0H165L209 200H137L94 123L69 16L83 160L114 200H55L26 74Z"/><path d="M890 0H755L711 200H783L826 123L851 16L837 160L806 200H865L894 74Z"/><path d="M220 0H700L657 101Q623 161 569 174L548 200H372L351 174Q297 161 263 101Z"/></g><path fill="#030405" d="M251 0H669L649 73Q578 108 460 103Q342 108 271 73Z"/><path fill="#e2e6e7" stroke="#777e82" stroke-width="3" d="M278 56L348 78L424 85L460 99L496 85L572 78L642 56L617 88L562 108L489 108L460 114L431 108L358 108L303 88Z"/><path fill="#050607" d="M302 111Q368 130 426 124L460 131L494 124Q552 130 618 111L594 151Q547 176 498 167L483 153H437L422 167Q373 176 326 151Z"/><path fill="#8c9397" d="M396 182L426 174H494L524 182L542 200H378Z"/><g fill="none" stroke="#c4c9cc" stroke-width="6"><path d="M193 0L228 133L269 200M727 0L692 133L651 200"/></g></svg></div><div class="bug-electric" aria-hidden="true"><svg viewBox="0 0 100 220" preserveAspectRatio="none"><g class="arc arc-a"><path d="M52 0L37 19L53 27L24 50L42 61L31 78L65 100L43 122L54 146L26 162L47 183L34 202L53 220 M65 100L87 87L100 110"/></g><g class="arc arc-b"><path d="M31 0L50 22L30 42L61 57L42 74L55 90L29 109L62 129L44 151L70 173L42 197L49 220 M61 57L83 43L98 65 M29 109L6 102L0 129 M70 173L89 181L99 169"/></g><g class="arc arc-c"><path d="M65 0L43 14L57 33L35 48L56 68L27 85L49 112L35 135L63 148L41 174L53 196L29 220 M27 85L9 67L0 79 M63 148L87 135L100 155"/></g></svg></div><div class="bug-metal"><span class="bug-possession-rail ${g.possession==='home'?'home':''} ${g.possession==='none'?'off':''}" aria-hidden="true"></span><img class="bug-frame-rails" src="./scorebug-rails.svg?v=20260923-controls105" alt="" aria-hidden="true"><div class="bug-body" style="--away-color:${esc(s.teams.away.color)};--home-color:${esc(s.teams.home.color)}">${teamWing(s.teams.away,'away',g)}<div class="score-center" style="--away-color:${esc(s.teams.away.color)};--home-color:${esc(s.teams.home.color)}"><span class="possession-cap ${g.possession==='home'?'cap-home':''} ${g.possession==='none'?'cap-hidden':''}" role="img" aria-label="${esc(g.possession==='none'?'No possession':s.teams[g.possession]?.name+' possession')}" aria-hidden="${g.possession==='none'}"></span><div class="score-row">${['away','home'].map(side=>`<b data-score-side="${side}" data-score-value="${g.scores[side]}"><span class="score-value">${g.scores[side]}</span></b>`).join('')}</div><div style="--status-width:${Math.min(470,Math.max(240,gameStatusText(g).length*23+48))}px" class="information ${g.showDownDistance===false?'down-hidden':''} ${g.bottomStatus&&g.bottomStatus!=='LIVE'?'status-mode':''}"><span>${esc(g.quarter==='OT'?(Number(g.overtimePeriod)>1?'OT/'+g.overtimePeriod:'OT'):g.quarter)}</span><span data-game-clock>${clockText(g.clock)}</span><span class="play-clock ${clockSeconds(g.playClock)<=5?'urgent':''} ${g.showPlayClock?'':'play-hidden'}" data-play-clock>${clockSeconds(g.playClock)}</span><span class="down" style="${g.down.endsWith(' DOWN')?'':String(g.down+' & '+g.distance).length>10?'font-size:32px':String(g.down+' & '+g.distance).length>8?'font-size:38px':''}"><span class="down-current">${esc(g.down)}${(['PAT','KICK'].includes(g.down)||g.down.endsWith(' DOWN'))?'':` & ${esc(g.distance)}`}</span></span><span class="game-status">${esc(gameStatusText(g))}</span></div></div>${teamWing(s.teams.home,'home',g)}</div></div></div><div class="ball-marker ${g.showBallPosition?'':'ball-hidden'}">BALL ON ${esc(g.ballOn)}</div></div>`;}
function panelHeader(s,title,sub,t){return `<div class="graphic-heading"><div class="heading-title">${t?`<div class="heading-mark" style="${teamStyle(t)}">${logo(t)}</div>`:''}<div><div class="eyebrow">${esc(sub||s.branding.competition)}</div><h1>${esc(title)}</h1></div></div><div class="network">${esc(s.branding.network)}</div></div>`;}
function footer(s,text){return `<div class="graphic-footer"><span>${esc(text||s.branding.venue)}</span><span>${esc(s.branding.competition)}</span></div>`;}
function lineup(s,c){const t=s.teams[c.team],lu=s.lineups[c.team],off=c.type==='offense',sizes=off?[5,5]:formations[lu.formation],group=Math.min(Number(c.lineupGroup)||0,sizes.length-1),start=sizes.slice(0,group).reduce((a,b)=>a+b,0),ids=lu[off?'offense':'defense'],positions=off?offensePositions:defensePositions[lu.formation],title=(off?['OFFENSIVE LINE','BACKS AND RECEIVERS']:['DEFENSIVE LINE','LINEBACKERS','SECONDARY'])[group],names=c.lineupPhase==='players';return `<section class="lineup-ribbon" style="${teamStyle(t)}"><div class="lineup-team-tab">${esc(t.shortName||t.name)} ${off?'OFFENSE':'DEFENSE'}</div><div class="lineup-ribbon-frame"><div class="lineup-ribbon-face">${names?`<div class="lineup-names">${ids.slice(start,start+sizes[group]).map((id,i)=>{const p=player(t,id),parts=p.name.trim().split(/\s+/),first=parts.length>1?parts.shift():'',last=parts.join(' ');return `<div class="lineup-player-panel" style="--name-delay:${i*80}ms;--surname-length:${Math.max(8,last.length)}"><span class="lineup-position"><span>${esc(positions[start+i])}</span><span>${esc(p.number)}</span></span><div class="lineup-name-stack"><small><span class="lineup-copy lineup-first">${esc(first)}</span></small><strong><span class="lineup-copy">${esc(last)}</span></strong><span class="lineup-rookie">${p.rookie?'ROOKIE':''}</span></div></div>`}).join('')}</div>`:`<h1>${title}</h1>`}</div><div class="lineup-metal-pieces" aria-hidden="true"><i class="lineup-metal-left"></i><i class="lineup-metal-right"></i><i class="lineup-metal-top"></i></div></div><div class="lineup-ribbon-logo">${logo(t)}</div></section>`;}

function matchup(s,c){const final=c.type==='finalboard',period=c.type==='period';return `<section class="full-graphic matchup">${panelHeader(s,final?'FINAL SCORE':period?c.period:'TONIGHT’S MATCHUP',s.branding.competition)}<div class="matchup-teams">${['away','home'].map(side=>{const t=s.teams[side];return `<div class="matchup-team" style="${teamStyle(t)}"><div class="matchup-logo">${logo(t)}</div><h2>${esc(t.name)}</h2><p>${esc(t.record)}</p>${final||period?`<div class="large-score">${s.game.scores[side]}</div>`:''}</div>`}).join('')}<div class="versus">${final||period?'—':'VS'}</div></div>${footer(s,s.branding.venue)}</section>`;}
export function passerRating(comp,att,yards,td,int){
 const v=[comp,att,yards,td,int].map(Number);[comp,att,yards,td,int]=v;
 if(v.some(x=>!Number.isFinite(x))||att<=0||comp<0||comp>att||td<0||td>comp||int<0||int>att)return null;
 const cap=x=>Math.max(0,Math.min(2.375,x));
 return Number(((cap((comp/att-.3)*5)+cap((yards/att-3)*.25)+cap(td/att*20)+cap(2.375-int/att*25))/6*100).toFixed(1));
}
function qbSeason(c){const comp=Number(c.qbSeasonComp)||0,att=Number(c.qbSeasonAtt)||0,yards=Number(c.qbSeasonYards)||0,td=Number(c.qbSeasonTD)||0,int=Number(c.qbSeasonINT)||0,rating=passerRating(comp,att,yards,td,int);return `<div class="qb-feature qb-season"><header>${esc(c.qbSeasonLabel||'SEASON STATS')}</header><dl>${[['COMP/ATT',comp+'/'+att],['YDS',yards],['TD',td],['INT',int],['PASSER RATING',rating===null?'—':rating.toFixed(1)]].map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></div>`;}
function quarterback(s,c){const t=s.teams[c.team],p=player(t,s.lineups[c.team].quarterback),stat=Object.entries(p.stats)[0]||['STATS','—'],parts=p.name.trim().split(/\s+/),first=parts.length>1?parts.shift():'',last=parts.join(' ');return `<section class="qb-sidebar qb-redesign181 qb-reference246" style="${teamStyle(t)}"><img class="qb-outer-shell" src="./qb-shell246.svg?v=update246" alt="" aria-hidden="true"><div class="qb-top-logo">${logo(t)}</div><div class="qb-cutout">${portrait(p)}</div><div class="qb-info-plate"><div class="qb-team-header">${esc(t.name)}</div><div class="qb-sidebar-name"><small>${esc(first)}</small><strong>${esc(last)}</strong></div>${c.qbIntroMode==='season'?qbSeason(c):`<div class="qb-feature"><b>${esc(c.qbValue||stat[1])}</b><strong>${esc(c.qbLabel||stat[0])}</strong><p class="${(c.qbContextYellow===true||c.qbContextYellow==='true')?'qb-context-yellow':''}">${esc(c.qbDetail||'SEASON STATS')}</p></div>`}</div></section>`;}

function reporter(s,c){return `<section class="reporter-nameplate"><div class="reporter-network">${networkMark(s)}</div><h1>${esc(c.reporterName||'REPORTER NAME')}</h1></section>`;}
function coachDock(s,c){
 const t=s.teams[c.team],staff=(t.staff||[]).find(x=>x.id===c.staffId);if(staff)c={...c,staffName:staff.name,staffRole:staff.role,staffDetail:staff.detail};
 if(c.coachLayout==='ribbon'){
  const parts=String(c.staffName||t.coach||'').trim().split(/\s+/),first=parts.length>1?parts.shift():'',last=parts.join(' '),detail=String(c.staffDetail||'');
  return `<section class="player-spotlight staff-ribbon234 has-detail ${detail?'staff-ribbon234-detail':''}" style="${teamStyle(t)}"><div class="spotlight-body"><div class="spotlight-face"></div><div class="spotlight-metal"><i class="spotlight-rail-left"></i><i class="spotlight-rail-right"></i><i class="spotlight-rail-top"></i></div><div class="spotlight-copy"><h1 class="staff-ribbon-name">${first?`<small>${esc(first)}</small> `:''}<strong>${esc(last)}</strong></h1></div><p class="spotlight-detail staff-ribbon-role">${esc(c.staffRole||'HEAD COACH')}</p>${detail?`<p class="spotlight-detail staff-ribbon-detail">${esc(detail)}</p>`:''}</div><div class="spotlight-logo">${logo(t)}</div></section>`;
 }
 return `<section class="staff-anchor dock-${esc(c.team)}" style="${teamStyle(t)};bottom:${Number(s.branding.bugBottom)}px;--dock-scale:${bugRenderScale(s)}"><div class="staff-reveal"><div class="staff-tab">${esc(c.staffRole||'HEAD COACH')}</div><div class="staff-plate"><h1>${esc(c.staffName||t.coach)}</h1><p>${esc(c.staffDetail||c.staffRole||'HEAD COACH')}</p></div></div></section>`;
}
function weather(s,c){return `<section class="weather-card"><header><h1>WEATHER</h1><p>${esc([s.branding.city,s.branding.stateAbbr].filter(Boolean).join(', ')||s.branding.venue||'')}</p></header><dl>${[['TEMP',c.weatherTemp||'—'],['HUMIDITY',c.weatherHumidity||'—'],['WINDS',c.weatherWind||'—']].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;}
function playerSpotlight(s,c){const t=s.teams[c.team],p=player(t,c.playerId),detail=String(c.spotlightDetail||''),parts=detail.match(/^(\d+)\s+(.*)$/);return `<section class="player-spotlight ${detail?'has-detail':''}" style="${teamStyle(t)}"><div class="spotlight-body"><div class="spotlight-face"></div><div class="spotlight-metal"><i class="spotlight-rail-left"></i><i class="spotlight-rail-right"></i><i class="spotlight-rail-top"></i></div><div class="spotlight-copy"><span class="spotlight-number">${esc(p.number)}</span><h1>${esc(p.name)}</h1></div>${detail?`<p class="spotlight-detail">${parts?`<b>${esc(parts[1])}</b> ${esc(parts[2])}`:esc(detail)}</p>`:''}</div><div class="spotlight-logo">${logo(t)}</div></section>`;}
function playerStatistics(s,c){const t=s.teams[c.team],p=player(t,c.playerId),stats=Object.entries(p.stats||{});return `<section class="player-spotlight spotlight-statistics has-detail" style="${teamStyle(t)}"><div class="spotlight-body"><div class="spotlight-face"></div><div class="spotlight-metal"><i class="spotlight-rail-left"></i><i class="spotlight-rail-right"></i><i class="spotlight-rail-top"></i></div><div class="spotlight-copy"><span class="spotlight-number">${esc(p.number)}</span><h1>${esc(p.name)}</h1></div><div class="spotlight-stat-context">${esc(t.name)} / ${esc(p.position)}</div><div class="spotlight-stat-grid" style="--stat-count:${Math.max(1,stats.length)}">${stats.map(([label,value])=>`<div><b>${esc(value)}</b><span>${esc(label)}</span></div>`).join('')}</div></div><div class="spotlight-logo">${logo(t)}</div></section>`;}
function playerCard(s,c){const t=s.teams[c.team],lu=s.lineups[c.team],p=player(t,c.type==='quarterback'?lu.quarterback:c.playerId);return `<section class="player-graphic" style="${teamStyle(t)}"><div class="player-card-photo">${portrait(p)}</div><div class="player-card-info"><div class="eyebrow">${esc(t.name)} / ${esc(c.type==='quarterback'?'QUARTERBACK':p.position)}</div><h1><span>${esc(p.number)}</span> ${esc(p.name)}</h1><div class="player-stats">${Object.entries(p.stats).map(([label,val])=>`<div><b>${esc(val)}</b><span>${esc(label)}</span></div>`).join('')}</div></div><div class="card-team-logo">${logo(t)}</div></section>`;}
function lower(s,c){const t=s.teams[c.team],context=c.lowerContext==='CUSTOM'?(c.lowerContextText||''):c.lowerContext==='LAST WEEK VS'||c.lowerContext==='THIS WEEK VS'?c.lowerContext+': '+(c.lowerContextText||''):c.lowerContext||'';return `<section class="player-spotlight team-lower-third has-detail ${context?'has-context':''} ${c.title?'has-body':''}" style="${teamStyle(t)};bottom:${Number(s.branding.bugBottom)||0}px"><div class="spotlight-body"><div class="spotlight-face"></div><div class="spotlight-metal"><i class="spotlight-rail-left"></i><i class="spotlight-rail-right"></i><i class="spotlight-rail-top"></i></div><div class="spotlight-copy"><h1>${esc(t.name)}</h1></div><p class="spotlight-detail">${esc(c.subtitle)}</p>${context?`<p class="spotlight-context">${esc(context)}</p>`:''}${c.title?`<p class="spotlight-detail lower-body">${esc(c.title)}</p>`:''}</div><div class="spotlight-logo">${logo(t)}</div></section>`;}
function compare(s,c){return `<section class="full-graphic comparison">${panelHeader(s,'TEAM COMPARISON',s.branding.competition)}<div class="compare-head">${logo(s.teams.away)}<span>${esc(s.teams.away.name)}</span><span>${esc(s.teams.home.name)}</span>${logo(s.teams.home)}</div><div class="stat-table">${c.stats.map(r=>`<div><b>${esc(r.away)}</b><span>${esc(r.label)}</span><b>${esc(r.home)}</b></div>`).join('')}</div>${footer(s)}</section>`;}
function rosterGraphic(s,c){const t=s.teams[c.team],pages=Math.max(1,Math.ceil(t.roster.length/30)),page=Math.max(1,Math.min(c.rosterPage||1,pages));return `<section class="full-graphic roster-graphic" style="${teamStyle(t)}">${panelHeader(s,'TEAM ROSTER',t.name,t)}<div class="roster-columns">${t.roster.slice((page-1)*30,page*30).map(p=>`<div class="roster-name"><b>${esc(p.number)}</b><strong>${esc(p.name)}</strong><span>${esc(p.position)}</span></div>`).join('')}</div>${footer(s,`${t.name} • PAGE ${page} OF ${pages}`)}</section>`;}
function touchdown(s,c,t,p,variant){
 const fragments=Array.from({length:24},(_,i)=>{const angle=i*137.508*Math.PI/180,reach=170+(i%6)*68;return `<i style="--i:${i};--dx:${Math.round(Math.cos(angle)*reach)}px;--dy:${Math.round(Math.sin(angle)*reach*.6)}px;--turn:${Math.round(angle*180/Math.PI)%360}deg;--blade:${80+i%5*25}px"></i>`;}).join('');
 return `<section class="td-sequence" data-variant="${esc(variant)}" style="${teamStyle(t)};--td-cover-height:${Math.max(206,Number(s.branding.bugBottom)+200*bugRenderScale(s)+4)}px"><div class="td70-rails"><i></i><i></i><i></i></div><div class="td70-portrait ${variant==='player'&&p.photo?'td-has-photo':'td-logo-only'}">${variant==='player'?(p.photo?portrait(p):''):variant==='team'?logo(t):''}</div><h1 class="td70-title" aria-label="TOUCHDOWN">${[...'TOUCHDOWN'].map((letter,i)=>`<span aria-hidden="true" style="--i:${i}">${letter}</span>`).join('')}</h1>${variant==='generic'?'':`<div class="td70-name">${variant==='player'?`<b>${esc(p.number)}</b><div class="td70-identity"><small>${esc(p.position||'')}</small><strong>${esc(p.name)}</strong></div>`:`<strong>${esc(t.shortName||t.name)}</strong>`}</div>`}<div class="td70-burst" aria-hidden="true">${fragments}</div><svg class="td70-electric" viewBox="0 0 920 480" aria-hidden="true"><path d="M0 83L55 91 76 73 105 96 125 90 137 134 169 129 193 150 214 135 260 163 275 156 302 194 285 207 315 246 352 235 370 280 397 273 432 318 416 328 470 377M137 134L128 159 155 185M302 194L328 180 357 201M370 280L339 298 359 330"/></svg></section>`;
}
function timeoutCopy234(s,side,number=0,override=''){
 const value=Number(s.game.timeouts?.[side]),remaining=Number.isFinite(value)?Math.max(0,Math.min(3,Math.trunc(value))):3;
 const explicit=Number(number),ordinal=[1,2,3].includes(explicit)?explicit:Math.max(1,3-remaining);
 return {label:['','1ST','2ND','3RD'][ordinal]+' TIMEOUT',detail:String(override||'').trim()||(remaining===0?'NO TIMEOUTS REMAINING':remaining+' TIMEOUT'+(remaining===1?'':'S')+' REMAINING')};
}
function timeoutLabel237(label){return `<b>${esc(label.split(' ')[0])}</b> <span>TIMEOUT</span>`;}
function timeoutTail234(detail){return `<div class="timeout-tail-window237"><div class="timeout-tail234"><span>${esc(detail)}</span></div></div>`;}
function timeoutExit237(source,target=source,motion='auto'){
 if(!target)return;
 const upper=source.querySelector('.situation-reveal,.timeout-notice'),upperTarget=target.querySelector('.situation-reveal,.timeout-notice');
 if(upper&&upperTarget){const style=getComputedStyle(upper),pose={transform:style.transform,opacity:style.opacity};upperTarget.style.animation='none';upperTarget.animate([pose,motion==='fade'?{...pose,opacity:0}:{...pose,transform:'translateY(calc(100% + 5px))'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:180,easing:'ease-in',fill:'both'});}
 const from=source.querySelector('.timeout-tail234'),tail=target.querySelector('.timeout-tail234');if(!from||!tail)return;
 const style=getComputedStyle(from),pose={transform:style.transform,opacity:style.opacity};
 for(const animation of tail.getAnimations())animation.cancel();tail.style.animation='none';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,home=target.classList.contains('dock-home');
 tail.animate([pose,motion==='fade'?{...pose,opacity:0}:{...pose,transform:`translateX(${home?'-':''}100%)`}],{duration:reduced?0:motion==='fade'?160:320,easing:'ease-in',fill:'both'});
}
export function syncTimeoutNotice237(root,s,{preview=false,visible=true,cue=s.program.graphic}={}){
 root._timeoutState237=s;root._timeoutPreview237=preview;
 const notice=s.program.timeoutNotice,manual=cue?.type==='event'&&cue.event==='TIMEOUT';
 const key=notice?notice.team+':'+notice.until:'';
 const motion=selectedGraphicMotion(s,{type:'event',team:notice?.team||'away'});
 let dock=root.querySelector('.timeout-anchor');
 const remove=el=>{clearTimeout(el._timeoutExpiry237);clearTimeout(el._timeoutRetire237);clearTimeout(el._timeoutTail237);el.remove();};
 const retire=el=>{
  if(el.classList.contains('out'))return;
  clearTimeout(el._timeoutExpiry237);el.dataset.motion=motion;timeoutExit237(el,el,motion);el.classList.add('out');
  el._timeoutRetire237=setTimeout(()=>{remove(el);if(root.isConnected)renderGraphics(root,root._timeoutState237,root._timeoutPreview237);},350);
 };
 // A manually taken timeout already owns both the upper label and side count.
 if(preview||manual){if(manual&&!preview)root._manualTimeout237=key;if(dock)remove(dock);return;}
 // Taking that manual pair Out must not bring the same automatic notice back underneath it.
 if(!visible||!notice||root._manualTimeout237===key||!s.teams[notice.team]||!(Number(notice.until)*1000>Date.now())){if(dock)retire(dock);return;}
 if(dock&&dock.dataset.notice!==key){remove(dock);dock=null;}
 if(!dock){
  dock=document.createElement('div');dock.className='timeout-anchor dock-'+notice.team;dock.dataset.notice=key;
  const copy=timeoutCopy234(s,notice.team);
  dock.innerHTML=`<div class="timeout-notice"><div><strong>${timeoutLabel237(copy.label)}</strong></div></div>${timeoutTail234(copy.detail)}`;
  const elapsed=Math.max(0,Date.now()-(Number(notice.until)-8.5)*1000);dock.style.setProperty('--timeout-elapsed237',-elapsed+'ms');
  dock._timeoutTail237=setTimeout(()=>dock.querySelector('.timeout-tail-window237')?.setAttribute('data-finished','true'),Math.max(0,3350-elapsed));
  root.append(dock);
 }
 // Preserve the original schedule across live branding updates and interrupted OUT.
 clearTimeout(dock._timeoutRetire237);
 if(dock.classList.contains('out')){for(const el of dock.querySelectorAll('.timeout-tail234,.timeout-notice')){el.style.removeProperty('animation');for(const a of el.getAnimations())a.cancel();}dock.style.setProperty('--timeout-elapsed237',-Math.max(0,Date.now()-(Number(notice.until)-8.5)*1000)+'ms');dock.classList.remove('out');}
 dock.dataset.motion=motion;dock.style.setProperty('--team',s.teams[notice.team].color);dock.style.setProperty('--secondary',s.teams[notice.team].secondary);dock.style.bottom=s.branding.bugBottom+'px';dock.style.setProperty('--bug-scale',bugRenderScale(s));
 const copy=timeoutCopy234(s,notice.team);
 const title=dock.querySelector('.timeout-notice strong');if(title.textContent!==copy.label)title.innerHTML=timeoutLabel237(copy.label);
 dock.querySelector('.timeout-tail234>span').textContent=copy.detail;
 clearTimeout(dock._timeoutExpiry237);
 const current=dock;dock._timeoutExpiry237=setTimeout(()=>{if(current.isConnected)retire(current);},Math.max(0,Number(notice.until)*1000-Date.now()));
}
function event(s,c){const t=s.teams[c.team||'away'],p=player(t,c.penaltyPlayer||c.playerId),variant=c.flagVariant||'team';
if(c.event==='FLAG')return `<section class="situation-group"><div class="situation-anchor dock-${esc(c.team||'away')} penalty-panel ${variant==='player'?'with-player':''}" style="${teamStyle(t)};bottom:${s.branding.bugBottom}px;--dock-scale:${bugRenderScale(s)}"><div class="situation-reveal"><h1>${esc(c.penaltyType==='CUSTOM'?c.penaltyDetail:c.penaltyType||'FLAG')}</h1>${variant==='player'?`<p><b>#${esc(p.number)}</b> ${esc(p.name)}</p>`:c.penaltyDetail&&c.penaltyType!=='CUSTOM'?`<p>${esc(c.penaltyDetail)}</p>`:''}</div></div></section>`;
if(c.event==='TOUCHDOWN')return touchdown(s,c,t,p,variant);
const timeout=c.event==='TIMEOUT'?timeoutCopy234(s,c.team||'away',c.timeoutNumber,c.subtitle):null,label=timeout?.label||c.event;
return `<section class="situation-group"><div class="situation-anchor dock-${esc(c.team||'away')} attempt-tag alert-tab ${timeout?'timeout-alert234':''} ${c.event==='UNDER REVIEW'?'review-tab':''}" style="${teamStyle(t)};bottom:${s.branding.bugBottom}px;--dock-scale:${bugRenderScale(s)}"><div class="situation-reveal"><h1>${timeout?timeoutLabel237(label):esc(label)}</h1>${!timeout&&c.subtitle?`<p>${esc(c.subtitle)}</p>`:''}</div>${timeout?timeoutTail234(timeout.detail):''}</div></section>`;}

function upcoming(s,c){return `<section class="full-graphic upcoming">${panelHeader(s,'COMING UP NEXT',s.branding.competition)}<div class="upcoming-content"><h2>${esc(c.nextAway)}</h2><span>VS</span><h2>${esc(c.nextHome)}</h2><p>${esc(c.nextTime)}</p></div>${footer(s)}</section>`;}
function networkMark(s){return s.branding.networkLogo?`<img src="${esc(s.branding.networkLogo)}" alt="${esc(s.branding.network)}">`:`<span>${esc(s.branding.network)}</span>`;}
export function matchupVenue(s,c){return {stadium:(!c.title||c.title==='FRIDAY NIGHT FOOTBALL'?s.branding.venue:c.title)||'',location:(!c.subtitle||/^Live from /i.test(c.subtitle)?[s.branding.city,s.branding.stateAbbr].filter(Boolean).join(', '):c.subtitle)};}
function openingIntro(s,c){const v=matchupVenue(s,c);return `<section class="opening-intro">${s.branding.introLogo?`<div class="intro-custom-mark"><img src="${esc(s.branding.introLogo)}" alt="Opening intro logo"></div>`:''}<svg class="intro-trace ${s.branding.introLogo?'custom-mark-active':''}" viewBox="0 0 800 360" aria-hidden="true"><path d="M235 340L185 265L198 198L222 163L218 118Q251 32 386 26Q522 29 560 115L571 174L540 199L554 246L514 297L462 318L437 349H310L286 318Z"/><path d="M183 202H573M208 228H550M240 259H533"/><g><path d="M80 179L66 194L80 209M108 179L94 194L108 209M136 179L122 194L136 209M664 179L678 194L664 209M692 179L706 194L692 209M720 179L734 194L720 209"/></g></svg><div class="intro-wings">${['away','home'].map(side=>`<div class="intro-fin ${side}" style="${teamStyle(s.teams[side])}"><div class="intro-side-solid"><div class="intro-solid-face"></div><div class="intro-solid-accent"></div><svg class="intro-solid-bevel" viewBox="0 0 460 470" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="intro-edge-metal137" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#090d10"/><stop offset=".22" stop-color="#576168"/><stop offset=".4" stop-color="#182126"/><stop offset=".76" stop-color="#080e12"/><stop offset="1" stop-color="#020508"/></linearGradient></defs><path fill="#020507" d="M0 0L26 10L179 236L318 470H280L148 251Z"/><path fill="url(#intro-edge-metal137)" d="M0 0L18 6L168 244L304 470H281L149 251Z"/><path fill="#738088" opacity=".7" d="M0 0L6 2L158 247L292 470H287L153 250Z"/><path fill="#020609" d="M139 112H312L460 353V385L294 138H155Z"/><path fill="#344149" d="M139 112H312L319 124H149Z"/><path fill="#8d979a" opacity=".5" d="M140 112H312L314 116H144Z"/><path fill="#081015" d="M309 122L460 362V377L300 132Z"/><path d="M12 14L164 247L297 468" stroke="var(--secondary)" stroke-width="3" stroke-dasharray="2 8" opacity=".85" fill="none"/><path fill="#fff" opacity=".06" d="M25 24L147 230L134 245L0 20V5Z"/></svg></div></div>`).join('')}</div><div class="intro-band"><svg class="intro-exit-etch" viewBox="0 0 800 250" preserveAspectRatio="none" aria-hidden="true"><path d="M330 0V226L400 249L470 226V0M365 94L400 108L435 94V120L400 134L365 120Z"/></svg>${['away','home'].map(side=>{const t=s.teams[side],city=t.name.endsWith(t.shortName)?t.name.slice(0,-t.shortName.length).trim():t.abbr;return `<div class="intro-half ${side}" style="${teamStyle(t)}"><div class="intro-logo">${logo({...t,logo:t.heroLogo||t.logo})}</div><div class="intro-copy"><span>${esc(city)}</span><strong data-word="${esc(t.shortName||t.name)}"><span>${esc(t.shortName||t.name)}</span></strong><b>${esc(t.record)}</b></div></div>`}).join('')}</div><div class="intro-network">${networkMark(s)}</div><div class="intro-location">${esc(v.stadium)}${v.location?' - '+esc(v.location):''}</div></section>`;}
function resultBanner(s,c){const final=c.type==='final',isBreak=c.type==='break',showScores=final||isBreak,venue=matchupVenue(s,c);return `<section class="result-banner ${showScores?'final-banner':'venue-banner'} ${isBreak?'break-banner':''}" style="--away-color:${esc(s.teams.away.color)};--home-color:${esc(s.teams.home.color)}"><div class="result-metal"><div class="result-surface"></div></div><div class="result-badge">${networkMark(s)}</div>${['away','home'].map(side=>{const t=s.teams[side];return `<div class="result-team ${side}" style="${teamStyle(t)}"><div class="result-logo">${logo({...t,logo:t.heroLogo||t.logo})}</div><div class="result-name">${esc(showScores?(t.shortName||t.name):(t.name.endsWith(t.shortName)?t.name.slice(0,-t.shortName.length).trim():t.name))}</div>${isBreak?`<span class="break-record">${esc(t.record||'')}</span>`:''}</div>`}).join('')}<div class="result-center">${showScores?`<div class="result-scores"><b>${s.game.scores.away}</b><i></i><b>${s.game.scores.home}</b></div>`:`<div class="result-venue">${esc(s.teams.away.shortName)} vs ${esc(s.teams.home.shortName)}</div>`}<div class="result-status">${isBreak?breakClock(s):esc(final?gameStatusText({...s.game,bottomStatus:'FINAL'}):venue.stadium+(venue.location?' - '+venue.location:''))}</div></div></section>`;}
function announcers(s,c){
 const count=[2,3,4].includes(Number(c.announcerCount))?Number(c.announcerCount):2,roles=c.announcerStyle==='roles';
 const slots=count===3?[['leftName','leftRole'],['centerName','centerRole'],['rightName','rightRole']]:count===4?[['leftName','leftRole'],['rightName','rightRole'],['reporterName','reporterRole'],['staffName','staffRole']]:[['leftName','leftRole'],['rightName','rightRole']];
 const people=slots.map(([name,role],i)=>{const crew=s.branding.crew?.[{leftName:0,rightName:1,centerName:2,reporterName:2,staffName:3}[name]]||{},full=String(c[name]||crew.name||'').trim(),parts=full.split(/\s+/),first=parts.length>1?parts.shift():'',last=parts.join(' ');return `<div class="announcer-person"><h1>${roles?esc(full):`<small>${esc(first)}</small><strong>${esc(last)}</strong>`}</h1>${roles?`<p>${esc(c[role]||crew.role||'')}</p>`:''}</div>`;}).join('');
 return `<section class="announcer announcer234 ${roles?'announcer234-roles':''}" style="--crew-count:${count}"><div class="announcer234-body"><div class="announcer234-face"></div><div class="announcer234-names">${people}</div><div class="announcer234-rails" aria-hidden="true"></div></div><div class="announcer234-bottom-rails" aria-hidden="true"><i class="announcer234-rail-left"></i><i class="announcer234-rail-right"></i></div>${c.announcerBadge==='none'?'':`<div class="announcer234-badge">${networkMark(s)}</div>`}</section>`;
}
function sponsor(s,c){const b=s.branding;return `<section class="sponsor-promo" style="--sponsor:${esc(b.sponsorColor||'#101349')}"><div class="sponsor-panel"><div class="sponsor-brand">${b.sponsorLogo?`<img src="${esc(b.sponsorLogo)}" alt="${esc(b.sponsorName)}">`:`<strong>${esc(b.sponsorName||'YOUR SPONSOR')}</strong>`}</div><h1>${esc(c.sponsorTitle||'POSTGAME')}</h1><p>${esc(c.sponsorSubtitle||'')}</p><div class="sponsor-next">▸ ${esc(c.sponsorNext||'COMING UP NEXT')}</div></div></section>`;}
function qbPassingStats(c){const values=[['COMP/ATT',Number(c.qbAtt)>0?`${Number(c.qbComp)||0}/${Number(c.qbAtt)}`:null],['YDS',Number(c.qbYards)||null],['TD',Number(c.qbTD)||null],['INT',Number(c.qbINT)||null]];return values.filter(([,v])=>v!==null);}
function sidePlayerStats(c){return [[c.sideStatsLayout?.startsWith('receiving')?'REC':'RUSH',Number(c.sideCount)||null],['YDS',Number(c.sideYards)||null],['TD',Number(c.sideTD)||null]].filter(([,v])=>v!==null);}
export function qbLiveStats(c){const layout=c.sideStatsLayout||'qb';return [...(layout==='qb'||layout.endsWith('-qb')?qbPassingStats(c):[]),...(layout!=='qb'?sidePlayerStats(c):[])];}

export function qbShortName(name){const parts=String(name||'').trim().split(/\s+/);return parts.length>1?parts[0][0]+'. '+parts.slice(1).join(' '):parts[0];}
function qbLive(s,c){const side=c.team||'away',team=s.teams[side],layout=c.sideStatsLayout||'qb',rows=[];if(layout!=='qb'){const stats=sidePlayerStats(c);if(stats.length)rows.push({p:player(team,c.sidePlayerId),stats});}if(layout==='qb'||layout.endsWith('-qb')){const stats=qbPassingStats(c);if(stats.length)rows.push({p:player(team,s.lineups[side].quarterback),stats});}return `<div class="qb-live-anchor dock-${esc(side)}" style="${teamStyle(team)};bottom:${s.branding.bugBottom}px;--bug-scale:${bugRenderScale(s)}" data-motion="${esc(c.transition||'auto')}"><div class="qb-live-bar side-stat-stack" style="--side-rows:${rows.length}">${rows.map(row=>`<div class="side-stat-row"><div class="qb-live-content"><div class="side-stat-copy"><strong class="qb-live-name">${esc(qbShortName(row.p.name))}</strong><div class="qb-live-values">${row.stats.map(([label,value])=>`<span><b>${esc(value)}</b>${label==='COMP/ATT'?'':`<small>${label}</small>`}</span>`).join('')}</div></div></div></div>`).join('')}</div></div>`;}


function situation(s,c){const kind=c.situationKind||'fieldgoal',side=c.team||'away',other=side==='away'?'home':'away';const anchor=(team,body,variant)=>`<div class="situation-anchor dock-${team} ${variant}" style="${teamStyle(s.teams[team])};bottom:${s.branding.bugBottom}px;--dock-scale:${bugRenderScale(s)}"><div class="situation-reveal">${body}</div></div>`;let panels='';if(kind==='punt'){for(const team of ['away','home']){const punting=team===side,t=s.teams[team],id=punting?(c.leftName||s.lineups[team].specialTeams?.punter):(c.rightName||s.lineups[team].specialTeams?.puntReturner),p=t.roster.find(x=>x.id===id)||t.roster.find(x=>x.position===(punting?'P':'WR'))||{name:'',number:'',position:''};panels+=anchor(team,`<h1><small>${esc(p.number)} ${esc(p.position)}</small> ${esc(p.name)}</h1><p>${esc(t.shortName||t.abbr)} ${punting?'PUNTER':'RETURNER'}</p>`,'punt-panel');}}else if(kind==='fieldgoal'){const distance=Number(c.attemptDistance)||parseInt(c.situationDetail)||0;panels=anchor(side,`<h1>${distance?`<b>${distance}</b> YD `:''}ATTEMPT</h1>`,'attempt-tag');}else if(kind==='kicker'){const t=s.teams[side],k=t.roster.find(x=>x.id===(c.kickerId||s.lineups[side].specialTeams?.kicker));panels=anchor(side,`${k?.photo?`<div class="kicker-photo">${portrait(k)}</div>`:''}<div class="kicker-context">${esc(c.kickerContext||'THIS SEASON')}</div><h1><small>${esc(k?.number||'')} K</small> ${esc(k?.name||'SELECT KICKER')}</h1><p><b>${Number(c.kickerMade)||0}/${Number(c.kickerAttempts)||0}</b><span>FGs</span><b>${Number(c.kickerLong)||0}</b><span>LONG</span></p>`,'kicker-panel');}else{const attempts=Number(c.attempts)||0,made=Number(c.conversions)||0,distances=Array.isArray(c.conversionDistances)?c.conversionDistances:[],avg=distances.length?(distances.reduce((sum,d)=>sum+Number(d),0)/distances.length).toFixed(1):'—';const layout=c.conversionLayout||'count';panels=anchor(side,`<h1>${kind==='fourth'?'4TH':'3RD'} DOWN CONVERSIONS</h1><p class="conversion-layout-${esc(layout)}">${layout==='percentage'?`<b>${attempts?'%'+(made/attempts*100).toFixed(1):'%0.0'}</b><span>${esc(c.situationDetail)}</span>`:layout==='count'?`<b class="conversion-made">${made} <small>FOR</small> ${attempts}</b><span>AVG YDS TO GO <strong>${avg}</strong></span>`:`<b>${attempts?'%'+(made/attempts*100).toFixed(1):'%0.0'}</b><span class="conversion-count">${made}/${attempts}<small>MADE/ATT</small></span><span class="conversion-average">${avg}<small>AVG TO GO</small></span>`}</p>`,'conversion-panel');}return `<section class="situation-group">${panels}</section>`;}

function scoringDrive(s,c){const t=s.teams[c.team||'away'];return `<section class="drive-card" style="${teamStyle(t)}"><div class="drive-surface"><header><div class="drive-logo">${logo(t)}</div><h1>SCORING DRIVE</h1></header><div class="drive-body"><p>${Number(c.drivePlays)||0} PLAYS, ${Number(c.driveYards)||0} YDS, ${esc(c.driveTime||'0:00')}</p><strong>${esc(c.driveResult||'SCORING PLAY')}</strong>${c.driveNote?`<small>▸ ${esc(c.driveNote)}</small>`:''}</div></div></section>`;}
function breakClock(s){const status=gameStatusText(s.game);return status?esc(status):`${esc(s.game.quarter==='OT'?(Number(s.game.overtimePeriod)>1?'OT/'+s.game.overtimePeriod:'OT'):s.game.quarter+' QTR')} <span data-game-clock>${clockText(s.game.clock)}</span>`;}
function commercial(s,c){const mode=c.breakLayout||'small';if(mode==='stinger')return broadcastTransition(s,{...c,transitionStyle:'network'});if(mode==='small')return `<section class="commercial-mini"><div class="mini-content"><header>${networkMark(s)}${s.branding.sponsorLogo?`<img class="mini-sponsor" src="${esc(s.branding.sponsorLogo)}" alt="${esc(s.branding.sponsorName||'Sponsor')}">`:''}</header>${['away','home'].map(side=>`<div class="mini-team" style="${teamStyle(s.teams[side])}"><div>${logo(s.teams[side])}</div><b>${s.game.scores[side]}</b></div>`).join('')}<footer>${breakClock(s)}</footer></div><div class="mini-intro" aria-hidden="true"><div class="mini-badge">${secondaryMark(s)}</div></div></section>`;return resultBanner(s,c);}
function secondaryMark(s){const src=s.branding.secondaryLogo||s.branding.networkLogo;return src?`<img class="secondary-mark" src="${esc(src)}" alt="Broadcast logo">`:networkMark(s);}
function referee(s,c){const parts=String(c.refereeExperience||s.branding.refereeExperience||'').trim().split(/\s+/),first=parts.shift()||'',ordinal=/^(\d+)(ST|ND|RD|TH)?$/i.exec(first);return `<section class="referee-card bevel-card"><div class="referee-shell"><div class="referee-face"></div><div class="referee-rails"></div></div><div class="referee-copy"><h1>${esc(c.refereeName||s.branding.refereeName||'')}</h1><p>${esc(c.refereeRole||s.branding.refereeRole||'REFEREE')}${first?` - ${ordinal?`<em>${esc(ordinal[1])}<small>${esc(ordinal[2]||'')}</small></em>`:esc(first)} ${esc(parts.join(' '))}`:''}</p></div><div class="referee-mark"><img class="secondary-mark" src="./assets/league/nfl.png" alt="NFL"></div></section>`;}


function standings(s,c){const division=c.divisionId||c.divisionTitle||'NFC EAST',conference=division.startsWith('AFC')?'AFC':'NFC';return `<section class="standings-card conference-${conference.toLowerCase()}"><div class="standings-face"><header><h1>${esc(division)}</h1></header><div class="division-records">${(c.standingsRows||[]).slice(0,4).map(r=>`<div><b>${esc(r.name)}</b><strong>${Number(r.wins)||0}-${Number(r.losses)||0}${Number(r.ties)?'-'+Number(r.ties):''}</strong></div>`).join('')}</div></div><img class="conference-logo" src="./assets/league/${conference.toLowerCase()}.png" alt="${conference}"><div class="standings-rail"></div></section>`;}

function broadcastTransition(s,c){if(c.transitionStyle==='conference')return conferenceTransition(s);c={...c,transitionDuration:1.2};if(['teamwall','networkwall','pattern'].includes(c.transitionStyle))return studioTransition(s,c);if(c.transitionStyle==='matchup')return `<section class="two-team-bumper" data-out-motion="${selectedGraphicMotion(s,c)}" style="--bumper-time:${Math.max(1.2,Math.min(15,Number(c.transitionDuration)||1.2))}s"><div class="bumper-panels">${['away','home'].map(side=>`<div class="bumper-team ${side}" style="${teamStyle(s.teams[side])}"><div class="bumper-folds" aria-hidden="true">${[0,1].map(()=>`<div class="bumper-fold">${Array.from({length:12},(_,i)=>`<i style="--row:${i}"></i>`).join('')}</div>`).join('')}</div><div class="bumper-logo">${logo(s.teams[side])}</div><div class="bumper-edge" aria-hidden="true"></div></div>`).join('')}<div class="bumper-versus"><span>‹</span><b>VS</b><span>›</span></div></div></section>`;const t=s.teams[c.team||'away'],style=c.transitionStyle||'team',staff=(t.staff||[]).find(p=>p.id===c.staffId)||(t.staff||[]).find(p=>p.name.toLowerCase()===String(c.transitionPerson||t.coach||'').toLowerCase()),role=staff?.role||(/^COACHING STAFF$/i.test(c.transitionDetail||'')?'':c.transitionDetail)||c.staffRole||'HEAD COACH';return `<section class="broadcast-transition transition-${esc(style)}" style="${teamStyle(t)}"><div class="transition-shutter"></div><div class="transition-emblem">${style==='network'?secondaryMark(s):logo(t)}</div>${style==='person'?`<div class="transition-person"><small>${esc(c.transitionTitle||t.name)}</small><h1>${esc(staff?.name||c.transitionPerson||t.coach)}</h1><p>${esc(role)}</p></div>`:''}</section>`;}
const suppressBug=['inspirechange','sponsorpick','teamrecord','seasonwall',...Object.keys(extraNames),'splitview','crewfour','playertease','serieshistory','talent','storytease','lowerthird','breaking','pregameplayer','intro','referee','standings','transition','scoringdrive','matchup','offense','defense','teamstats','roster','period','final','announcers','sponsor','weather','reporter','quarterback','player','stats','break'];
const teamMotionTypes=new Set(['transition','scoringdrive','offense','defense','quarterback','qbstats','player','stats','coach','roster','event','lowerthird','situation']);
function motionKey(c){if(c.type==='transition'){const style=c.transitionStyle||'team';return 'transition:'+style+(['team','person','teamwall','pattern'].includes(style)?':'+(c.team||'away'):'');}return c.type+(teamMotionTypes.has(c.type)?':'+(c.team||'away'):'');}
export function selectedGraphicMotion(s,c){
 const key=motionKey(c),selected=s.preview;
 const saved=selected&&motionKey(selected)===key?selected:s.program.cueLibrary?.[key];
 const motion=saved?.outTransition||saved?.transition||c.outTransition||c.transition;return motion==='fade'?'fade':c.type==='transition'&&['pattern','teamwall','networkwall'].includes(motion)?motion:'auto';
}
function canUpdateLineupInPlace248(layer,c,previousType){
 if(!['offense','defense'].includes(c.type)||previousType!==c.type||layer.dataset.team!==c.team||!layer.firstElementChild)return false;
 const handoff=layer._handoffMotion232;
 if(handoff&&!['finished','idle'].includes(handoff.playState))return false;
 // Removing animate-in while rails are still entering exposes their held pose.
 // Let the normal interruption path handle a new take until that IN settles.
 return !layer.classList.contains('animate-in')||!hasUnfinishedGraphicMotion233(layer);
}
export function renderGraphics(root,s,preview=false){
root.classList.toggle('is-preview',preview);const c=preview?s.preview:s.program.graphic;let graphic=campaignGraphic(s,c)||graphic219(s,c)||extraGraphic(s,c);if(c.type==='splitview')graphic=splitGraphic(s,c);if(c.type==='crewfour')graphic=crewLowerThird(s,c);if(c.type==='playertease')graphic=playerTeaser(s,c);if(c.type==='serieshistory')graphic=seriesHistory(s,c);if(c.type==='talent')graphic=talentCredentials(s,c);if(c.type==='storytease')graphic=storyTeaser(s,c);if(c.type==='breaking')graphic=newsGraphic(s,c);if(c.type==='pregameplayer')graphic=pregamePlayer(s,c);if(preview&&c.type==='countdown')graphic=countdownMarkup(s,c);if(c.type==='intro')graphic=openingIntro(s,c);if(c.type==='referee')graphic=referee(s,c);if(c.type==='standings')graphic=standings(s,c);if(c.type==='transition')graphic=broadcastTransition(s,['pattern','teamwall','networkwall'].includes(c.transition)?{...c,transitionStyle:c.transition}:c);if(c.type==='period')graphic=matchup(s,c);if(['matchup','final'].includes(c.type))graphic=resultBanner(s,c);if(c.type==='announcers')graphic=announcers(s,c);if(c.type==='sponsor')graphic=sponsor(s,c);if(['offense','defense'].includes(c.type))graphic=lineup(s,c);if(c.type==='quarterback')graphic=quarterback(s,c);if(c.type==='weather')graphic=weather(s,c);if(c.type==='scoringdrive')graphic=scoringDrive(s,c);if(c.type==='reporter')graphic=reporter(s,c);if(c.type==='player')graphic=playerSpotlight(s,c);if(c.type==='stats')graphic=playerStatistics(s,c);if(c.type==='coach')graphic=coachDock(s,c);if(c.type==='situation')graphic=situation(s,c);if(c.type==='break')graphic=commercial(s,c);if(c.type==='lowerthird')graphic=lower(s,c);if(c.type==='teamstats')graphic=compare(s,c);if(c.type==='roster')graphic=rosterGraphic(s,c);if(c.type==='event')graphic=event(s,c);
const hidesBug=(suppressBug.includes(c.type)&&!(c.type==='transition'&&c.transitionStyle==='matchup'))||(c.type==='coach'&&c.coachLayout==='ribbon');
const animateKey=preview?`preview-${c.type}`:`${s.program.takeId}`;
const animate=root.dataset.key!==animateKey;root.dataset.key=animateKey;root.style.setProperty('--network-badge-scale',s.branding.networkBadgeScale||1.25);root.style.setProperty('--accent',s.branding.accent);root.style.setProperty('--away-color',s.teams.away.color);root.style.setProperty('--home-color',s.teams.home.color);
if(animate)clearTransitionCover233(root);
let layer=root.querySelector('.graphics-layer:not(.leaving):not(.transition-cover):not(.transition-covered)');
if(!layer){layer=document.createElement('div');layer.className='graphics-layer';root.append(layer);}
const bugMotion=selectedGraphicMotion(s,{type:'scorebug',transition:root.querySelector('.bug-wrap')?.dataset.motion});
const previousType=layer.dataset.type||'none';
const previousHidesBug=suppressBug.includes(previousType)||(previousType==='coach'&&layer.dataset.coachLayout==='ribbon');
const sameLineup=canUpdateLineupInPlace248(layer,c,previousType);
if(layer.dataset.html!==graphic||animate){
 // A queued card has not reached air, so clearing it must not clone a visible OUT.
 const waitingForHandoff=!!layer._handoffMotion232&&layer._handoffMotion232.playState!=='finished';
 if(animate)cancelGraphicHandoff(layer);
 if(sameLineup){
  const template=document.createElement('template');template.innerHTML=graphic;
  const face=layer.querySelector('.lineup-ribbon-face');
  const changed=layer.dataset.lineupGroup!==String(c.lineupGroup||0)||layer.dataset.lineupPhase!==(c.lineupPhase||'title');
  clearTimeout(layer._lineupUpdateTimer);face.querySelectorAll('.lineup-outgoing,.lineup-update-wipe').forEach(el=>el.remove());
  for(const a of face.getAnimations({subtree:true}))a.cancel();
  const oldContent=face.firstElementChild.cloneNode(true);
  layer.className='graphics-layer';morph(layer.firstElementChild,template.content.firstElementChild);
  animateLineupUpdate(layer,oldContent,c,changed);
 }else{
  if(animate&&!waitingForHandoff&&layer.children.length&&layer.dataset.motion!=='cut'){
   // Keep split media in its existing DOM: cloning resets video and iframe state.
   const outgoing=layer.dataset.type==='splitview'?layer:layer.cloneNode(true);
   if(!layer.querySelector('.timeout-alert234')&&hasUnfinishedGraphicMotion233(layer))retireInterruptedGraphic233(root,layer,outgoing);
   else{const motion=selectedGraphicMotion(s,{type:layer.dataset.type,team:layer.dataset.team,transitionStyle:layer.dataset.transitionStyle,transition:layer.dataset.motion,outTransition:layer.dataset.outMotion});if((motion==='fade'&&!layer.querySelector('.timeout-alert234'))||layer.querySelector('.commercial-mini'))freezeGraphicFrame(layer,outgoing,false);outgoing.className='graphics-layer leaving';outgoing.dataset.motion=['pattern','teamwall','networkwall'].includes(motion)?'auto':motion;const customExit=layer.dataset.type==='transition'&&['pattern','teamwall','networkwall'].includes(motion),differentExit=customExit&&motion!==layer.dataset.renderedStyle;if(customExit&&!differentExit)outgoing.innerHTML=studioTransition(s,{team:layer.dataset.team||'away',transitionStyle:motion});if(differentExit)startTransitionCover233(root,layer,outgoing,studioTransition(s,{team:layer.dataset.team||'away',transitionStyle:motion}));else if(outgoing.parentElement!==root)root.append(outgoing);if(motion!=='fade'&&outgoing.querySelector('.commercial-mini')){const mini=outgoing.querySelector('.commercial-mini'),from=mini.style.transform;mini.style.removeProperty('transform');mini.style.setProperty('animation','none','important');mini.animate([{transform:from},{transform:'scale(1,.018)',offset:.75},{transform:'scale(.08,.012)'}],{duration:380,easing:'ease-in',fill:'both'});}if(!differentExit){const timeout=layer.querySelector('.timeout-alert234');if(timeout)timeoutExit237(timeout,outgoing.querySelector('.timeout-alert234'),motion);retireGraphic(outgoing);}}
   if(outgoing===layer){layer=document.createElement('div');layer.className='graphics-layer';root.append(layer);}
  }
  if(!animate&&previousType===c.type&&layer.firstElementChild&&graphic){const template=document.createElement('template');template.innerHTML=graphic;morph(layer.firstElementChild,template.content.firstElementChild);}else{if(animate){layer.className='graphics-layer';void layer.offsetWidth;}layer.className=`graphics-layer ${animate?'animate-in':''}`;layer.innerHTML=graphic;}
 }
 layer.dataset.lineupGroup=String(c.lineupGroup||0);layer.dataset.lineupPhase=c.lineupPhase||'title';layer.dataset.motion=c.type==='matchup'?'fade':['pattern','teamwall','networkwall'].includes(c.transition)?'auto':c.transition||'auto';layer.dataset.transitionStyle=c.transitionStyle||'';layer.dataset.renderedStyle=['pattern','teamwall','networkwall'].includes(c.transition)?c.transition:c.transitionStyle||'';layer.dataset.outMotion=c.outTransition||layer.dataset.motion;layer.dataset.html=graphic;layer.dataset.type=c.type;layer.dataset.team=c.team||'';layer.dataset.coachLayout=c.coachLayout||'dock';
 // Align timed bumpers to the server deadline so polling cannot cut off the exit.
 if(!preview&&c.type==='transition'&&c.transitionStyle==='matchup'&&s.program.timedGraphic){
  const duration=1.2;
  const elapsed=Math.max(0,Math.min(duration,(s.serverTime||Date.now()/1000)-(s.program.timedGraphic.until-duration)))*1000;
  for(const a of layer.getAnimations({subtree:true}))a.currentTime=elapsed;
 }
 // Timed bumpers already have a server deadline shorter than the scorebug OUT.
 if(!sameLineup&&animate&&hidesBug&&!(c.type==='transition'&&s.program.timedGraphic)&&root.querySelector('.bug-wrap'))delayGraphicMotion(layer,bugMotion==='fade'?180:1690);
}

const visible=(preview||s.program.bug||['coach','situation'].includes(c.type))&&!hidesBug;
let bug=root.querySelector('.bug-wrap');
if(visible){const template=document.createElement('template');template.innerHTML=scorebug(s);const next=template.content.firstElementChild;next.dataset.motion=c.type==='scorebug'?(c.transition||'auto'):(s.program.cueLibrary?.scorebug?.transition||bug?.dataset.motion||'auto');const replay=c.type==='scorebug'&&animate&&!preview;
 if(bug){
  if(bug.classList.contains('bug-exit'))cancelBugExit(bug);
  const returning=bug.classList.contains('bug-exit'),entering=bug.classList.contains('bug-enter'),resuming=bug.classList.contains('bug-return');
  if(replay){clearTimeout(bug._motionTimer);bug.classList.remove('bug-enter','bug-return','bug-exit');void bug.offsetWidth;next.classList.add('bug-enter');}else if(returning){clearTimeout(bug._motionTimer);next.classList.add(c.type==='scorebug'||root.dataset.bugRequested==='false'?'bug-enter':'bug-return');}else if(entering)next.classList.add('bug-enter');else if(resuming)next.classList.add('bug-return');
  for(const pop of bug.querySelectorAll(':scope > .score-add'))next.append(pop.cloneNode(true));
  // Preserve each side's running timeline during unrelated controller updates.
  for(const side of ['away','home']){const cell=bug.querySelector('[data-score-side='+side+']'),fresh=next.querySelector('[data-score-side='+side+']');if(cell?.dataset.scoreValue===fresh.dataset.scoreValue)fresh.replaceWith(cell.cloneNode(true));}
  const oldScores=Object.fromEntries(['away','home'].map(side=>[side,bug.querySelector('[data-score-side='+side+']')?.dataset.scoreValue]));const oldDown=bug.querySelector('.down-current').textContent,oldStatus=bug.querySelector('.game-status').textContent;const priorDown=bug.querySelector('.down');if(priorDown.classList.contains('rolling')){next.querySelector('.down').classList.add('rolling');next.querySelector('.down').dataset.previous=priorDown.dataset.previous;}morph(bug,next);
  const status=bug.querySelector('.game-status');if(oldStatus&&oldStatus!==status.textContent&&status.textContent&&!matchMedia('(prefers-reduced-motion: reduce)').matches)status.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
  const down=bug.querySelector('.down');if(oldDown!==down.querySelector('.down-current').textContent&&s.game.showDownDistance!==false&&s.game.showInfo!==false&&(!s.game.bottomStatus||s.game.bottomStatus==='LIVE')&&!returning&&!replay&&!matchMedia('(prefers-reduced-motion: reduce)').matches){clearTimeout(down._rollTimer);down.classList.remove('rolling');down.dataset.previous=oldDown;void down.offsetWidth;down.classList.add('rolling');down._rollTimer=setTimeout(()=>{down.classList.remove('rolling');delete down.dataset.previous;},380);}

  if(returning||replay)finishBugEntrance(bug);
  if(!entering&&!returning&&!replay&&!preview)for(const side of ['away','home']){const cell=bug.querySelector('[data-score-side='+side+']');if(oldScores[side]!==cell.dataset.scoreValue)animateScoreChange(cell,oldScores[side],cell.dataset.scoreValue);}

 }else{bug=next;const intro=c.type==='scorebug'||root.dataset.bugRequested==='false'||(!root.dataset.bugIntroduced&&!previousHidesBug);bug.classList.add(intro?'bug-enter':'bug-return');root.dataset.bugIntroduced='true';root.append(bug);finishBugEntrance(bug);if(previousHidesBug)delayGraphicMotion(bug,['offense','defense','announcers','player','stats','coach'].includes(previousType)?520:200);}
}else if(bug&&!bug.classList.contains('bug-exit')){animateScorebugOut(bug,bugMotion);}
root.dataset.bugRequested=String(s.program.bug);
const revealId=String(s.game.playClockRevealId||0),priorReveal=root.dataset.playClockReveal;
if(priorReveal!==undefined&&priorReveal!==revealId&&visible&&s.game.showPlayClock&&s.game.showInfo!==false&&(!s.game.bottomStatus||s.game.bottomStatus==='LIVE')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const clock=bug?.querySelector('[data-play-clock]');if(clock){clock._revealMotion?.cancel();clock._revealMotion=clock.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:240,easing:'cubic-bezier(.2,.7,.3,1)'});}
}
root.dataset.playClockReveal=revealId;

syncTimeoutNotice237(root,s,{preview,visible,cue:c});
const timeoutOwnsSide=!preview&&(root.querySelector('.timeout-anchor')||root.querySelector('.timeout-alert234'));
const qbCue=timeoutOwnsSide?null:preview?(c.type==='qbstats'?c:null):(s.program.qbStats?.visible?s.program.qbStats:null);
let qbDock=root.querySelector('.qb-live-anchor');
if(qbCue&&visible&&qbLiveStats(qbCue).length){const t=document.createElement('template');t.innerHTML=qbLive(s,qbCue);const nextDock=t.content.firstElementChild;if(qbDock){const reversing=qbDock.classList.contains('qb-live-out'),bar=qbDock.querySelector('.qb-live-bar'),from=reversing?{transform:getComputedStyle(bar).transform,opacity:getComputedStyle(bar).opacity}:null;clearTimeout(qbDock._exitTimer);if(reversing)qbDock._dockMotion?.cancel();morph(qbDock,nextDock);if(reversing)animateQBDock(qbDock,false,from);}else{qbDock=nextDock;root.append(qbDock);}}
else if(qbDock&&!qbDock.classList.contains('qb-live-out')){qbDock.dataset.motion=selectedGraphicMotion(s,{type:'qbstats',team:qbDock.classList.contains('dock-home')?'home':'away',transition:qbDock.dataset.motion});animateQBDock(qbDock,true);}


const fitSideStats=()=>root.querySelectorAll('.side-stat-copy').forEach(copy=>{copy.style.transform='none';copy.style.setProperty('--side-type-scale','1');const available=Math.max(1,copy.parentElement.clientWidth-12);copy.style.setProperty('--side-type-scale',String(Math.min(1,available/Math.max(1,copy.scrollWidth))));});
fitSideStats();document.fonts?.ready.then(fitSideStats);
// Measure the rendered face instead of clipping long names or italic overhangs.
if(['offense','defense'].includes(c.type)){
 const fit=()=>root.querySelectorAll('.lineup-copy').forEach(copy=>{
  copy.style.transform='none';
  const available=Math.max(1,copy.parentElement.clientWidth-12);
  copy.style.transform=`scaleX(${Math.min(1,available/Math.max(1,copy.scrollWidth))})`;
 });
 fit();document.fonts?.ready.then(fit);
}

highlightDescriptiveNumbers(layer);
applyCueHighlights(layer,c);
syncSplitMedia(root);syncKickoff(root,s,preview);updateKickoff(root);
fitQbPortrait246(layer);fitGraphicLabels(layer);fitAdditions219(layer);fitCampaign240(layer);
document.fonts?.ready.then(()=>{if(layer.isConnected){fitQbPortrait246(layer);fitGraphicLabels(layer);fitAdditions219(layer);fitCampaign240(layer);}});
for(const el of layer.querySelectorAll('.news-body p')){el.style.fontSize='43px';while(el.scrollHeight>el.clientHeight&&parseFloat(el.style.fontSize)>25)el.style.fontSize=(parseFloat(el.style.fontSize)-1)+'px';}
syncNetworkWatermark(root,s);
const fitIntro=()=>root.querySelectorAll(".intro-copy strong>span").forEach(el=>{el.style.transform="none";const width=el.getBoundingClientRect().width,available=el.parentElement.getBoundingClientRect().width;el.style.transform=`scaleX(${width?Math.min(1,available/width):1})`;});fitIntro();document.fonts?.ready.then(fitIntro);
renderBottomScores(root,s);

}
function highlightDescriptiveNumbers(layer){
 const pattern=/[+-]?\d[\d.,]*(?:(?:\/|:|-)\d+)*(?:(?:st|nd|rd|th)\b|[%°]|-[a-z]+)*/gi;
 for(const el of layer.querySelectorAll('.series192-copy p,.spotlight-detail,.spotlight-context,.staff-plate p,.transition-person p,.referee-copy p')){
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())if(!walker.currentNode.parentElement.closest('.descriptive-number'))nodes.push(walker.currentNode);
  for(const node of nodes){const text=node.textContent;pattern.lastIndex=0;const matches=[...text.matchAll(pattern)];if(!matches.length)continue;const frag=document.createDocumentFragment();let pos=0;for(const m of matches){frag.append(text.slice(pos,m.index));const mark=document.createElement('span');mark.className='descriptive-number';mark.textContent=m[0];frag.append(mark);pos=m.index+m[0].length;}frag.append(text.slice(pos));node.replaceWith(frag);}
 }
}
function fitQbPortrait246(layer){
 for(const card of layer.querySelectorAll('.qb-reference246')){
  const img=card.querySelector('.qb-cutout .portrait');
  if(!img){card.dataset.portraitLayout='fallback';continue;}
  const fit=()=>{if(img.naturalWidth&&img.naturalHeight)card.dataset.portraitLayout=img.naturalHeight/img.naturalWidth>=1.25?'full':'headshot';};
  fit();img.onload=fit;
 }
}
function fitGraphicLabels(layer){
 // Fit operator-entered names and alert labels without clipping their last letters.
 for(const el of layer.querySelectorAll('.announcer-person h1,.announcer-person p,.announcer-person small,.announcer-person strong,.news-art>b,.record219 h1,.record219 h2,.record219 dt,.record219 dd,.playerdock219-name,.playerdock219 p,.sponsorpick233 h1,.sponsorpick233 p,.sponsorpick233 footer,.sponsorpick233-name,.sponsorpick233-sponsor b,.extra194 h1,.extra194 h2,.extra194 p,.extra194 strong,.extra194-badge span,.pregame-player-copy h1,.pregame-player-copy p,.pregame-player-copy small,.pregame-player-copy footer,.roster-name strong,.crew192-names strong,.crew192-names small,.playertease192 h1,.series192-copy h1,.series192-copy p,.series192-team b,.talent190 h1,.talent190 p,.talent190 small,.story190-copy h1,.story190-copy p,.story190-outline,.qb-sidebar-name strong,.qb-sidebar-name small,.spotlight-context,.spotlight-stat-grid b,.spotlight-stat-grid span,.spotlight-stat-context,.venue-banner .result-venue,.venue-banner .result-status,.spotlight-copy h1,.spotlight-detail,.situation-reveal h1,.timeout-tail234>span,.staff-plate h1,.td70-name strong,.result-name,.referee-copy h1,.reporter-nameplate h1')){
  el.style.removeProperty('font-size');
  const style=getComputedStyle(el),size=parseFloat(style.fontSize),width=el.clientWidth;
  if(width>0&&el.scrollWidth>width+1){const padding=parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);el.style.fontSize=Math.max(size*.45,size*(width-padding)/Math.max(1,el.scrollWidth-padding))+'px';}
  if(el.matches('.reporter-nameplate h1')){for(let i=0;i<4&&el.scrollWidth>el.clientWidth;i++){const size=parseFloat(getComputedStyle(el).fontSize);el.style.fontSize=(size*Math.min(.98,(el.clientWidth-16)/el.scrollWidth))+'px';}}
 }
}
function clearTransitionCover233(root){
 const run=root._transitionCover233;if(!run)return;
 root._transitionCover233=null;clearTimeout(run.revealTimer);clearTimeout(run.retireTimer);
 run.outgoing.remove();run.cover.remove();
}
function startTransitionCover233(root,source,outgoing,markup){
 clearTransitionCover233(root);
 // A reduced-motion take is immediate, including replacement transitions.
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){outgoing.remove();return;}
 freezeGraphicFrame(source,outgoing);outgoing.className='graphics-layer transition-covered';root.append(outgoing);
 const cover=document.createElement('div');cover.className='graphics-layer transition-cover animate-in';cover.dataset.motion='auto';cover.innerHTML=markup;root.append(cover);
 const run={outgoing,cover,revealTimer:null,retireTimer:null};root._transitionCover233=run;
 run.revealTimer=setTimeout(()=>{if(root._transitionCover233!==run)return;outgoing.remove();if(!cover.isConnected){clearTransitionCover233(root);return;}cover.classList.remove('animate-in');cover.classList.add('leaving');},850);
 run.retireTimer=setTimeout(()=>{if(root._transitionCover233===run)clearTransitionCover233(root);},1450);
}
function hasUnfinishedGraphicMotion233(layer){
 // A finite entrance/update still in flight must not restart at its held pose.
 return layer.getAnimations({subtree:true}).some(a=>a.playState!=='finished'&&a.playState!=='idle'&&Number.isFinite(a.effect?.getComputedTiming().endTime));
}
function retireInterruptedGraphic233(root,source,outgoing){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){outgoing.remove();return;}
 freezeGraphicFrame(source,outgoing);outgoing.className='graphics-layer leaving';outgoing.dataset.motion='fade';
 // Freeze descendant poses, then animate only the captured layer opacity. A
 // normal declaration lets Web Animations control it without a CSS OUT replay.
 const opacity=outgoing.style.getPropertyValue('opacity');outgoing.style.setProperty('opacity',opacity);
 if(outgoing.parentElement!==root)root.append(outgoing);
 const fade=outgoing.animate([{opacity},{opacity:0}],{duration:120,easing:'ease-out',fill:'forwards'});
 fade.onfinish=()=>outgoing.remove();
}
function freezeGraphicFrame(source,clone,includeRoot=true){
 const original=[...(includeRoot?[source]:[]),...source.querySelectorAll('*')],copies=[...(includeRoot?[clone]:[]),...clone.querySelectorAll('*')];
 const properties=new Set(['opacity','transform','translate','rotate','scale','clip-path','visibility','display','width','height','filter','mask-size','mask-position','stroke-dasharray','stroke-dashoffset','stroke-width']);
 for(const animation of source.getAnimations?.({subtree:true})||[])for(const frame of animation.effect?.getKeyframes?.()||[])for(const key of Object.keys(frame))if(!['offset','computedOffset','easing','composite'].includes(key))properties.add(key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()));
 const frameId=freezeGraphicFrame.serial=(freezeGraphicFrame.serial||0)+1,pseudoRules=[];
 original.forEach((node,i)=>{
  const style=getComputedStyle(node),target=copies[i];for(const key of properties)target.style.setProperty(key,style.getPropertyValue(key),'important');target.style.setProperty('animation','none','important');target.style.setProperty('transition','none','important');
  // Reporter faces and rails are pseudo-elements. Keep their sampled poses
  // when the clone switches from an interrupted IN to the short layer fade.
  for(const pseudo of ['::before','::after']){
   const pose=getComputedStyle(node,pseudo);if(!pose.content||pose.content==='none'||pose.content==='normal')continue;
   const id=`${frameId}-${i}`;target.setAttribute('data-frozen-pseudo234',id);
   const declarations=[...properties,'transform-origin','content'].map(key=>[key,pose.getPropertyValue(key)]).filter(([,value])=>value).map(([key,value])=>`${key}:${value}!important`).join(';');
   pseudoRules.push(`:is(#frozen-pseudo234,[data-frozen-pseudo234="${id}"])${pseudo}{${declarations};animation:none!important;transition:none!important}`);
  }
 });
 if(pseudoRules.length){const style=document.createElement('style');style.textContent=pseudoRules.join('\n');clone.append(style);}
}
function animateLineupUpdate(layer,oldContent,c,changed){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const face=layer.querySelector('.lineup-ribbon-face'),content=face.firstElementChild;
 if(!changed)return;
 oldContent.classList.add('lineup-outgoing');oldContent.setAttribute('aria-hidden','true');face.append(oldContent);
 if((c.lineupPhase||'title')==='title'){
  oldContent.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(55%)'}],{duration:170,easing:'ease-in',fill:'forwards'});
  content.animate([{opacity:0,transform:'translateY(55%)'},{opacity:1,transform:'translateY(0)'}],{duration:240,delay:0,easing:'cubic-bezier(.2,.65,.3,1)',fill:'both'});
 }else{
  oldContent.animate([{clipPath:'inset(0 0 0 0)'},{clipPath:'inset(0 100% 0 0)'}],{duration:420,easing:'linear',fill:'forwards'});
  const wipe=document.createElement('div');wipe.className='lineup-update-wipe';wipe.setAttribute('aria-hidden','true');face.append(wipe);
  wipe.animate([{left:'100%'},{left:'-24%'}],{duration:420,easing:'linear',fill:'both'});
  content.animate([{transform:'translateX(110%)'},{transform:'translateX(0)'}],{duration:420,delay:0,easing:'cubic-bezier(.16,.65,.3,1)',fill:'both'});

 }
 layer._lineupUpdateTimer=setTimeout(()=>face.querySelectorAll('.lineup-outgoing,.lineup-update-wipe').forEach(el=>el.remove()),(c.lineupPhase||'title')==='title'?260:440);
}
function retireGraphic(layer){requestAnimationFrame(()=>{const times=layer.getAnimations({subtree:true}).map(a=>a.effect.getComputedTiming().endTime-(Number(a.currentTime)||0)).filter(Number.isFinite);const delay=times.length?Math.max(...times,0)+34:34;setTimeout(()=>{const root=layer.parentElement,timeout=layer.querySelector('.timeout-alert234');layer.remove();if(timeout&&root?.isConnected&&root._timeoutState237)renderGraphics(root,root._timeoutState237,root._timeoutPreview237);},Math.min(10000,delay));});}
function cancelGraphicHandoff(el){
 el._handoffMotion232?.cancel();el._handoffMotion232=null;
}
function delayGraphicMotion(el,ms){
 cancelGraphicHandoff(el);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(const a of el.getAnimations({subtree:true})){const timing=a.effect.getTiming();a.effect.updateTiming({delay:(timing.delay||0)+ms});}
 const motion=el.animate([{visibility:'hidden'},{visibility:'visible'}],{duration:ms,easing:'steps(1,end)'});
 el._handoffMotion232=motion;
 motion.onfinish=()=>{if(el._handoffMotion232!==motion)return;el._handoffMotion232=null;motion.cancel();};
 if(el.classList.contains('bug-enter')||el.classList.contains('bug-return'))finishBugEntrance(el);
}
function cancelBugExit(bug){
 // The exit also owns opacity timelines on the metal and top rail. Cancelling
 // only the wrapper leaves those reused faces permanently transparent.
 bug.getAnimations({subtree:true}).forEach(animation=>animation.cancel());
 bug.querySelectorAll('.bug-exit-cover').forEach(cover=>cover.remove());
 bug._exitMotion=null;bug._exitPose=null;bug.classList.remove('managed-exit');
 cancelGraphicHandoff(bug);
}
function animateScorebugOut(bug,motion){
 clearTimeout(bug._motionTimer);
 const surface=bug.querySelector('.scorebug');
 const currentOpacity=getComputedStyle(bug).opacity,currentTransform=getComputedStyle(surface).transform;
 bug.getAnimations({subtree:true}).forEach(a=>a.cancel());
 bug.dataset.motion=motion;bug.classList.remove('bug-enter','bug-return');bug.classList.add('bug-exit','managed-exit');
 const fade=motion==='fade',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(fade||reduced){
  bug._exitPose=surface.animate([{transform:currentTransform},{transform:currentTransform}],{duration:160,fill:'both'});
  bug._exitMotion=bug.animate([{opacity:currentOpacity},{opacity:0}],{duration:reduced?0:160,easing:'linear',fill:'both'});
 }else{
  // Sampled exit artwork stays registered to the face; no tiled scatter or squash.
  const cover=document.createElement('img');cover.className='bug-exit-cover';cover.alt='';
  cover.style.cssText='position:absolute;left:0;top:-15%;width:100%;height:135%;z-index:30;pointer-events:none';
  cover.src=scorebugExitFrames211[0].src;surface.append(cover);
  // High-resolution individual viewports avoid magnifying a tiny decoded SVG surface.
  const started=performance.now(),lastFrame=scorebugExitFrames211.length-1;let previous=-1;
  // RAF uses the frame-start timestamp, which can precede a mid-frame TAKE.
  const drawFrame=now=>{if(!cover.isConnected||!bug.classList.contains('bug-exit'))return;const elapsed=Math.max(0,now-started),frame=Math.min(lastFrame,Math.floor(elapsed/1667*lastFrame));if(frame!==previous){cover.src=scorebugExitFrames211[frame].src;previous=frame;}if(frame<lastFrame)requestAnimationFrame(drawFrame);};requestAnimationFrame(drawFrame);
  // The electrical cover replaces the score first; the reference then clears its own silhouette.
  for(const part of surface.querySelectorAll('.bug-metal,.bug-top-rail-reveal'))part.animate([{opacity:1,offset:0},{opacity:1,offset:.16},{opacity:0,offset:.32},{opacity:0,offset:1}],{duration:1667,fill:'both'});
  bug._exitMotion=surface.animate([{transform:currentTransform,opacity:1},{transform:currentTransform,opacity:1}],{duration:1667,fill:'both'});
 }
 const exit=bug._exitMotion;exit.onfinish=()=>{if(bug._exitMotion===exit&&bug.classList.contains('bug-exit'))bug.remove();};
}
function bugExitDuration(bug){return bug?.dataset.motion==='fade'||matchMedia('(prefers-reduced-motion: reduce)').matches?180:1690;}
function finishBugEntrance(bug){
 clearTimeout(bug._motionTimer);
 // Include queued entrance delays so returning from a lineup cannot cut off the wipe.
 const remaining=bug.getAnimations({subtree:true}).reduce((ms,a)=>{const end=Number(a.effect.getComputedTiming().endTime),now=Number(a.currentTime)||0;return Number.isFinite(end)?Math.max(ms,end-now):ms;},0);
 bug._motionTimer=setTimeout(()=>bug.classList.remove('bug-enter','bug-return'),Math.max(0,remaining)+34);
}
// Keep the existing scorebug DOM so flags, strip visibility and timeout changes transition in place.
// Capture the rendered position before changing classes: interrupted entrances must not snap.
function animateQBDock(dock,out,from){
 const bar=dock.querySelector('.qb-live-bar'),style=getComputedStyle(bar);
 from=from||{transform:style.transform,opacity:style.opacity};
 dock._dockMotion?.cancel();clearTimeout(dock._exitTimer);
 dock.classList.toggle('qb-live-out',out);
 // The legacy CSS exit must not compete with the position-preserving animation.
 bar.getAnimations().forEach(animation=>animation.cancel());
 const fade=dock.dataset.motion==='fade',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const target=fade?{transform:'none',opacity:out?0:1}:{transform:out?`translateX(${dock.classList.contains('dock-home')?'-':''}100%)`:'translateX(0)',opacity:1};
 const duration=reduced?0:fade?160:300;
 const motion=bar.animate([from,target],{duration,easing:fade?'linear':out?'cubic-bezier(.4,0,.8,1)':'cubic-bezier(.2,.65,.3,1)',fill:'both'});
 motion.currentTime=0;dock._dockMotion=motion;
 motion.onfinish=()=>{if(dock._dockMotion!==motion)return;if(out&&dock.classList.contains('qb-live-out'))dock.remove();else{motion.cancel();dock._dockMotion=null;}};
}
function animateScoreChange(cell,from,to){
 const bug=cell.closest('.bug-wrap'),side=cell.dataset.scoreSide;bug.querySelectorAll(':scope > .score-add.'+side).forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.remove();});
 cell.getAnimations({subtree:true}).forEach(a=>a.cancel());
 cell.querySelectorAll('.score-old,.score-add').forEach(el=>el.remove());
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const value=cell.querySelector('.score-value'),old=document.createElement('span');
 old.className='score-old';old.textContent=from;old.setAttribute('aria-hidden','true');cell.append(old);
 const options={duration:340,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both'};
 old.animate([{translate:'0 0'},{translate:'0 -100%'}],options).finished.then(()=>old.remove()).catch(()=>old.remove());
 const motion=value.animate([{translate:'0 100%'},{translate:'0 0'}],options);
 motion.finished.then(()=>motion.cancel()).catch(()=>{});
 const delta=Number(to)-Number(from);
 if(delta>0){const pop=document.createElement('span');pop.className='score-add '+side;pop.textContent='+'+delta;pop.setAttribute('aria-hidden','true');const bounds=cell.getBoundingClientRect(),shell=bug.getBoundingClientRect();pop.style.left=((bounds.left+bounds.width/2-shell.left)*920/shell.width-55)+'px';bug.append(pop);
 const a=pop.animate([{opacity:0,translate:'0 18px'},{opacity:1,translate:'0 0',offset:.25},{opacity:1,translate:'0 -5px',offset:.65},{opacity:0,translate:'0 -12px'}],{duration:620,easing:'linear',fill:'both'});a.finished.then(()=>pop.remove()).catch(()=>pop.remove());}
}
function morph(node,next){
 if(node.nodeType!==next.nodeType||node.nodeName!==next.nodeName){node.replaceWith(next.cloneNode(true));return;}
 if(node.nodeType===Node.TEXT_NODE){if(node.textContent!==next.textContent)node.textContent=next.textContent;return;}
 if(node.nodeType!==Node.ELEMENT_NODE)return;
 for(const a of [...node.attributes])if(!next.hasAttribute(a.name)&&!preserveSplitSource(node,next,a.name))node.removeAttribute(a.name);
 for(const a of [...next.attributes])if(node.getAttribute(a.name)!==a.value)node.setAttribute(a.name,a.value);
 const old=[...node.childNodes],fresh=[...next.childNodes];
 for(let i=0;i<Math.max(old.length,fresh.length);i++){if(!fresh[i])old[i].remove();else if(!old[i])node.append(fresh[i].cloneNode(true));else morph(old[i],fresh[i]);}
}
export function updateClocks(root,s,now=Date.now()/1000){updateKickoff(root,now*1000);root.querySelectorAll('[data-game-clock]').forEach(el=>el.textContent=clockText(s.game.clock,now));root.querySelectorAll('[data-play-clock]').forEach(el=>{const n=clockSeconds(s.game.playClock,now);el.textContent=n;const urgent=n<=5;el.classList.toggle('urgent',urgent);if(urgent&&!el._wasUrgent&&(!s.game.bottomStatus||s.game.bottomStatus==='LIVE')&&s.game.showPlayClock&&s.game.showInfo!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches){el._warningMotion?.cancel();el._warningMotion=el.animate([{transform:'translateY(0) scale(1)'},{transform:'translateY(-10px) scale(1.16)',offset:.35},{transform:'translateY(2px) scale(1.03)',offset:.72},{transform:'translateY(0) scale(1)'}],{duration:340,easing:'ease-out'});}if(!urgent)el._warningMotion?.cancel();el._wasUrgent=urgent;});}
export function fitStage(stage){const parent=stage.parentElement;const fit=()=>{const output=parent.id==='viewport',w=output?innerWidth:parent.clientWidth,h=output?innerHeight:parent.clientHeight;const scale=Math.min(w/1920,h>0?h/1080:w/1920);stage.style.transformOrigin='0 0';stage.style.transform=`scale(${scale})`;stage.style.left=`${(w-1920*scale)/2}px`;stage.style.top=`${(h-1080*scale)/2}px`;};new ResizeObserver(fit).observe(parent);addEventListener('resize',fit);fit();}

function syncKickoff(root,s,preview){
 let dock=root.querySelector('.kickoff-dock:not(.out)');const visible=!preview&&s.program.countdown?.visible;
 if(visible){const html=countdownMarkup(s,s.program.countdown);if(!dock){dock=document.createElement('div');dock.className='kickoff-dock in';dock.dataset.motion=s.program.countdown.transition||'auto';root.append(dock);}if(dock.dataset.html!==html){dock.innerHTML=html;dock.dataset.html=html;}updateKickoff(dock);}
 else if(dock){dock.dataset.motion=selectedGraphicMotion(s,{type:'countdown',...s.program.countdown});dock.classList.add('out');setTimeout(()=>dock.remove(),260);}
}

// Reference additions: studio credentials (~334s) and story tease (~480–502s).
function talentCredentials(s,c){return `<section class="talent190"><div class="talent190-badge">${networkMark(s)}</div><div class="talent190-body"><h1>${esc(c.leftName||'NAME')}</h1><p>${esc(c.leftRole||'ROLE / CREDENTIAL')}</p>${c.subtitle?`<p>${esc(c.subtitle)}</p>`:''}${c.title?`<small>${esc(c.title)}</small>`:''}</div><svg class="talent190-rail" viewBox="0 0 640 250" preserveAspectRatio="none" aria-hidden="true"><path d="M7 7H180M460 7H633M3 145V207L26 241H225L252 232H388L415 241H614L637 207V145" fill="none" stroke="#21323d" stroke-width="10"/><path d="M7 4H180M460 4H633M3 145V205L26 238H225L252 229H388L415 238H614L637 205V145" fill="none" stroke="#aabfc8" stroke-width="5"/><path d="M8 2H179M461 2H632M5 145V203L28 235H224L251 226H389L416 235H612L635 203V145" fill="none" stroke="#edf4f7" stroke-width="1.5"/></svg></section>`;}
function storyTeaser(s,c){return `<section class="story190${c.storyLabelMode==='CUSTOM'?' story190-custom':''}"><div class="story190-shade"></div><div class="story190-outline" aria-hidden="true">${esc(c.storyLabelMode==='CUSTOM'?(c.storyLabelCustom||''):c.storyLabelMode||c.featureText||'COMING UP')}</div><div class="story190-copy">${c.subtitle?`<span>${esc(c.subtitle)}</span>`:''}<h1>${esc(c.title||'STORY HEADLINE')}</h1>${c.featureFooter?`<p>${esc(c.featureFooter)}</p>`:''}</div></section>`;}

function syncNetworkWatermark(root,s){
 let wm=root.querySelector('.network-watermark');
 if(s.program.watermark){
  const content=`<div class="network-final212" style="display:flex;align-items:center;justify-content:center">${networkMark(s)}</div><div class="network-emblem212" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;visibility:hidden">${secondaryMark(s)}</div>`;
  const fresh=!wm;if(!wm){wm=document.createElement('div');wm.className='network-watermark';root.append(wm);}
  const reversing=wm._leaving;if(reversing){wm._motion?.cancel();wm._leaving=false;}
  // Live animation nodes and inline poses are not the requested logo markup.
  const changed=wm._content232!==content;
  if(changed){wm.getAnimations({subtree:true}).forEach(animation=>animation.cancel());wm.innerHTML=content;wm._content232=content;}
  if(fresh||reversing||changed)animateNetwork212(wm,false,s.program.watermarkMotion);
 }else if(wm&&!wm._leaving)animateNetwork212(wm,true,s.program.watermarkMotion);
}
function animateNetwork212(el,out,motion){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,fade=motion==='fade';
 const opacity=getComputedStyle(el).opacity;
 // Freeze an interrupted entrance before fading out; do not jump to its final pose.
 if(out){el.getAnimations({subtree:true}).forEach(a=>a.pause());el._leaving=true;el._motion=el.animate([{opacity},{opacity:0}],{duration:reduced?0:160,easing:'linear',fill:'both'});el._motion.onfinish=()=>{if(el._leaving)el.remove();};return;}
 el.getAnimations({subtree:true}).forEach(a=>a.cancel());el.querySelectorAll('.network-fold214').forEach(n=>n.remove());el._leaving=false;
 const emblem=el.querySelector('.network-emblem212'),badge=el.querySelector('.network-final212');
 emblem.style.visibility='hidden';
 const img=emblem.querySelector('img');if(img)img.style.cssText='width:58px;height:58px;object-fit:contain;max-width:58px';
 if(fade||reduced){el._motion=el.animate([{opacity:0},{opacity:1}],{duration:reduced?0:160,easing:'linear',fill:'both'});return;}
 // Reference 07.20.46: emblem at 2.3s, hold to 5.1s, badge built by 5.8s.
 emblem.style.visibility='visible';
 emblem.animate([
  {opacity:0,transform:'perspective(600px) rotateY(0deg)',offset:0},
  {opacity:1,transform:'perspective(600px) rotateY(0deg)',offset:.086},
  {opacity:1,transform:'perspective(600px) rotateY(0deg)',offset:.77},
  {opacity:0,transform:'perspective(600px) rotateY(90deg)',offset:.84},
  {opacity:0,transform:'perspective(600px) rotateY(90deg)',offset:1}
 ],{duration:3500,easing:'linear',fill:'both'});
 // The reference badge is two hinged faces, not a wipe across a flat image.
 badge.animate([{opacity:0,offset:0},{opacity:0,offset:.999},{opacity:1,offset:1}],{duration:3500,fill:'both'});
 for(const side of ['left','right']){
  const fold=document.createElement('div');fold.className='network-fold214';
  fold.style.cssText='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform-style:preserve-3d;backface-visibility:hidden;transform-origin:50% 50%;pointer-events:none';
  const face=badge.cloneNode(true);face.removeAttribute('class');face.style.cssText='width:100%;height:100%;display:flex;align-items:center;justify-content:center;clip-path:inset(0 '+(side==='left'?'50% 0 0':'0 0 50%')+')';fold.append(face);el.append(fold);
  const sign=side==='left'?1:-1,start=side==='left'?.79:.83,end=side==='left'?.94:1;
  const motion=fold.animate([
   {opacity:0,transform:`perspective(550px) rotateY(${sign*90}deg)`,offset:0},
   {opacity:0,transform:`perspective(550px) rotateY(${sign*90}deg)`,offset:start},
   {opacity:1,transform:`perspective(550px) rotateY(${sign*78}deg)`,offset:start+.015},
   {opacity:1,transform:'perspective(550px) rotateY(0deg)',offset:end},
   {opacity:1,transform:'perspective(550px) rotateY(0deg)',offset:1}
  ],{duration:3500,easing:'linear',fill:'both'});
  motion.onfinish=()=>fold.remove();
 }
}
