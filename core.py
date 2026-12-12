#!/usr/bin/env python3
"""Local broadcast controller. Python 3.9+, no third-party dependencies."""
import argparse, base64, binascii, copy, hashlib, json, math, mimetypes, os, threading, time, sys, re, uuid
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse, parse_qs
ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from team_library import TeamLibrary, clean_lineup, empty_lineup
PUBLIC = ROOT / 'public'
LOCK = threading.RLock()
DATA = Path(os.environ.get('BROADCAST_DATA', str(ROOT / 'data')))
DATA.mkdir(parents=True, exist_ok=True)
STATE_FILE = DATA / 'game.json'
LIBRARY=TeamLibrary(ROOT,DATA)
# Keep supplied files and alternate suffixes exactly as recorded in the asset manifest.
_ASSET_MANIFEST=json.loads((ROOT/'broadcast-logos226'/'assignments.json').read_text())
BUNDLED_ASSETS=[{'id':'bundled-team-'+Path(row['file']).stem.lower(),'name':row['name']+(' · '+row['variant'] if row.get('variant') not in [None,'base'] else ''),'filename':row['file'],'src':'broadcast-logos226/teams/'+row['file'],'kind':'team'} for row in _ASSET_MANIFEST['teams']]+[{'id':'bundled-mark-'+Path(row['file']).stem,'name':row['source'].removesuffix('.png').removesuffix(' Logo'),'filename':row['source'],'src':'broadcast-logos226/'+row['file'],'kind':'branding'} for row in _ASSET_MANIFEST['marks']]
# Optional for older embedded deployments; the packaged browser worker mounts this manifest.
_MLB_ASSET_FILE=ROOT/'broadcast-logos236'/'mlb-assignments.json'
_MLB_ASSET_MANIFEST=json.loads(_MLB_ASSET_FILE.read_text()) if _MLB_ASSET_FILE.exists() else {'teams':[]}
BUNDLED_ASSETS += [{'id':'bundled-mlb-'+row['code'].lower(),'name':row['name'],'filename':row['file'],'src':'broadcast-logos236/mlb/'+row['file'],'kind':'team'} for row in _MLB_ASSET_MANIFEST['teams']]
BUNDLED_ASSET_PATHS={row['src'] for row in BUNDLED_ASSETS}
ASSET_KINDS={'team','player','coach','branding','other'}
ASSET_LIMIT=1000
SCORE_LEAGUES=('NFL','MLB','NBA','MLS','UFL')
REMOVED_SCORE_LEAGUES={'NCAAF','NCAAM','NCAAW'}
# Keep every scheduled matchup across the selected professional leagues.
# Reject an oversized update atomically rather than silently truncating games.
SCORE_GAME_LIMIT=10000
_asset_checked_library=None
POSITIONS = ['QB','LT','LG','C','RG','RT','WR','WR','TE','RB','WR','DE','DT','DT','DE','LB','LB','LB','CB','CB','FS','SS','K','P']
NAMES = ['Jordan Ellis','Marcus Reed','Cameron Price','Alex Morgan','Drew Collins','Taylor Brooks','Jalen Carter','Noah Hayes','Mason Cole','Evan Grant','Devin Ross','Cole Bennett','Tyler James','Owen Parker','Blake Foster','Avery Scott','Logan West','Riley Davis','Kai Turner','Miles Ward','Nolan King','Isaiah Bell','Sam Lewis','Jesse Gray']
FORMATION_LABELS = {'4-3-4': ['DL', 'DL', 'DL', 'DL', 'LB', 'LB', 'LB', 'CB', 'FS', 'SS', 'CB'], '3-4-4': ['DL', 'DL', 'DL', 'LB', 'LB', 'LB', 'LB', 'CB', 'FS', 'SS', 'CB'], '4-2-5': ['DL', 'DL', 'DL', 'DL', 'LB', 'LB', 'CB', 'CB', 'FS', 'SS', 'CB'], '3-3-5': ['DL', 'DL', 'DL', 'LB', 'LB', 'LB', 'CB', 'CB', 'FS', 'SS', 'CB'], '5-2-4': ['DL', 'DL', 'DL', 'DL', 'DL', 'LB', 'LB', 'CB', 'FS', 'SS', 'CB'], '4-1-6': ['DL', 'DL', 'DL', 'DL', 'LB', 'CB', 'CB', 'FS', 'SS', 'CB', 'CB']}
GRAPHICS = {'inspirechange','sponsorpick','teamrecord','playerdock','seasonwall','weatherdetail','matchupclean','matchupbadge','comingupmatchup','reporterbadge','languagepromo','splitview','crewfour','playertease','serieshistory','talent','storytease','breaking','countdown','pregameplayer','intro','referee','standings','transition','scoringdrive','none','qbstats','scorebug','matchup','offense','defense','quarterback','player','coach','lowerthird','stats','teamstats','roster','event','period','final','announcers','sponsor','weather','reporter','situation','break'}
CAMPAIGN_DEFAULTS = {'campaignLayout':'ribbon','campaignHeadline':'IT TAKES ALL OF US','campaignKicker':'INSPIRE CHANGE','campaignMessage':'','campaignFooter':'NFL.COM/INSPIRECHANGE','campaignPrimary':'#101820','campaignAccent':'#00bce4','campaignText':'#ffffff','campaignLogo':'','campaignImage':'','campaignScale':100,'campaignAlign':'left','campaignImageSize':136,'campaignImageMode':'qr'}
def roster(side):
    return [{'id':f'{side}-{i+1}', 'name':name, 'number':str(([7,72,64,55,68,77,11,18,86,24,13,90,95,98,91,50,54,56,21,23,30,32,3,9][i]+(2 if side=='home' else 0))%100), 'position':pos,'photo':'','stats':{'YDS':'248','TD':'2','CMP':'19/27'}} for i,(name,pos) in enumerate(zip(NAMES,POSITIONS))]
def default_state():
    teams={side:{'name':name,'shortName':name.split()[-1],'heroLogo':'','abbr':abbr,'record':'0–0','color':color,'secondary':secondary,'logo':'','coach':coach,'roster':roster(side)} for side,name,abbr,color,secondary,coach in [('away','Metro Wolves','MW','#163d68','#b7cce5','Chris Walker'),('home','Harbor Hawks','HH','#07524e','#8ad3c5','Casey Mitchell')]}
    lineups={side:{'formation':'4-3-4','offense':[f'{side}-{i}' for i in range(2,12)],'defense':[f'{side}-{i}' for i in range(12,23)],'quarterback':f'{side}-1','specialTeams':{'kicker':f'{side}-23','punter':f'{side}-24','holder':'','longSnapper':'','kickReturner':'','puntReturner':''}} for side in teams}
    cue={'type':'matchup','team':'away','playerId':'away-1','title':'FRIDAY NIGHT FOOTBALL','subtitle':'Live from Memorial Stadium','event':'TOUCHDOWN','period':'HALFTIME','nextAway':'NORTH RIDGE','nextHome':'EAST VALLEY','nextTime':'FRIDAY • 7:00 PM','rosterPage':1,'transition':'auto','leftName':'ALEX MORGAN','leftRole':'PLAY-BY-PLAY','rightName':'JORDAN REED','rightRole':'ANALYST','sponsorTitle':'POSTGAME','sponsorSubtitle':'PRESENTED BY OUR PARTNER','sponsorNext':'COMING UP NEXT','weatherTemp':'67°','weatherWind':'NW 6 MPH','weatherForecast':'CLEAR','reporterName':'REPORTER NAME','qbValue':'','qbLabel':'','qbDetail':'SEASON STATS','staffName':'','staffRole':'HEAD COACH','staffDetail':'','stats':[{'label':'PASSING YDS','away':'248','home':'212'},{'label':'RUSHING YDS','away':'126','home':'98'},{'label':'FIRST DOWNS','away':'19','home':'17'}]}
    return {'revision':0,'teams':teams,'lineups':lineups,'game':{'scores':{'away':0,'home':0},'timeouts':{'away':3,'home':3},'possession':'away','quarter':'1ST','down':'1ST','distance':'10','ballOn':'25','flag':False,'clock':{'remaining':900,'running':False,'anchor':time.time()},'playClock':{'remaining':40,'running':False,'anchor':time.time()},'showPlayClock':True,'showDownDistance':True,'bottomStatus':'LIVE','overtimePeriod':1,'showInfo':True,'showBallPosition':False},'branding':{'network':'GRIDIRON','competition':'FRIDAY NIGHT FOOTBALL','venue':'MEMORIAL STADIUM','accent':'#f9cb40','bugScale':1.0,'bugBottom':64,'networkLogo':'','sponsorName':'YOUR SPONSOR','sponsorLogo':'','sponsorColor':'#101349','secondaryLogo':'','introLogo':''},'program':{'qbStats':{'visible':False,'team':'away'},'bug':True,'watermark':False,'graphic':{'type':'none'},'takeId':0},'preview':cue,'assetLibrary':{'items':copy.deepcopy(BUNDLED_ASSETS)}}
TEAM_CUES={'sponsorpick','teamrecord','playerdock','seasonwall','breaking','pregameplayer','transition','scoringdrive','offense','defense','quarterback','qbstats','player','stats','coach','roster','event','lowerthird','situation'}
DIVISION_TEAMS = {'AFC EAST': ['BUFFALO', 'MIAMI', 'NEW ENGLAND', 'NY JETS'], 'AFC SOUTH': ['HOUSTON', 'INDIANAPOLIS', 'JACKSONVILLE', 'TENNESSEE'], 'AFC NORTH': ['BALTIMORE', 'CINCINNATI', 'CLEVELAND', 'PITTSBURGH'], 'AFC WEST': ['DENVER', 'KANSAS CITY', 'LAS VEGAS', 'LA CHARGERS'], 'NFC EAST': ['PHILADELPHIA', 'DALLAS', 'WASHINGTON', 'NY GIANTS'], 'NFC SOUTH': ['ATLANTA', 'CAROLINA', 'NEW ORLEANS', 'TAMPA BAY'], 'NFC NORTH': ['CHICAGO', 'DETROIT', 'GREEN BAY', 'MINNESOTA'], 'NFC WEST': ['ARIZONA', 'LA RAMS', 'SAN FRANCISCO', 'SEATTLE']}

def cue_key(c):
    if c['type']=='standings': return 'standings:'+c.get('divisionId','NFC EAST')
    if c['type']=='transition':
        style=c.get('transitionStyle','team')
        return 'transition:'+style+(':'+c.get('team','away') if style in ['team','person','teamwall','pattern'] else '')
    return c['type']+(':'+c.get('team','away') if c['type'] in TEAM_CUES else '')
def initial_cue(kind,team='away'):
    cue=copy.deepcopy(default_state()['preview']);cue.update(type=kind,team=team,playerId=STATE['lineups'][team]['quarterback'])
    if kind in ['splitview','playertease','serieshistory']:cue.update(title='',subtitle='',featureText='',featureFooter='')
    if kind in ['weatherdetail','matchupclean','matchupbadge','comingupmatchup','reporterbadge','languagepromo']:cue.update(title='',subtitle='',reporterName='',weatherWind='SE 8',weatherTemp='52°',weatherForecast='CLOUDY',weatherHumidity='54%',weatherIcon='CLOUDY',extraBadge='')
    if kind in ['teamrecord','playerdock','seasonwall']:cue.update(title='',subtitle='',featureFooter='',storyImage='')
    if kind=='sponsorpick':cue.update(sponsorPickLayout='matchup',sponsorPickSide='both',sponsorPickName='',sponsorPickMatchup='',sponsorPickLine='',sponsorPickStat='',sponsorPickFooter='')
    if kind=='teamrecord':cue['stats']=[{'label':'SCORING FIRST','away':'','home':''},{'label':'OPPONENT SCORES FIRST','away':'','home':''}]
    if kind=='announcers':cue.update(announcerCount=2,announcerStyle='stacked',announcerBadge='network',centerName='',centerRole='',reporterName='',reporterRole='',staffName='',staffRole='')
    if kind=='coach':cue.update(coachLayout='dock')
    if kind=='crewfour':cue.update(leftName='',rightName='',reporterName='',staffName='')
    if kind=='talent':cue.update(leftName='',leftRole='',subtitle='',title='')
    if kind=='storytease':cue.update(title='',subtitle='',featureText='',featureFooter='')
    if kind in ['event','lowerthird','matchup']:cue.update(title='',subtitle='')
    if STATE.get('program',{}).get('emptyShow'):
        for key,value in list(cue.items()):
            if isinstance(value,str) and key not in ['type','team','transition','outTransition']:cue[key]=''
        cue['stats']=[]
    if kind=='inspirechange':cue.update(title='',subtitle='',**CAMPAIGN_DEFAULTS)
    return cue

def expire_timed_graphic(now=None):
    now=time.time() if now is None else now
    program=STATE['program'];timer=program.get('timedGraphic')
    if not timer: return False
    if timer['takeId']!=program['takeId']:
        program.pop('timedGraphic',None);return False
    if now<timer['until']: return False
    program.pop('timedGraphic',None);program['graphic']={'type':'none'};program['takeId']+=1
    STATE['revision']+=1;save();return True

def expire_play_clock(now=None):
    now=time.time() if now is None else now
    g=STATE['game'];deadline=g.get('playClockHideAt')
    if deadline is None or now<deadline: return False
    g.pop('playClockHideAt',None)
    if not g['playClock']['running']: g['showPlayClock']=False
    STATE['revision']+=1;save();return True

def remaining(c):
    return max(0,c['remaining']-(time.time()-c['anchor'] if c['running'] else 0))
def save():
    tmp=STATE_FILE.with_suffix('.tmp'); tmp.write_text(json.dumps(STATE,ensure_ascii=False)); tmp.replace(STATE_FILE)
def valid_image(v):
    return isinstance(v,str) and (v in BUNDLED_ASSET_PATHS or bool(__import__('re').fullmatch(r'assets/headshots/(?:nfl-[0-9]+|coach-[a-f0-9]+)(?:-247-[a-f0-9]{12})?\.(?:png|jpg|webp|gif)',v)) or v=='' or (len(v)<3500000 and any(v.startswith('data:image/'+x+';base64,') for x in ['png','jpeg','webp'])))
def bounded_text(v,n=120):
    if not isinstance(v,str) or len(v)>n: raise ValueError('Text is too long or invalid.')
    return v.strip()
def split_source_url(value):
    value=bounded_text(value,2048)
    if not value:return ''
    if any(ord(c)<32 or ord(c)==127 for c in value) or '\\' in value or value.startswith('//'):
        raise ValueError('Use an HTTP(S) URL or site-relative media path.')
    try:parsed=urlparse(value)
    except ValueError:raise ValueError('Use an HTTP(S) URL or site-relative media path.')
    if parsed.scheme:
        if parsed.scheme.lower() not in ['http','https'] or not parsed.hostname or parsed.username is not None or parsed.password is not None:
            raise ValueError('Use an HTTP(S) URL without credentials.')
    elif parsed.netloc or not parsed.path:
        raise ValueError('Use an HTTP(S) URL or site-relative media path.')
    return value

def restored_person_metadata(row):
    """Validate exported catalog fields without trusting arbitrary imported keys."""
    metadata={}
    for key in ['sourceId','statsStatus','status','sourceUrl','statsSource','photoSource','statsFetchedAt','rosterGroup','rosterFetchedAt']:
        if key not in row:continue
        value=bounded_text(row[key],2048 if key in ['sourceUrl','statsSource','photoSource'] else 120)
        if key in ['sourceUrl','statsSource','photoSource'] and value:
            url=urlparse(value)
            if url.scheme not in ['http','https'] or not url.netloc:raise ValueError('Invalid person source URL.')
        metadata[key]=value
    if 'injuries' in row:
        injuries=row['injuries']
        if not isinstance(injuries,list) or len(injuries)>20:raise ValueError('Invalid player injury information.')
        clean=[]
        for injury in injuries:
            if not isinstance(injury,dict):raise ValueError('Invalid player injury entry.')
            clean.append({key:bounded_text(injury[key],120) for key in ['status','date'] if key in injury})
        metadata['injuries']=clean
    if 'statsSeason' in row:
        value=row['statsSeason']
        if type(value) is not int or not 1900<=value<=2200:raise ValueError('Invalid statistics season.')
        metadata['statsSeason']=value
    if 'seasonStats' in row:
        categories=row['seasonStats']
        if not isinstance(categories,dict) or len(categories)>24:raise ValueError('Invalid season statistics.')
        clean={}
        for category,stats in categories.items():
            category=bounded_text(category,80)
            if not category or not isinstance(stats,dict) or len(stats)>250:raise ValueError('Invalid season statistics category.')
            values={}
            for name,entry in stats.items():
                name=bounded_text(name,100)
                if not name or not isinstance(entry,dict):raise ValueError('Invalid season statistic.')
                value=entry.get('value')
                if value is not None and (type(value) not in [int,float] or not math.isfinite(value) or abs(value)>1e15):raise ValueError('Invalid season statistic value.')
                values[name]={key:bounded_text(entry[key],120) for key in ['display','label'] if key in entry}
                if 'value' in entry:values[name]['value']=value
            clean[category]=values
        metadata['seasonStats']=clean
    return metadata
def color(v):
    import re
    if not isinstance(v,str) or not re.fullmatch(r'#[0-9a-fA-F]{6}',v): raise ValueError('Use a six-digit hex color.')
    return v
def asset_source(src,upload=False):
    if not src or not valid_image(src):raise ValueError('Choose a valid PNG, JPEG, or WebP image.')
    if src.startswith('data:'):
        try:
            header,encoded=src.split(',',1);raw=base64.b64decode(encoded,validate=True)
        except (ValueError,binascii.Error):raise ValueError('The image data is invalid.')
        signatures={'data:image/png;base64':raw.startswith(b'\x89PNG\r\n\x1a\n'),'data:image/jpeg;base64':raw.startswith(b'\xff\xd8\xff'),'data:image/webp;base64':len(raw)>=12 and raw[:4]==b'RIFF' and raw[8:12]==b'WEBP'}
        if not signatures.get(header):raise ValueError('The image format does not match its data.')
        if upload and len(raw)>2000000:raise ValueError('Choose an image under 2 MB.')
    return src

def asset_item(row,upload=False):
    if not isinstance(row,dict):raise ValueError('Invalid asset item.')
    name=bounded_text(row.get('name',''),120)
    filename=bounded_text(row.get('filename',''),255)
    if not name:raise ValueError('Enter an asset name.')
    if not filename or any(c in filename for c in ['/', '\\', '\x00']):raise ValueError('Use an image filename without folders.')
    kind=row.get('kind','other')
    if kind not in ASSET_KINDS:raise ValueError('Choose a valid asset category.')
    src=asset_source(row.get('src'),upload=upload)
    key='asset-'+uuid.uuid4().hex if upload else row.get('id','')
    if not isinstance(key,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,120}',key):raise ValueError('Invalid asset ID.')
    return {'id':key,'name':name,'filename':filename,'src':src,'kind':kind}

def merge_assets(current,incoming):
    if not isinstance(incoming,dict) or not isinstance(incoming.get('items'),list) or len(incoming['items'])>ASSET_LIMIT:raise ValueError('Use up to 1000 assets in a library.')
    # Validate every imported row before changing the current show or registry.
    clean=[asset_item(row) for row in incoming['items']]
    items=copy.deepcopy(current['items']);sources={row['src'] for row in items};ids={row['id'] for row in items}
    for row in clean:
        if row['src'] in sources:continue
        if len(items)>=ASSET_LIMIT:raise ValueError('The combined library exceeds 1000 assets.')
        if row['id'] in ids:row['id']='asset-'+uuid.uuid4().hex
        items.append(row);sources.add(row['src']);ids.add(row['id'])
    return {'items':items}

def catalog_assets247():
    """Expose linked catalog files without copying thousands of rows into show saves."""
    assets={}
    for team_id,team in LIBRARY.teams.items():
        team_name=team.get('name',team_id);abbr=team.get('abbr','')
        for group,kind in [('roster','player'),('staff','coach')]:
            for person in team.get(group,[]):
                src=person.get('photo','');person_id=person.get('id','')
                if not person_id or not src.startswith('assets/headshots/') or not valid_image(src):continue
                key='catalog-'+kind+'-'+person_id
                if not re.fullmatch(r'[A-Za-z0-9_-]{1,120}',key):continue
                item=assets.setdefault(key,{'id':key,'name':person.get('name') or kind.title(),'filename':Path(src).name,'src':src,'kind':kind,'personId':person_id,'assignments':[]})
                # A stale/custom library can retain the same identity on another team.
                # Never attach a different image to that identity's first catalog row.
                if item['src']!=src:continue
                item['assignments'].append({'teamId':team_id,'teamName':team_name,'teamAbbr':abbr,'personId':person_id,'name':person.get('name',''),'role':person.get('role') or person.get('position','')})
    return {'items':list(assets.values())}

def find_asset247(key):
    item=next((row for row in STATE['assetLibrary']['items'] if row['id']==key),None)
    if item is None and isinstance(key,str) and key.startswith('catalog-'):
        item=next((row for row in catalog_assets247()['items'] if row['id']==key),None)
    if item is None:raise ValueError('Choose an asset from the library.')
    return item

def ensure_assets():
    global _asset_checked_library
    library=STATE.get('assetLibrary')
    if not isinstance(library,dict) or library is not _asset_checked_library:
        # Older shows have no registry. Reuse valid stored rows without changing names.
        rows=library.get('items',[]) if isinstance(library,dict) else []
        clean=[];sources=set();ids=set()
        for row in rows[:ASSET_LIMIT] if isinstance(rows,list) else []:
            try:row=asset_item(row)
            except (ValueError,TypeError):continue
            if row['src'] in sources:continue
            if row['id'] in ids:row['id']='asset-'+uuid.uuid4().hex
            clean.append(row);sources.add(row['src']);ids.add(row['id'])
        library={'items':clean};STATE['assetLibrary']=library;_asset_checked_library=library
    items=library['items'];sources={row['src'] for row in items};ids={row['id'] for row in items}
    def remember(src,name,kind,filename=None,key=None):
        if not src or src in sources or len(items)>=ASSET_LIMIT:return
        try:asset_source(src)
        except (ValueError,TypeError):return
        extension='jpg' if src.startswith('data:image/jpeg;') else 'webp' if src.startswith('data:image/webp;') else 'png'
        filename=filename or (Path(src).name if not src.startswith('data:') else re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-')[:100]+'.'+extension)
        key=key or 'discovered-'+hashlib.sha256(src.encode()).hexdigest()[:24]
        if key in ids:key='asset-'+uuid.uuid4().hex
        items.append({'id':key,'name':name[:120],'filename':filename[:255],'src':src,'kind':kind});sources.add(src);ids.add(key)
    for row in BUNDLED_ASSETS:remember(row['src'],row['name'],row['kind'],row['filename'],row['id'])
    for side,team in STATE.get('teams',{}).items():
        name=team.get('name') or side.title()+' team'
        for field,label in [('logo','logo'),('heroLogo','banner logo')]:remember(team.get(field),name+' '+label,'team')
        for row in team.get('roster',[]):remember(row.get('photo'),(row.get('name') or 'Player')+' photo','player')
        for row in team.get('staff',[]):remember(row.get('photo'),(row.get('name') or 'Coach')+' photo','coach')
    for field,label in [('networkLogo','Network logo'),('sponsorLogo','Sponsor logo'),('secondaryLogo','Secondary broadcast logo'),('introLogo','Intro logo'),('conferenceLogo','Transition logo')]:remember(STATE.get('branding',{}).get(field),label,'branding')
    cues=[STATE.get('preview',{}),STATE.get('program',{}).get('graphic',{})]+list(STATE.get('program',{}).get('cueLibrary',{}).values())+[row.get('cue',{}) for row in STATE.get('program',{}).get('playlist',[])]
    for cue in cues:
        remember(cue.get('storyImage'),(cue.get('title') or 'Story')+' image','other')
        remember(cue.get('campaignLogo'),'Campaign logo','branding')
        remember(cue.get('campaignImage'),'Campaign custom image / QR','other')


def normalize_score_leagues238(state):
    """Retire college feeds without touching show teams or the asset library."""
    c=state.get('bottomScores')
    if not isinstance(c,dict):return False
    before=copy.deepcopy(c)
    if isinstance(c.get('leagues'),list):
        c['leagues']=list(dict.fromkeys(league for league in c['leagues'] if league in SCORE_LEAGUES)) or ['NFL']
    if c.get('league') in REMOVED_SCORE_LEAGUES:
        c['league']=(c.get('leagues') or ['NFL'])[0]
        c.setdefault('leagues',[c['league']])
    removed_ids={game.get('id') for game in c.get('games',[]) if isinstance(game,dict) and game.get('league') not in SCORE_LEAGUES}
    if isinstance(c.get('games'),list):c['games']=[game for game in c['games'] if isinstance(game,dict) and game.get('league') in SCORE_LEAGUES]
    for key in ['sources','leagueNetworks','leagueTitleCards']:
        if isinstance(c.get(key),dict):c[key]={league:value for league,value in c[key].items() if league in SCORE_LEAGUES}
    for key in ['feedBugGameId','gameId']:
        value=c.get(key,'')
        if value in removed_ids or str(value).split(':',1)[0] in REMOVED_SCORE_LEAGUES:c[key]=''
    return c!=before

def migrate_score_leagues238():
    if normalize_score_leagues238(STATE):
        STATE['revision']+=1
        save()


STATE=default_state()
if STATE_FILE.exists():
    try:
        saved=json.loads(STATE_FILE.read_text())
        if not isinstance(saved,dict) or not (set(STATE)-{'assetLibrary'}).issubset(saved):
            raise ValueError('The saved show is incomplete.')
        if not all(isinstance(saved.get(key),dict) for key in ['teams','lineups','game','branding','program','preview']):
            raise ValueError('The saved show has invalid sections.')
        for side in ['away','home']:
            if not isinstance(saved['teams'].get(side),dict) or not isinstance(saved['lineups'].get(side),dict):raise ValueError('The saved show is missing a team or lineup.')
        if (set(STATE)-{'assetLibrary'}).issubset(saved):
            STATE=saved
            defaults=default_state()
            STATE['game']={**defaults['game'],**STATE['game']}
            if STATE['game'].get('bottomStatus')=='OT': STATE['game']['bottomStatus']='LIVE'
            if STATE['game'].get('down') in ['KICK','PAT']: STATE['game']['down']='1ST'
            STATE['branding']={**defaults['branding'],**STATE['branding']}
            STATE['preview']={**defaults['preview'],**STATE['preview']}
            for cue in [STATE['preview'],STATE['program']['graphic']]:
                cue['type']={'matchupfull':'matchup','finalboard':'final'}.get(cue['type'],cue['type'])
            STATE['program'].setdefault('watermark',False)
            STATE['program'].setdefault('qbStats',{'visible':False,'team':'away'})
            for side in ['away','home']:
                STATE['teams'][side].setdefault('shortName',(STATE['teams'][side]['name'].split() or [''])[-1])
                STATE['teams'][side].setdefault('heroLogo','')
            STATE['revision'] += 1
            for k in ['clock','playClock']:
                c=STATE['game'][k];c.update(remaining=remaining(c),running=False,anchor=time.time())
    except (ValueError,KeyError,TypeError,AttributeError) as error:
        raise ValueError('The saved show could not be loaded. Its saved data has not been changed. Keep a copy of the saved show before restoring a valid backup. '+str(error)) from error

for side in ['away','home']:
    team=STATE['teams'][side]
    team.setdefault('staff',[{'id':side+'-head-coach','name':team['coach'],'role':'HEAD COACH','detail':''}] if team.get('coach') else [])
    STATE['lineups'][side].setdefault('specialTeams',{key:next((p['id'] for p in team['roster'] if p['position']==pos),'') if pos else '' for key,pos in [('kicker','K'),('punter','P'),('holder',None),('longSnapper',None),('kickReturner',None),('puntReturner',None)]})

ASSIGNED_TEAM_FIELDS247=['name','shortName','abbr','color','secondary','logo','heroLogo','coach','record','roster','staff','catalogId','catalogVersion','source','startingLineup','lineupSource','photoCatalogVersion']
def assigned_team247(team,lineup_source):
    result={key:copy.deepcopy(team[key]) for key in ASSIGNED_TEAM_FIELDS247 if key in team}
    if team.get('id') in LIBRARY.seed:result['catalogId']=team['id']
    result['lineupSource']=lineup_source
    return result

def reconcile_catalog247():
    """Refresh dated catalog defaults in local and cloud snapshots, preserving edits."""
    LIBRARY.reconcile_overrides()
    for side,key in STATE.get('teamSelections',{}).items():
        if side not in ['away','home'] or key not in LIBRARY.seed:continue
        current=copy.deepcopy(STATE['teams'][side]);current['lineup']=copy.deepcopy(STATE['lineups'][side])
        refreshed=LIBRARY.reconcile_team(key,current)
        lineup,mode=LIBRARY.lineup_for(refreshed)
        STATE['teams'][side]=assigned_team247(refreshed,mode)
        STATE['lineups'][side]=lineup

reconcile_catalog247()
for team in STATE['teams'].values():LIBRARY.fill_photos(team)

def clear_removed_people248(side,ids):
    """Keep exported cues usable when a roster member is removed or replaced."""
    program=STATE['program']
    cues=[STATE.get('preview',{}),program.get('graphic',{}),program.get('qbStats',{})]
    cues+=list(program.get('cueLibrary',{}).values())
    cues+=[row.get('cue',{}) for row in program.get('playlist',[])]
    cues+=[row.get('cue',{}) for row in program.get('transitionPresets',{}).values()]
    for cue in cues:
        if not isinstance(cue,dict) or cue.get('team','away')!=side:continue
        for field in ['playerId','kickerId','sidePlayerId','newsPlayerId','newsSecondPlayerId']:
            if cue.get(field) and cue[field] not in ids:cue[field]=''
        if cue.get('kickerId') and not any(p['id']==cue['kickerId'] and p.get('position')=='K' for p in STATE['teams'][side]['roster']):cue['kickerId']=''

for side,team in STATE['teams'].items():clear_removed_people248(side,{p['id'] for p in team['roster']})

# Keep each graphic's fields, and each team's person/stats, independently.
STATE['program'].setdefault('cueLibrary',{})
if not STATE['program']['cueLibrary']:
    current=copy.deepcopy(STATE['preview'])
    STATE['program']['cueLibrary'][cue_key(current)]=current
    if current.get('title')==STATE['branding'].get('venue'):
        match=initial_cue('matchup');match.update(title=current['title'],subtitle=current.get('subtitle',''))
        STATE['program']['cueLibrary']['matchup']=match
    if current.get('staffName'):
        matches=[side for side,t in STATE['teams'].items() if t.get('coach')==current['staffName']]
        if len(matches)==1:
            coach=initial_cue('coach',matches[0])
            coach.update({k:current.get(k,'') for k in ['staffName','staffRole','staffDetail']})
            STATE['program']['cueLibrary'][cue_key(coach)]=coach
    qb=STATE['program'].get('qbStats',{})
    if qb.get('type')=='qbstats':
        qb=copy.deepcopy(qb);qb.pop('visible',None);STATE['program']['cueLibrary'][cue_key(qb)]=qb

# Migrate older team-keyed transition settings without discarding saved designs.
_transition_library=STATE['program']['cueLibrary']
_legacy_transition=STATE['preview'] if STATE['preview']['type']=='transition' else _transition_library.get('transition:'+STATE['preview'].get('team','away'),{})
STATE['program'].setdefault('lastTransitionStyle',_legacy_transition.get('transitionStyle','team'))
for _key,_cue in list(_transition_library.items()):
    if _cue.get('type')=='transition':
        _transition_library.setdefault(cue_key(_cue),copy.deepcopy(_cue))
        if _key in ['transition:away','transition:home']:del _transition_library[_key]

ensure_assets()
migrate_score_leagues238()

def update(action,p):
    ensure_assets()
    _update(action,p)
    normalize_score_leagues238(STATE)
    if action in ['team','roster','staff','lineup','library_starters']:
        side=p.get('team','away');key=STATE.get('teamSelections',{}).get(side)
        if key:
            old=LIBRARY.get(key);old.update(copy.deepcopy(STATE['teams'][side]));old['lineup']=copy.deepcopy(STATE['lineups'][side]);LIBRARY.put(old)
    ensure_assets()

def _update(action,p):
    g=STATE['game'];side=p.get('team','away')
    if side not in ['away','home']: raise ValueError('Select a team.')
    if action=='asset_upload':
        rows=p.get('items')
        if not isinstance(rows,list) or not 1<=len(rows)<=20:raise ValueError('Upload 1–20 images at a time.')
        clean=[asset_item(row,upload=True) for row in rows]
        STATE['assetLibrary']=merge_assets(STATE['assetLibrary'],{'items':clean})
    elif action=='asset_rename':
        item=find_asset247(p.get('id'))
        name=bounded_text(p.get('name',''),120)
        if not name:raise ValueError('Enter an asset name.')
        if item not in STATE['assetLibrary']['items']:
            existing=next((row for row in STATE['assetLibrary']['items'] if row['src']==item['src']),None)
            if existing is not None:item=existing
            else:
                if len(STATE['assetLibrary']['items'])>=ASSET_LIMIT:raise ValueError('The saved asset library is full. Catalog photos can still be assigned without renaming.')
                item=asset_item(item);STATE['assetLibrary']['items'].append(item)
        item['name']=name
    elif action=='asset_assign':
        item=find_asset247(p.get('id'))
        target=p.get('target')
        if not isinstance(target,dict):raise ValueError('Choose where to assign the asset.')
        kind=target.get('type');src=item['src'];slot=target.get('side')
        if kind in ['team','player','coach'] and slot not in ['away','home']:raise ValueError('Choose the away or home team.')
        if kind=='team':
            field=target.get('field')
            if field not in ['logo','heroLogo']:raise ValueError('Choose the team logo or banner logo.')
            update('team',{'team':slot,field:src})
        elif kind in ['player','coach']:
            field='roster' if kind=='player' else 'staff'
            rows=copy.deepcopy(STATE['teams'][slot].get(field,[]))
            person=next((row for row in rows if row['id']==target.get('personId')),None)
            if person is None:raise ValueError('Choose a person on that team.')
            person['photo']=src
            update(field,{'team':slot,'players' if kind=='player' else 'members':rows})
        elif kind=='branding':
            field=target.get('field')
            if field not in ['networkLogo','sponsorLogo','secondaryLogo','introLogo','conferenceLogo']:raise ValueError('Choose a show identity logo.')
            payload={field:src}
            if field=='conferenceLogo' and 'autoColor' in target:payload['conferenceAutoColor']=color(target['autoColor'])
            update('branding',payload)
        elif kind=='preview':
            field=target.get('field')
            if field not in ['storyImage','campaignLogo','campaignImage']:raise ValueError('Choose a story or campaign image field.')
            update('preview',{'type':'seasonwall' if field=='storyImage' else 'inspirechange',field:src})
        else:raise ValueError('Choose a valid asset destination.')
    elif action=='bottom_scores':
        c=STATE.setdefault('bottomScores',{'league':'NFL','visible':False,'auto':True,'games':[],'feedBugVisible':False,'feedBugGameId':''})
        c.setdefault('feedBugVisible',False)
        c.setdefault('feedBugGameId','')
        for k,v in p.items():
            if k=='league':
                if v in REMOVED_SCORE_LEAGUES:v='NFL'
                if v not in SCORE_LEAGUES and v!='ALL':raise ValueError('Unknown score league')
                c[k]=v
            elif k=='leagues':
                if not isinstance(v,list):raise ValueError('Invalid score leagues')
                c[k]=list(dict.fromkeys(a for a in v if a in SCORE_LEAGUES)) or ['NFL']
            elif k=='leagueNetworks':
                if not isinstance(v,dict):raise ValueError('Invalid league networks')
                c[k]={**c.get(k,{}),**{league:bounded_text(label,40) for league,label in v.items() if league in SCORE_LEAGUES}}
            elif k=='leagueTitleCards':
                if not isinstance(v,dict):raise ValueError('Invalid league title cards')
                cards={}
                for league,labels in v.items():
                    if league in REMOVED_SCORE_LEAGUES:continue
                    if league not in SCORE_LEAGUES:raise ValueError('Unknown title league')
                    if not isinstance(labels,list) or not 1<=len(labels)<=6:raise ValueError('Use one to six labels per league')
                    cards[league]=[bounded_text(a,40) for a in labels if str(a).strip()]
                    if not cards[league]:raise ValueError('Enter a title label')
                c[k]={**c.get(k,{}),**cards}
            elif k=='titleCards':
                if not isinstance(v,list) or len(v)>6:raise ValueError('Use up to six title cards')
                c[k]=[bounded_text(a,40) for a in v if str(a).strip()]
            elif k=='feedBugVisible':
                if not isinstance(v,bool):raise ValueError('Feed scorebug visibility must be on or off')
                c[k]=v
            elif k=='feedBugGameId':c[k]=bounded_text(v,160)
            elif k in ['visible','auto','playerStats','titlesEnabled']:c[k]=bool(v)
            elif k in ['anchor','holdAt','updatedAt']:c[k]=max(0,float(v))
            elif k in ['date','error']:c[k]=bounded_text(v,150)
            elif k=='sources':c[k]={str(a)[:8]:str(b)[:40] for a,b in v.items() if a in SCORE_LEAGUES}
            elif k=='games':
                if not isinstance(v,list):raise ValueError('Invalid score feed')
                if len(v)>SCORE_GAME_LIMIT:raise ValueError('The combined score feed exceeds 10000 games. The previous feed was kept.')
                cleaned=[]
                for item in v:
                    if item.get('league') not in SCORE_LEAGUES:continue
                    game={key:bounded_text(item.get(key,''),160) for key in ['id','league','start','status','state','possession','ball','down','provider','espnId','quarter','period','clock','distance']}
                    game['detail']=str(item.get('detail',''))[:1000]
                    game['players']=[{key:bounded_text(row.get(key,''),160) for key in ['name','team','position','text']} for row in item.get('players',[])[:8]]
                    game['leaders']=[{key:bounded_text(row.get(key,''),160) for key in ['name','team','teamId','position','text']} for row in item.get('leaders',[])[:8]]
                    game['broadcast']=bounded_text(item.get('broadcast',''),160)
                    game['playersUpdatedAt']=max(0,float(item.get('playersUpdatedAt',0)))
                    game['updatedAt']=max(0,float(item.get('updatedAt',0)))
                    for side in ['away','home']:
                        team=item.get(side,{})
                        game[side]={key:bounded_text(team.get(key,''),100) for key in ['id','name','abbr','score','record']}
                        for key in ['color','secondary']:
                            value=str(team.get(key,''))
                            game[side][key]='#'+value.lstrip('#') if re.fullmatch(r'#?[0-9a-fA-F]{6}',value) else ''
                        url=str(team.get('logo',''))
                        game[side]['logo']=url[:500] if url.startswith('https://') else url if game['league']=='MLB' and valid_image(url) else ''
                    cleaned.append(game)
                c[k]=cleaned
            else:raise ValueError('Unknown score setting')
    elif action=='library_create':
        name=bounded_text(p.get('name',''),50)
        if not name:raise ValueError('Enter a team name.')
        key=LIBRARY.put({'name':name,'shortName':name.split()[-1],'abbr':bounded_text(p.get('abbr',''),5),'color':color(p.get('color','#163d68')),'secondary':color(p.get('secondary','#ffffff')),'logo':'','heroLogo':'','coach':'','record':'','roster':[],'staff':[]})
        STATE['lastLibraryTeam']=key
    elif action=='library_branding':
        key=bounded_text(p.get('id',''),120);t=LIBRARY.get(key)
        for field,value in p.items():
            if field in ['id','team']:continue
            if field in ['name','shortName','abbr','record']:t[field]=bounded_text(value,5 if field=='abbr' else 50)
            elif field in ['color','secondary']:t[field]=color(value)
            elif field in ['logo','heroLogo'] and valid_image(value):t[field]=value
            else:raise ValueError('Invalid saved team field.')
        if not t['name']:raise ValueError('Enter a team name.')
        LIBRARY.put(t)
        for slot,assigned in STATE.get('teamSelections',{}).items():
            if assigned==key:
                for field in ['name','shortName','abbr','record','color','secondary','logo','heroLogo']:STATE['teams'][slot][field]=t[field]
    elif action=='library_capture':
        t=copy.deepcopy(STATE['teams'][side]);t['lineup']=copy.deepcopy(STATE['lineups'][side]);key=LIBRARY.put(t)
        STATE.setdefault('teamSelections',{})[side]=key;STATE['lastLibraryTeam']=key
    elif action=='library_assign':
        key=bounded_text(p.get('id',''),120);t=LIBRARY.get(key)
        other='home' if side=='away' else 'away'
        if STATE.get('teamSelections',{}).get(other)==key:raise ValueError('This team is already assigned to the other side.')
        if not STATE.get('teamSelections',{}).get(side):
            original=copy.deepcopy(STATE['teams'][side]);original['lineup']=copy.deepcopy(STATE['lineups'][side]);LIBRARY.put(original)
        # Switching teams retains scores/clocks, but removes stale player-specific cues.
        STATE.setdefault('teamSelections',{})[side]=key
        lineup,mode=LIBRARY.lineup_for(t)
        STATE['teams'][side]=assigned_team247(t,mode)
        STATE['lineups'][side]=lineup
        for ck in list(STATE['program']['cueLibrary']):
            if ck.endswith(':'+side):del STATE['program']['cueLibrary'][ck]
        if STATE['preview'].get('team')==side:STATE['preview']=initial_cue(STATE['preview']['type'],side)
        if STATE['program']['graphic'].get('team')==side and STATE['program']['graphic']['type'] in TEAM_CUES:
            STATE['program']['graphic']={'type':'none'};STATE['program']['takeId']+=1
        if STATE['program'].get('qbStats',{}).get('team')==side:STATE['program']['qbStats']={'visible':False,'team':side}
        clear_removed_people248(side,{p['id'] for p in STATE['teams'][side]['roster']})
    elif action=='library_starters':
        key=STATE.get('teamSelections',{}).get(side)
        if not key:raise ValueError('Choose a saved team before loading its published starters.')
        catalog=LIBRARY.get(key)
        current=copy.deepcopy(STATE['teams'][side]);current.update(startingLineup=catalog.get('startingLineup'),source=catalog.get('source',{}),lineup=STATE['lineups'][side])
        lineup,mode=LIBRARY.lineup_for(current,force=True)
        STATE['lineups'][side]=lineup
        STATE['teams'][side]['lineupSource']=mode
    elif action=='load_season_stats':
        player=next((x for x in STATE['teams'][side]['roster'] if x['id']==p.get('playerId')),None)
        passing=(player or {}).get('seasonStats',{}).get('passing',{})
        if not passing:raise ValueError('No published 2026 passing stats for this player.')
        fields={'qbSeasonComp':'completions','qbSeasonAtt':'passingAttempts','qbSeasonYards':'passingYards','qbSeasonTD':'passingTouchdowns','qbSeasonINT':'interceptions'}
        cue={'type':'quarterback','team':side,'qbIntroMode':'season','qbSeasonLabel':'2026 REGULAR SEASON'}
        for key,stat in fields.items():cue[key]=int(passing.get(stat,{}).get('value') or 0)
        update('lineup',{'team':side,'quarterback':player['id']});update('preview',cue)
    elif action=='score':
        old=g['scores'][side]
        g['scores'][side]=max(0,min(999,int(p.get('value',old+int(p.get('delta',0))))))
        if g['scores'][side]!=old:
            notices=STATE['program'].setdefault('scoreNotices',{})
            if g['scores'][side]>old:
                notice={'team':side,'delta':g['scores'][side]-old,'until':time.time()+1.8}
                notices[side]=notice;STATE['program']['scoreNotice']=notice
            else:
                notices.pop(side,None)
                if STATE['program'].get('scoreNotice',{}).get('team')==side: STATE['program'].pop('scoreNotice',None)
    elif action=='timeout':
        old=g['timeouts'][side]
        g['timeouts'][side]=max(0,min(3,int(p['value']) if 'value' in p else old+int(p.get('delta',0))))
        if g['timeouts'][side]<old:
            STATE['program']['timeoutNotice']={'team':side,'until':time.time()+8.5,'remaining':g['timeouts'][side]}
        elif g['timeouts'][side]>old and STATE['program'].get('timeoutNotice',{}).get('team')==side:
            STATE['program'].pop('timeoutNotice',None)

    elif action=='game':
        for k,v in p.items():
            if k in ['flag','showPlayClock','showDownDistance','showInfo','showBallPosition']:
                if type(v) is not bool: raise ValueError('Invalid toggle.')
            elif k=='possession':
                if v not in ['away','home','none']: raise ValueError('Invalid possession.')
            elif k=='arDirection':
                if v not in ['LEFT','RIGHT']: raise ValueError('Invalid AR direction.')
            elif k=='arTerritory':
                if v not in ['OWN','OPP']: raise ValueError('Invalid field territory.')
            elif k=='arFieldGoal': v=bounded_text(v,20)
            elif k=='overtimePeriod':
                v=int(v)
                if not 1<=v<=99: raise ValueError('Overtime number must be between 1 and 99.')
            elif k=='quarter':
                if v not in ['1ST','2ND','3RD','4TH','OT','HALF','FINAL']: raise ValueError('Invalid quarter.')
            elif k=='bottomStatus':
                if v=='OT': v='LIVE'
                if v not in ['LIVE','HALFTIME','FINAL','FINAL/OT','END OF REGULATION']: raise ValueError('Invalid bottom-strip status.')
            elif k=='down':
                if v in ['KICK','PAT']: v='1ST'
                if v not in ['1ST','2ND','3RD','4TH','2ND DOWN','3RD DOWN','4TH DOWN']: raise ValueError('Invalid down.')
            elif k in ['distance','ballOn']: v=bounded_text(v,10)
            else: raise ValueError('Invalid game field.')
            if k=='quarter': g['bottomStatus']={'HALF':'HALFTIME','FINAL':'FINAL'}.get(v,'LIVE')
            g[k]=v
            if k=='showPlayClock': g.pop('playClockHideAt',None)
    elif action=='play_clock_preset':
        seconds=int(p['seconds'])
        if not 1<=seconds<=99: raise ValueError('Play clock preset must be 1–99 seconds.')
        c=g['playClock']
        if c['running'] and remaining(c)>0 and c.get('preset')==seconds:
            _update('clock',{'key':'playClock','running':False})
        else:
            c['preset']=seconds
            _update('clock',{'key':'playClock','seconds':seconds,'running':True})
    elif action=='clock':
        key=p.get('key','clock')
        if key not in ['clock','playClock']: raise ValueError('Invalid clock.')
        c=g[key];now=time.time(); value=remaining(c)
        if 'seconds' in p:
            value=float(p['seconds'])
            if not math.isfinite(value) or not 0<=value<=5999: raise ValueError('Clock must be between 0:00 and 99:59.')
        c.update(remaining=value,anchor=now,running=bool(p.get('running',c['running'])) and value>0)
        if key=='playClock':
            if c['running']:
                g['showPlayClock']=True;g.pop('playClockHideAt',None)
                if 'seconds' in p or not g.get('playClockRevealId'): g['playClockRevealId']=g.get('playClockRevealId',0)+1
            elif g['showPlayClock']:
                g['playClockHideAt']=now+2

    elif action=='team':
        t=STATE['teams'][side]
        p=dict(p)
        if p.get('name',t['name'])!=t['name'] and p.get('shortName',t.get('shortName'))==t.get('shortName'):
            p['shortName']=(bounded_text(p['name'],50).split() or [''])[-1]
        for k,v in p.items():
            if k=='team': continue
            if k in ['name','shortName','abbr','record','coach']: t[k]=bounded_text(v,50 if k!='abbr' else 5)
            elif k in ['color','secondary']: t[k]=color(v)
            elif k in ['logo','heroLogo'] and valid_image(v): t[k]=v
            else: raise ValueError('Invalid team field or image. Use PNG, JPEG, or WebP under 2 MB.')
    elif action=='branding':
        for k,v in p.items():
            if k in ['network','competition','venue','city','sponsorName','refereeName','refereeRole','refereeExperience']: STATE['branding'][k]=bounded_text(v,100)
            elif k=='gameStart':
                if v:
                    try: date=datetime.fromisoformat(str(v).replace('Z','+00:00'))
                    except ValueError: raise ValueError('Enter a valid game date and time.')
                    if date.tzinfo is None: raise ValueError('Game time must include its timezone.')
                    v=date.astimezone(timezone.utc).isoformat()
                STATE['branding'][k]=v
            elif k=='stateAbbr':
                value=str(v).strip().upper()
                if value and (len(value)!=2 or not value.isascii() or not value.isalpha()): raise ValueError('Use a two-letter state abbreviation, such as TX.')
                STATE['branding'][k]=value
            elif k in ['networkLogo','sponsorLogo','secondaryLogo','introLogo','conferenceLogo'] and valid_image(v): STATE['branding'][k]=v
            elif k=='conferenceColorMode':
                if v not in ['auto','manual']: raise ValueError('Choose automatic or manual logo color.')
                STATE['branding'][k]=v
            elif k in ['accent','sponsorColor','conferenceColor','conferenceAutoColor']: STATE['branding'][k]=color(v)
            elif k=='crew':
                if not isinstance(v,list) or len(v)>50: raise ValueError('Use up to 50 crew members.')
                clean=[];ids=set()
                for row in v:
                    if not isinstance(row,dict): raise ValueError('Invalid crew member.')
                    member={key:bounded_text(row.get(key,''),120) for key in ['id','name','role']}
                    if not member['id'] or member['id'] in ids or not member['name'].strip(): raise ValueError('Crew members need unique IDs and names.')
                    ids.add(member['id']);clean.append(member)
                STATE['branding']['crew']=clean
            elif k=='networkBadgeScale': STATE['branding'][k]=max(.5,min(2,float(v)))
            elif k=='bugScale': STATE['branding'][k]=max(.65,min(1.4,float(v)))
            elif k=='bugBottom': STATE['branding'][k]=max(20,min(240,int(v)))
            else: raise ValueError('Invalid branding setting.')
    elif action=='roster':
        rows=p['players']
        if not isinstance(rows,list) or not 0<=len(rows)<=100: raise ValueError('Roster must have 0–100 players.')
        ids=set();clean=[]
        for row in rows:
            r={k:bounded_text(row.get(k,''),120 if k=='id' else 80 if k=='name' else 30) for k in ['id','name','number','position']}
            if not r['id'] or r['id'] in ids or not r['name']: raise ValueError('Players need unique IDs and names.')
            ids.add(r['id']);r['photo']=row.get('photo','')
            if not valid_image(r['photo']): raise ValueError('Invalid player photo.')
            stats=row.get('stats',{})
            if not isinstance(stats,dict) or len(stats)>4: raise ValueError('Use up to four player stats.')
            r['stats']={bounded_text(k,16):bounded_text(v,24) for k,v in stats.items()}
            previous=next((x for x in STATE['teams'][side]['roster'] if x['id']==r['id']),{})
            for key in ['sourceId','seasonStats','statsStatus','status','sourceUrl','statsSource','statsSeason','statsFetchedAt','photoSource','rosterGroup','rosterFetchedAt','injuries']:
                if key in previous:r[key]=copy.deepcopy(previous[key])
            r['rookie']=row.get('rookie',previous.get('rookie',False))
            if type(r['rookie']) is not bool: raise ValueError('Rookie must be on or off.')
            clean.append(r)
        lu=STATE['lineups'][side]
        assigned=set(lu['offense']+lu['defense']+[lu['quarterback']])
        for group in ['offense','defense']: lu[group]=[i if i in ids else '' for i in lu[group]]
        if lu['quarterback'] not in ids: lu['quarterback']=''
        lu['specialTeams']={k:v if v in ids else '' for k,v in lu.get('specialTeams',{}).items()}
        STATE['teams'][side]['roster']=clean
        clear_removed_people248(side,ids)
    elif action=='staff':
        rows=p.get('members',[])
        if not isinstance(rows,list) or len(rows)>50: raise ValueError('Use up to 50 staff members.')
        clean=[{k:bounded_text(row.get(k,''),120) for k in ['id','name','role','detail']} for row in rows]
        if any(not r['id'] or not r['name'] or not r['role'] for r in clean) or len({r['id'] for r in clean})!=len(clean): raise ValueError('Staff need unique IDs, names and roles.')
        previous={r['id']:r for r in STATE['teams'][side].get('staff',[])}
        for member,row in zip(clean,rows):
            old=previous.get(member['id'],{})
            member['photo']=row.get('photo',old.get('photo',''))
            if not valid_image(member['photo']):raise ValueError('Invalid coach photo.')
            if old.get('photoSource'):member['photoSource']=old['photoSource']
        STATE['teams'][side]['staff']=clean
    elif action=='lineup':
        lu=copy.deepcopy(STATE['lineups'][side]);ids={x['id'] for x in STATE['teams'][side]['roster']}
        for k,v in p.items():
            if k=='team': continue
            if k=='rookies':
                if not isinstance(v,dict) or not set(v).issubset(ids) or any(type(flag) is not bool for flag in v.values()): raise ValueError('Choose rookie status for roster players.')
                continue
            if k=='formation':
                if v not in FORMATION_LABELS: raise ValueError('Invalid formation.')
            elif k in ['offense','defense']:
                if not isinstance(v,list) or len(v)!=(10 if k=='offense' else 11) or len(set(x for x in v if x))!=len([x for x in v if x]) or not set(v).issubset(ids|{''}): raise ValueError('Select a different roster player in each slot.')
            elif k=='specialTeams':
                if not isinstance(v,dict) or set(v)-{'kicker','punter','holder','longSnapper','kickReturner','puntReturner'} or any(x not in ids|{''} for x in v.values()): raise ValueError('Choose special teams players from this team.')
                v={**lu.get('specialTeams',{}),**v}
            elif k=='quarterback':
                if v not in ids|{''}: raise ValueError('Select a quarterback.')
            else: raise ValueError('Invalid lineup field.')
            lu[k]=v
        if lu['quarterback'] and lu['quarterback'] in lu['offense']: raise ValueError('Quarterback must be separate from the ten offensive players.')
        STATE['lineups'][side]=lu
        if set(p)-{'team','rookies'}:STATE['teams'][side]['lineupSource']='manual'
        for player in STATE['teams'][side]['roster']:
            if player['id'] in p.get('rookies',{}): player['rookie']=p['rookies'][player['id']]
    elif action=='preview':
        current=STATE['preview'];kind=p.get('type',current['type']);kind={'matchupfull':'matchup','finalboard':'final'}.get(kind,kind)
        if kind not in GRAPHICS: raise ValueError('Invalid graphic.')
        target_team=p.get('team',current.get('team','away'))
        library=STATE['program'].setdefault('cueLibrary',{})
        library[cue_key(current)]=copy.deepcopy(current)
        style=p.get('transitionStyle',current.get('transitionStyle','team') if current['type']=='transition' else STATE['program'].get('lastTransitionStyle','team'))
        division=p.get('divisionId',current.get('divisionId','NFC EAST'))
        key=cue_key({'type':kind,'team':target_team,'transitionStyle':style,'divisionId':division})
        cue=copy.deepcopy(current) if key==cue_key(current) else copy.deepcopy(library.get(key,initial_cue(kind,target_team)))
        if kind=='standings':
            if division not in DIVISION_TEAMS: raise ValueError('Select an NFL division.')
            if key not in library and key!=cue_key(current):
                cue.update(standingsRows=[{'name':name,'wins':0,'losses':0,'ties':0} for name in DIVISION_TEAMS[division]])
            cue.update(divisionId=division,divisionTitle=division)
        if kind=='transition':
            cue['transitionStyle']=style
            STATE['program']['lastTransitionStyle']=style
        if kind=='inspirechange':
            for field,value in CAMPAIGN_DEFAULTS.items():cue.setdefault(field,value)
        cue.setdefault('outTransition',cue.get('transition','auto'))
        for k,v in p.items():
            if k=='type':
                v={'matchupfull':'matchup','finalboard':'final'}.get(v,v)
                if v not in GRAPHICS: raise ValueError('Invalid graphic.')
            elif k=='team':
                if v not in ['away','home']: raise ValueError('Invalid team.')
            elif k in ['transition','outTransition']:
                v={'cut':'auto','rail':'auto'}.get(v,v)
                if v not in (['auto','fade','pattern','teamwall','networkwall'] if kind=='transition' else ['auto','fade']): raise ValueError('Invalid transition.')
            elif k=='campaignLayout':
                if v not in ['ribbon','compact']:raise ValueError('Choose a campaign layout.')
            elif k=='campaignAlign':
                if v not in ['left','center']:raise ValueError('Choose left or center alignment.')
            elif k=='campaignImageMode':
                if v not in ['qr','art']:raise ValueError('Choose QR code or artwork.')
            elif k in ['campaignPrimary','campaignAccent','campaignText']:v=color(v)
            elif k=='campaignScale':
                if isinstance(v,bool):raise ValueError('Use a number for campaign sizing.')
                v=float(v)
                if not math.isfinite(v) or not 70<=v<=130:raise ValueError('Use a number between 70 and 130.')
            elif k=='campaignImageSize':
                if isinstance(v,bool):raise ValueError('Use a whole number for image size.')
                v=float(v)
                if not math.isfinite(v) or not v.is_integer() or not 96<=v<=140:raise ValueError('Use a whole number between 96 and 140.')
                v=int(v)
            elif k=='campaignHeadline':
                v=bounded_text(v,120).replace('\r\n','\n').replace('\r','\n')
                if len(v.split('\n'))>3 or any(ord(c)<32 and c!='\n' for c in v):raise ValueError('Use up to three headline lines.')
            elif k in ['campaignKicker','campaignMessage','campaignFooter']:
                v=bounded_text(v,240 if k=='campaignMessage' else 120)
                if any(ord(c)<32 for c in v):raise ValueError('Use a single line for this campaign text.')
            elif k in ['campaignLogo','campaignImage']:
                if v!='':v=asset_source(v,upload=True)
            elif k in ['newsLabel','newsShowLogo','newsTeamColor']:
                if isinstance(v,str): v=v=='true'
                if type(v) is not bool: raise ValueError('Invalid news toggle.')
            elif k=='newsArt':
                if v not in ['team','player','duo','network','none']: raise ValueError('Choose news artwork.')
            elif k=='newsText': v=bounded_text(v,400)
            elif k in ['splitSource1','splitSource2']:
                if v not in ['none','camera','video','video_url','browser','capture']:raise ValueError('Choose a split-view source.')
            elif k in ['splitUrl1','splitUrl2']:v=split_source_url(v)
            elif k in ['splitCapture1','splitCapture2']:
                v=bounded_text(v,100)
                if v and not re.fullmatch(r'capture-[A-Za-z0-9_-]+',v):raise ValueError('Choose a browser tab or window again.')
            elif k=='sponsorPickLayout':
                if v not in ['matchup','playerstat']:raise ValueError('Choose a sponsor pick layout.')
            elif k=='sponsorPickSide':
                if v not in ['both','away','home']:raise ValueError('Choose sponsor pick team logos.')
            elif k=='sponsorPickFooter':v=bounded_text(v,400)
            elif k in ['sponsorPickName','sponsorPickMatchup','sponsorPickLine','sponsorPickStat']:v=bounded_text(v,160)
            elif k in ['splitCamera1','splitCamera2','splitVideo1','splitVideo2','splitLabel1','splitLabel2']:v=bounded_text(v,200)
            elif k in ['teaserTeamText','teaserPositionText']:v=bounded_text(v,100)
            elif k=='teaserPlayback':
                if v not in ['hold','timed']: raise ValueError('Choose Hold or Timed.')
            elif k=='teaserSeconds':
                v=float(v)
                if not math.isfinite(v) or not 1<=v<=120: raise ValueError('Use 1–120 seconds.')
            elif k in ['teaserTeam','teaserPosition']:
                if isinstance(v,str):v=v=='true'
                if type(v) is not bool:raise ValueError('Invalid teaser option.')
            elif k=='storyLabelMode':
                if v not in ['NEXT','COMING UP','LATER','CUSTOM']: raise ValueError('Choose a teaser label.')
            elif k=='storyLabelCustom': v=bounded_text(v,80)
            elif k in ['newsPlayerId','newsSecondPlayerId','featureContext','featureText','featureFooter','countdownLabel']: v=bounded_text(v,160)
            elif k=='sideStatsLayout':
                if v not in ['qb','rushing','receiving','rushing-qb','receiving-qb']: raise ValueError('Invalid side stats layout.')
            elif k in ['sideCount','sideYards','sideTD']:
                v=int(v)
                if not (-999 if k=='sideYards' else 0)<=v<=9999: raise ValueError('Invalid player stat value.')
            elif k=='sidePlayerId':
                v=bounded_text(v,120)
                if v and not any(x['id']==v for x in STATE['teams'][target_team]['roster']): raise ValueError('Choose a player from the selected team.')
            elif k=='qbIntroMode':
                if v not in ['feature','season']: raise ValueError('Choose featured text or season stats.')
            elif k in ['qbSeasonComp','qbSeasonAtt','qbSeasonYards','qbSeasonTD','qbSeasonINT']:
                v=int(v)
                if not (-9999 if k=='qbSeasonYards' else 0)<=v<=99999: raise ValueError('Invalid season total.')
            elif k=='timeoutNumber':
                v=int(v)
                if v not in [0,1,2,3]: raise ValueError('Choose automatic or timeout 1, 2 or 3.')
            elif k=='lineupGroup':
                v=int(v)
                if not 0<=v<=2: raise ValueError('Choose lineup group 0, 1, or 2.')
            elif k=='lineupPhase':
                if v not in ['title','players']: raise ValueError('Choose title or players.')
            elif k=='situationKind':
                if v not in ['fieldgoal','kicker','punt','third','fourth']: raise ValueError('Invalid situational graphic.')
            elif k=='breakLayout':
                if v not in ['small','large','stinger']: raise ValueError('Invalid break layout.')
            elif k=='coachLayout':
                if v not in ['dock','ribbon']: raise ValueError('Choose scorebug dock or full-width coach ribbon.')
            elif k in ['drivePlays','driveYards','attemptDistance','kickerMade','kickerAttempts','kickerLong','conversions','attempts']:
                v=int(v)
                if not 0<=v<=999: raise ValueError('Use a number between 0 and 999.')
            elif k=='conversionDistances':
                if isinstance(v,str): v=[x.strip() for x in v.split(',') if x.strip()]
                if not isinstance(v,list) or len(v)>999: raise ValueError('Use up to 999 attempt distances.')
                v=[float(x) for x in v]
                if any(not math.isfinite(x) or x<0 or x>100 for x in v): raise ValueError('Attempt distances must be 0–100 yards.')
            elif k in ['qbContextYellow','tier1Yellow','tier2Yellow','tier3Yellow']:
                if isinstance(v,str): v=v=='true'
                if type(v) is not bool: raise ValueError('Invalid highlight toggle.')
            elif k=='divisionId':
                if v not in DIVISION_TEAMS: raise ValueError('Select an NFL division.')
            elif k=='standingsRows':
                if isinstance(v,str):
                    v=[dict(zip(['name','wins','losses','ties'],line.split('|'))) for line in v.splitlines() if line.strip()]
                if not isinstance(v,list) or len(v)>8: raise ValueError('Use up to eight standings rows.')
                v=[{'name':bounded_text(row.get('name','').strip(),40),**{key:max(0,min(99,int(row.get(key,0) or 0))) for key in ['wins','losses','ties']}} for row in v]
            elif k in ['tier1Away','tier1Home','tier2Away','tier2Home','tier3Away','tier3Home','refereeName','refereeRole','refereeExperience','tier1','tier2','tier3','tierBottom','divisionTitle','conversionLayout','flagVariant','penaltyType','penaltyPlayer','penaltyDetail','transitionStyle','transitionTitle','transitionPerson','transitionDetail','transitionDuration']:
                v=bounded_text(v,160)
            elif k=='announcerCount':
                v=int(v)
                if v not in [2,3,4]: raise ValueError('Choose two, three or four crew members.')
            elif k=='announcerStyle':
                if v not in ['stacked','roles']: raise ValueError('Choose stacked names or names with roles.')
            elif k=='announcerBadge':
                if v not in ['network','none']: raise ValueError('Choose broadcast badge or no badge.')
            elif k=='rosterPage':
                v=int(v)
                if not 1<=v<=4: raise ValueError('Roster page must be between 1 and 4.')
            elif k in ['qbComp','qbAtt','qbYards','qbTD','qbINT']:
                v=int(v)
                if not 0<=v<=9999: raise ValueError('QB stats must be between 0 and 9999.')
            elif k=='storyImage':
                if not valid_image(v):raise ValueError('Choose PNG, JPEG or WebP under 2 MB')
            elif k=='stats':
                if not isinstance(v,list) or len(v)>6: raise ValueError('Use up to six comparison rows.')
                v=[{f:bounded_text(x.get(f,''),40) for f in ['label','away','home']} for x in v]
            elif k in ['weatherHumidity','weatherIcon','extraBadge','title','subtitle','event','period','nextAway','nextHome','nextTime','playerId','leftName','leftRole','centerName','centerRole','rightName','rightRole','reporterRole','sponsorTitle','sponsorSubtitle','sponsorNext','weatherTemp','weatherWind','weatherForecast','reporterName','qbValue','qbLabel','qbDetail','qbSeasonLabel','staffId','staffName','staffRole','staffDetail','spotlightDetail','lowerContext','lowerContextText','situationDetail','breakHeadline','breakDetail','driveTime','driveResult','driveNote','kickerId','kickerContext']: v=bounded_text(v,120)
            else: raise ValueError('Invalid graphic field.')
            cue[k]=v
        if kind=='announcers' and 'announcerCount' in p:
            # Adding a position may use Show Setup crew. Keep left/right and any
            # saved or explicitly submitted name/role exactly as configured.
            slots=[('center',2)] if cue['announcerCount']==3 else [('reporter',2),('staff',3)] if cue['announcerCount']==4 else []
            crew=STATE['branding'].get('crew',[])
            for slot,index in slots:
                name_key,role_key=slot+'Name',slot+'Role'
                placeholder='REPORTER NAME' if slot=='reporter' else ''
                if name_key in p or cue.get(name_key,'').strip() not in ['',placeholder]:continue
                member=crew[index] if index<len(crew) else {}
                cue[name_key]=member.get('name','')
                if role_key not in p and cue.get(role_key,'') in ['', 'HEAD COACH' if slot=='staff' else '']:
                    cue[role_key]=member.get('role','')
        if cue.get('type')=='quarterback' and cue.get('qbIntroMode')=='season':
            if cue.get('qbSeasonComp',0)>cue.get('qbSeasonAtt',0) or cue.get('qbSeasonTD',0)>cue.get('qbSeasonComp',0) or cue.get('qbSeasonINT',0)>cue.get('qbSeasonAtt',0): raise ValueError('Completions and interceptions cannot exceed attempts; touchdowns cannot exceed completions.')
        if cue.get('type')=='situation' and cue.get('conversions',0)>cue.get('attempts',0): raise ValueError('Conversions cannot exceed attempts.')
        if cue.get('type')=='qbstats' and cue.get('qbComp',0)>cue.get('qbAtt',0): raise ValueError('Completions cannot exceed attempts.')
        if cue.get('situationKind')=='kicker' and cue.get('kickerMade',0)>cue.get('kickerAttempts',0): raise ValueError('Made field goals cannot exceed attempts.')
        if cue.get('kickerId') and not any(x['id']==cue['kickerId'] and x['position']=='K' for x in STATE['teams'][target_team]['roster']): raise ValueError('Select a kicker from this team.')
        if kind=='matchup': cue['transition']='fade'
        STATE['preview']=cue
        library[cue_key(cue)]=copy.deepcopy(cue)
    elif action=='update_live':
        if STATE['preview']['type']=='countdown':
            if not STATE['program'].get('countdown',{}).get('visible'): raise ValueError('Show the countdown before updating it on air.')
            STATE['program']['countdown']={**copy.deepcopy(STATE['preview']),'visible':True}
            return
        if STATE['preview']['type']=='qbstats':
            if not STATE['program'].get('qbStats',{}).get('visible'): raise ValueError('Show QB stats before updating them on air.')
            STATE['program']['qbStats']={**copy.deepcopy(STATE['preview']),'visible':True}
            return
        if STATE['preview']['type'] != STATE['program']['graphic']['type']: raise ValueError('Take this graphic live before updating it on air.')
        if STATE['program'].get('timedGraphic',{}).get('takeId')==STATE['program']['takeId']: raise ValueError('This timed bumper must finish. Take the edited preset to replay it.')
        STATE['program']['graphic']=copy.deepcopy(STATE['preview'])
    elif action=='lineup_step':
        # A running sequence advances Program without changing the operator's editor.
        if p.get('expectedTakeId') != STATE['program']['takeId']:
            raise ValueError('Lineup playback was replaced by another graphic.')
        cue=p.get('cue',{})
        if not isinstance(cue,dict) or cue.get('type') not in ['offense','defense']:
            raise ValueError('Invalid lineup cue.')
        selected=copy.deepcopy(STATE['preview'])
        try:
            _update('preview',cue)
            _update('take',{})
        finally:
            STATE['preview']=selected
    elif action=='take':
        if STATE['preview']['type']=='countdown':
            if not STATE['branding'].get('gameStart'): raise ValueError('Set the game date and time in Show Setup first.')
            STATE['program']['countdown']={**copy.deepcopy(STATE['preview']),'visible':True}
            return
        if STATE['preview']['type']=='qbstats':
            STATE['program']['qbStats']={**copy.deepcopy(STATE['preview']),'visible':True}
            return
        if STATE['preview']['type']=='scorebug': STATE['program']['bug']=True
        STATE['program']['graphic']=copy.deepcopy(STATE['preview']);STATE['program']['takeId']+=1
        STATE['program'].pop('timedGraphic',None)
        if STATE['preview']['type']=='transition':
            cue=STATE['program']['graphic']
            if cue.get('transition')=='fade': cue['transition']='auto'
            if cue.get('outTransition')=='fade': cue['outTransition']='auto'
            style=cue.get('transition') if cue.get('transition') in ['pattern','teamwall','networkwall'] else cue.get('transitionStyle','team')
            duration={'conference':1.05,'matchup':1.2,'pattern':0.85,'teamwall':1.05,'networkwall':1.05,'team':1.15,'network':1.15,'person':5.0}.get(style,1.15)
            STATE['program']['timedGraphic']={'takeId':STATE['program']['takeId'],'until':time.time()+duration}
            cue['transitionDuration']=str(duration)
    elif action=='hide':
        if STATE['program']['graphic']['type']=='scorebug': STATE['program']['bug']=False
        STATE['program']['graphic']={'type':'none'};STATE['program']['takeId']+=1
    elif action=='countdown_visibility':
        if type(p.get('visible')) is not bool: raise ValueError('Invalid countdown visibility.')
        if p['visible'] and not STATE['branding'].get('gameStart'): raise ValueError('Set the game date and time in Show Setup first.')
        STATE['program'].setdefault('countdown',{})['visible']=p['visible']
    elif action=='qb_stats_visibility':
        if type(p.get('visible')) is not bool: raise ValueError('Invalid QB visibility.')
        STATE['program'].setdefault('qbStats',{'team':'away'})['visible']=p['visible']
    elif action=='watermark':
        if 'visible' in p:STATE['program']['watermark']=bool(p['visible'])
        if 'motion' in p:STATE['program']['watermarkMotion']='fade' if p['motion']=='fade' else 'auto'
    elif action=='bug':
        STATE['program']['bug']=bool(p['visible'])
        if not p['visible'] and STATE['program']['graphic']['type']=='scorebug': STATE['program']['graphic']={'type':'none'}
    elif action=='clear':
        STATE.setdefault('bottomScores',{}).update(visible=False,feedBugVisible=False)
        STATE['program'].setdefault('countdown',{})['visible']=False
        STATE['program'].setdefault('qbStats',{})['visible']=False
        STATE['program'].update(bug=False,watermark=False,graphic={'type':'none'},takeId=STATE['program']['takeId']+1)
    elif action=='playlist_save':
        rows=p.get('items',[])
        if not isinstance(rows,list) or len(rows)>100: raise ValueError('Use up to 100 playlist items.')
        selected=copy.deepcopy(STATE['preview']);clean=[];ids=set()
        try:
            for row in rows:
                if not isinstance(row,dict) or not isinstance(row.get('cue'),dict): raise ValueError('Invalid playlist item.')
                key=bounded_text(row.get('id',''),80)
                if not key or key in ids: raise ValueError('Playlist items need unique IDs.')
                ids.add(key)
                seconds=float(row.get('seconds',8))
                if not math.isfinite(seconds) or seconds<1 or seconds>300: raise ValueError('Hold time must be 1–300 seconds.')
                _update('preview',row['cue'])
                clean.append({'id':key,'name':bounded_text(row.get('name','Graphic'),100),'seconds':seconds,'cue':copy.deepcopy(STATE['preview'])})
        finally: STATE['preview']=selected
        STATE['program']['playlist']=clean
    elif action=='playlist_take':
        item=next((x for x in STATE['program'].get('playlist',[]) if x['id']==p.get('id')),None)
        if not item: raise ValueError('Playlist item no longer exists.')
        _update('preview',copy.deepcopy(item['cue']))
        _update('take',{})
    elif action=='transition_preset':
        presets=STATE['program'].setdefault('transitionPresets',{})
        key=bounded_text(p.get('id',''),80)
        if not key: raise ValueError('Preset needs an ID.')
        if p.get('delete'):
            presets.pop(key,None)
        elif p.get('load'):
            if key not in presets: raise ValueError('Preset not found.')
            update('preview',copy.deepcopy(presets[key]['cue']))
        else:
            if STATE['preview']['type']!='transition': raise ValueError('Select a transition first.')
            if key not in presets and len(presets)>=40: raise ValueError('Use up to 40 transition presets.')
            presets[key]={'name':bounded_text(p.get('name','Transition'),60),'cue':copy.deepcopy(STATE['preview'])}
    elif action=='reset_show':
        if p.get('confirm')!='CLEAR SHOW': raise ValueError('Type CLEAR SHOW to reset all show data.')
        assets=copy.deepcopy(STATE['assetLibrary'])
        fresh=default_state();fresh['assetLibrary']=assets
        for team in fresh['teams'].values():
            team.update(name='',shortName='',abbr='',record='',logo='',heroLogo='',coach='',color='#163044',secondary='#81929c',roster=[])
        for lu in fresh['lineups'].values(): lu.update(offense=['']*10,defense=['']*11,quarterback='',specialTeams={k:'' for k in lu['specialTeams']})
        for team in fresh['teams'].values(): team['staff']=[]
        fresh['branding'].update(network='',competition='',venue='',networkLogo='',sponsorName='',sponsorLogo='',secondaryLogo='',introLogo='')
        fresh['program'].update(emptyShow=True,bug=False,watermark=False,graphic={'type':'none'},qbStats={'visible':False,'team':'away'},cueLibrary={})
        fresh['preview']=initial_cue('scorebug')
        fresh['preview']={'type':'scorebug','team':'away','transition':'auto','outTransition':'auto','stats':[]}
        revision=STATE['revision'];STATE.clear();STATE.update(fresh);STATE['revision']=revision
    elif action=='restore':
        src=p.get('state')
        # Restoring uses the same field validation as live edits; clocks always restore paused.
        if not isinstance(src,dict): raise ValueError('Invalid show file.')
        saved_program=src.get('program',{})
        if not isinstance(saved_program,dict):raise ValueError('Invalid show program.')
        assets=merge_assets(STATE['assetLibrary'],src.get('assetLibrary',{'items':[]}))
        fresh=default_state();fresh['assetLibrary']=assets; STATE.clear();STATE.update(fresh)
        if 'emptyShow' in saved_program:
            if type(saved_program['emptyShow']) is not bool:raise ValueError('Invalid empty-show setting.')
            STATE['program']['emptyShow']=saved_program['emptyShow']
        for side in ['away','home']:
            t=src['teams'][side]
            # Exported teams also carry catalog/migration metadata. Only editable
            # identity fields belong in the normal live-team validation path.
            if not isinstance(t,dict):raise ValueError('Invalid team in show file.')
            update('team',dict(team=side,**{k:v for k,v in t.items() if k in ['name','shortName','abbr','record','coach','color','secondary','logo','heroLogo']}))
            if 'photoCatalogVersion' in t:
                version=t['photoCatalogVersion']
                if type(version) is not int or version<0:raise ValueError('Invalid photo catalog version.')
                STATE['teams'][side]['photoCatalogVersion']=version
            update('staff',{'team':side,'members':t.get('staff',[])})
            for member,row in zip(STATE['teams'][side]['staff'],t.get('staff',[])):
                member.update(restored_person_metadata(row))
            # Validate imported lineups against roster after staging imported IDs.
            STATE['lineups'][side]=copy.deepcopy(src['lineups'][side])
            update('roster',{'team':side,'players':t['roster']})
            for player,row in zip(STATE['teams'][side]['roster'],t['roster']):
                player.update(restored_person_metadata(row))
            update('lineup',dict(team=side,**src['lineups'][side]))
            if t.get('lineupSource') in ['depth-chart','manual','unassigned']:STATE['teams'][side]['lineupSource']=t['lineupSource']
            if isinstance(t.get('catalogId'),str) and t['catalogId'] in LIBRARY.seed:STATE['teams'][side]['catalogId']=t['catalogId']
            if 'catalogVersion' in t:
                if type(t['catalogVersion']) is not int or t['catalogVersion']<0:raise ValueError('Invalid team catalog version.')
                STATE['teams'][side]['catalogVersion']=t['catalogVersion']
            if isinstance(t.get('startingLineup'),dict):STATE['teams'][side]['startingLineup']=clean_lineup(STATE['teams'][side],t['startingLineup'])
            if isinstance(t.get('source'),dict):
                source={}
                for field in ['season','seasonType','fetchedAt','rosterFetchedAt','rosterProviderUpdatedAt','providerUpdatedAt','statsFetchedAt','coachesFetchedAt','roster','coaches','coachCoverage','colors','depthChart','depthChartFetchedAt','depthChartCoverage','lineupSource','offenseFormation','defenseFormation','lineupNote']:
                    value=t['source'].get(field)
                    if value is None:continue
                    if field=='season' and type(value) is int:source[field]=value
                    elif isinstance(value,str):
                        value=bounded_text(value,600)
                        if field in ['roster','coaches','colors','depthChart'] and urlparse(value).scheme!='https':continue
                        source[field]=value
                STATE['teams'][side]['source']=source
        if isinstance(src.get('bottomScores'),dict):
            update('bottom_scores',{k:v for k,v in src['bottomScores'].items() if k in ['league','leagues','date','auto','playerStats','titleCards','titlesEnabled','leagueTitleCards','leagueNetworks','feedBugGameId']})
            STATE['bottomScores'].update(visible=False,feedBugVisible=False,games=[],holdAt=0,updatedAt=0)
        update('branding',src['branding']);gg=src['game']
        if not isinstance(gg,dict):raise ValueError('Invalid game in show file.')
        update('game',{k:v for k,v in gg.items() if k in ['flag','showPlayClock','showDownDistance','showInfo','showBallPosition','possession','arDirection','arTerritory','arFieldGoal','overtimePeriod','quarter','bottomStatus','down','distance','ballOn']})
        for side in ['away','home']:
            update('score',{'team':side,'value':gg['scores'][side]});update('timeout',{'team':side,'value':gg['timeouts'][side]})
        for key in ['clock','playClock']: update('clock',{'key':key,'seconds':gg[key]['remaining'],'running':False})
        # Pausing an on-air play clock normally schedules a hide. Import has no
        # on-air clock, so retain its configured visibility without a stale timer.
        STATE['game'].pop('playClockHideAt',None)
        if 'preset' in gg['playClock']:
            preset=gg['playClock']['preset']
            if type(preset) is not int or not 1<=preset<=99:raise ValueError('Invalid play clock preset.')
            STATE['game']['playClock']['preset']=preset
        saved_presets=saved_program.get('transitionPresets',{})
        if not isinstance(saved_presets,dict) or len(saved_presets)>40:raise ValueError('Invalid transition presets.')
        for key,preset in saved_presets.items():
            if not isinstance(preset,dict) or not isinstance(preset.get('cue'),dict) or preset['cue'].get('type')!='transition':raise ValueError('Invalid transition preset.')
            update('preview',preset['cue'])
            update('transition_preset',{'id':key,'name':preset.get('name','Transition')})
        saved_library=saved_program.get('cueLibrary',{})
        if not isinstance(saved_library,dict) or len(saved_library)>100: raise ValueError('Invalid graphics library.')
        validated_library={}
        for saved_cue in saved_library.values():
            if not isinstance(saved_cue,dict): raise ValueError('Invalid saved graphic.')
            update('preview',saved_cue)
            validated_library[cue_key(STATE['preview'])]=copy.deepcopy(STATE['preview'])
        saved_qb=saved_program.get('qbStats',{})
        if not isinstance(saved_qb,dict):raise ValueError('Invalid QB stats graphic.')
        if saved_qb.get('type')=='qbstats':
            update('preview',{k:v for k,v in saved_qb.items() if k!='visible'})
            STATE['program']['qbStats']={**copy.deepcopy(STATE['preview']),'visible':False}
        saved_countdown=saved_program.get('countdown',{})
        if not isinstance(saved_countdown,dict):raise ValueError('Invalid countdown graphic.')
        if saved_countdown.get('type')=='countdown':
            update('preview',{k:v for k,v in saved_countdown.items() if k!='visible'})
            STATE['program']['countdown']={**copy.deepcopy(STATE['preview']),'visible':False}
        update('playlist_save',{'items':saved_program.get('playlist',[])})
        update('preview',src['preview'])
        # Validation above uses preview editing, but older playlist/on-air cues
        # must not replace the operator's newer saved graphic-library settings.
        STATE['program']['cueLibrary']=validated_library
        STATE['program']['cueLibrary'][cue_key(STATE['preview'])]=copy.deepcopy(STATE['preview'])
        if 'lastTransitionStyle' in saved_program:STATE['program']['lastTransitionStyle']=bounded_text(saved_program['lastTransitionStyle'],160)
        if 'watermarkMotion' in saved_program:
            motion=saved_program['watermarkMotion']
            if motion not in ['auto','fade']:raise ValueError('Invalid network motion.')
            update('watermark',{'motion':motion})
        selections=src.get('teamSelections',{})
        if not isinstance(selections,dict) or set(selections)-{'away','home'}:raise ValueError('Invalid saved team selections.')
        linked={}
        for side,key in selections.items():
            key=bounded_text(key,120)
            # A backup can move to a browser with a different custom-team library.
            # Keep the imported team detached when its saved-library entry is absent.
            if key not in LIBRARY.teams:continue
            if key in linked.values():raise ValueError('The same saved team cannot fill both sides.')
            linked[side]=key
        if linked:STATE['teamSelections']=linked
        for key in ['scoreNotice','scoreNotices','timeoutNotice']:STATE['program'].pop(key,None)
        STATE['program'].update(bug=False,watermark=False,graphic={'type':'none'})
        # The imported team is now the selected saved team. Persist its imported
        # identity, roster and manual lineup so reselecting it cannot discard them.
        for side,key in linked.items():
            team=LIBRARY.get(key);team.update(copy.deepcopy(STATE['teams'][side]));team['lineup']=copy.deepcopy(STATE['lineups'][side]);LIBRARY.put(team)
    else: raise ValueError('Unknown action.')


def pages_snapshot():
    ensure_assets()
    migrate_score_leagues238()
    return json.dumps({'state':STATE,'library':LIBRARY.overrides})

def pages_request(raw):
    request=json.loads(raw);endpoint=request.get('endpoint');query=request.get('query',{})
    try:
        ensure_assets()
        expire_timed_graphic();expire_play_clock()
        if endpoint=='teams':
            key=query.get('id','')
            data=catalog_assets247() if str(query.get('assets',''))=='1' else LIBRARY.get(key) if key else {'teams':LIBRARY.summaries(),'selected':STATE.get('teamSelections',{})}
        elif endpoint in ['state','export']:
            migrate_score_leagues238()
            if endpoint=='state' and str(query.get('since',''))==str(STATE['revision']):return json.dumps({'status':204})
            data=copy.deepcopy(STATE)
            if endpoint=='export':
                for key in ['clock','playClock']:data['game'][key].update(remaining=remaining(STATE['game'][key]),running=False,anchor=time.time())
            data['serverTime']=time.time()
        elif endpoint=='action':
            body=request['body']
            if body.get('revision')!=STATE['revision']:return json.dumps({'status':409,'data':{'error':'Another control changed the show. Try again.'}})
            before=copy.deepcopy(STATE);library_before=copy.deepcopy(LIBRARY.overrides);teams_before=copy.deepcopy(LIBRARY.teams)
            try:
                update(body['action'],body.get('payload',{}));STATE['revision']=before['revision']+1;save()
            except Exception:
                STATE.clear();STATE.update(before);LIBRARY.overrides=library_before;LIBRARY.teams=teams_before
                raise
            data=copy.deepcopy(STATE);data['serverTime']=time.time()
        else:raise ValueError('Unknown browser endpoint')
        return json.dumps({'status':200,'data':data})
    except (ValueError,KeyError,TypeError,OverflowError) as error:return json.dumps({'status':400,'data':{'error':str(error)}})
