"""Persistent reusable teams. Seed catalog remains separate from operator edits."""
import copy,hashlib,json,uuid
from pathlib import Path

CATALOG_VERSION=247
FORMATIONS={'4-3-4','3-4-4','4-2-5','3-3-5','5-2-4','4-1-6'}
SPECIAL_POSITIONS={'kicker':'K','punter':'P','longSnapper':'LS','holder':None,'kickReturner':None,'puntReturner':None}
TEAM_FIELDS={'name':'','shortName':'','abbr':'','color':'','secondary':'','logo':'','heroLogo':'','coach':'','record':''}
PERSON_FIELDS={'roster':{'name':'','number':'','position':'','photo':'','stats':{},'rookie':False},'staff':{'name':'','role':'','detail':'','photo':''}}

def field_digest(value):
 return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()

def clean_lineup(t,lineup):
 """Retain only valid roster references; never choose a player from roster order."""
 lineup=lineup if isinstance(lineup,dict) else {}
 ids={p['id'] for p in t.get('roster',[]) if isinstance(p,dict) and p.get('id')}
 def member(value):return value if isinstance(value,str) and value in ids else ''
 def group(name,count,excluded=()):
  values=lineup.get(name,[]);values=values if isinstance(values,list) else []
  result=[];used=set(excluded)
  for i in range(count):
   value=member(values[i] if i<len(values) else '')
   if value in used:value=''
   if value:used.add(value)
   result.append(value)
  return result
 qb=member(lineup.get('quarterback',''))
 special=lineup.get('specialTeams',{});special=special if isinstance(special,dict) else {}
 return {'formation':lineup.get('formation') if lineup.get('formation') in FORMATIONS else '4-3-4',
         'offense':group('offense',10,[qb]),'defense':group('defense',11),'quarterback':qb,
         'specialTeams':{key:member(special.get(key,'')) for key in SPECIAL_POSITIONS}}

def published_lineup(t):
 """Only an attributed depth chart is eligible for automatic starter assignment."""
 source=t.get('source',{})
 if not isinstance(source,dict) or not source.get('depthChart') or not isinstance(t.get('startingLineup'),dict):return None
 lineup=clean_lineup(t,t['startingLineup'])
 if not any(lineup['offense']+lineup['defense']+[lineup['quarterback']]+list(lineup['specialTeams'].values())):return None
 return lineup

def complete_lineup(t,starters,saved=None):
 """A missing chart slot must not erase an existing valid assignment."""
 result=copy.deepcopy(starters);saved=clean_lineup(t,saved)
 for group in ['offense','defense']:
  used=set(result[group])
  if group=='offense':used.add(result['quarterback'])
  for i,value in enumerate(saved[group]):
   if not result[group][i] and value and value not in used:result[group][i]=value;used.add(value)
 if not result['quarterback'] and saved['quarterback'] not in result['offense']:result['quarterback']=saved['quarterback']
 for key,value in saved['specialTeams'].items():
  if not result['specialTeams'][key]:result['specialTeams'][key]=value
 return clean_lineup(t,result)

class TeamLibrary:
 def __init__(self,root,data):
  self.path=Path(data)/'team-library.json';self.teams={}
  seed=Path(root)/'catalog'/'nfl-2026.json'
  if not seed.exists():seed=Path(root)/'nfl-2026.json'
  if seed.exists():self.teams={t['id']:t for t in json.loads(seed.read_text())['teams']}
  self.seed=copy.deepcopy(self.teams)
  baseline=Path(root)/'catalog'/'catalog-baseline247.json'
  if not baseline.exists():baseline=Path(root)/'catalog-baseline247.json'
  self.baseline=json.loads(baseline.read_text()).get('teams',{}) if baseline.exists() else {}
  self.overrides=json.loads(self.path.read_text()) if self.path.exists() else {}
  self.reconcile_overrides()
 def reconcile_team(self,key,team):
  """Three-way catalog refresh: retain operator edits and deleted/custom people."""
  current=copy.deepcopy(team);fresh=self.seed.get(key);old=self.baseline.get(key)
  if not fresh or not old or current.get('catalogVersion',0)>=fresh.get('catalogVersion',0):return current
  result=copy.deepcopy(fresh)
  for field,default in TEAM_FIELDS.items():
   if field_digest(current.get(field,default))!=old.get('fields',{}).get(field):result[field]=copy.deepcopy(current.get(field,default))
  for group,fields in PERSON_FIELDS.items():
   previous={p['id']:p for p in current.get(group,[]) if p.get('id')}
   incoming={p['id']:p for p in fresh.get(group,[]) if p.get('id')}
   baseline=old.get(group,{});people=[]
   for person in current.get(group,[]):
    pid=person.get('id');before=baseline.get(pid)
    if pid not in incoming:
     if before is None or any(field_digest(person.get(k,v))!=before.get(k) for k,v in fields.items()):people.append(copy.deepcopy(person))
     continue
    if before is None:
     # A user-created identity which happens to reuse a provider ID is still theirs.
     people.append(copy.deepcopy(person));continue
    merged=copy.deepcopy(incoming[pid])
    for field,default in fields.items():
     if field_digest(person.get(field,default))!=before.get(field):merged[field]=copy.deepcopy(person.get(field,default))
    if merged.get('photo')!=incoming[pid].get('photo'):
     if person.get('photoSource'):merged['photoSource']=person['photoSource']
     else:merged.pop('photoSource',None)
    people.append(merged)
   # Do not resurrect personnel which the operator deliberately removed.
   people.extend(copy.deepcopy(person) for pid,person in incoming.items() if pid not in previous and pid not in baseline)
   result[group]=people
  for field,value in current.items():
   if field not in fresh:result[field]=copy.deepcopy(value)
  result['id']=key;result['catalogId']=key;result['catalogVersion']=fresh.get('catalogVersion',CATALOG_VERSION)
  # The three-way merge already handled photos, including an intentionally
  # cleared image. Do not let the legacy one-time filler undo that choice.
  result['photoCatalogVersion']=max(164,int(current.get('photoCatalogVersion',0)))
  result['lineup'],result['lineupSource']=self.lineup_for(result,legacy_lineup=current.get('lineup'))
  return result
 def reconcile_overrides(self):
  self.overrides={key:self.reconcile_team(key,team) for key,team in self.overrides.items()}
  for team in self.overrides.values():self.fill_photos(team)
  self.teams=copy.deepcopy(self.seed);self.teams.update(self.overrides)
 def lineup_for(self,t,force=False,legacy_lineup=None):
  saved=legacy_lineup if legacy_lineup is not None else t.get('lineup')
  mode=t.get('lineupSource','');starters=published_lineup(t)
  if force:
   if starters is None:raise ValueError('No published starting lineup is available for this team.')
   return complete_lineup(t,starters,saved),'depth-chart'
  if saved is not None:
   cleaned=clean_lineup(t,saved)
   if mode=='manual':return cleaned,'manual'
   old=self.baseline.get(t.get('catalogId') or t.get('id'),{})
   inferred=old.get('legacyLineup')
   if mode=='depth-chart' or saved==inferred or not any(cleaned['offense']+cleaned['defense']+[cleaned['quarterback']]+list(cleaned['specialTeams'].values())):
    return (complete_lineup(t,starters,cleaned),'depth-chart') if starters else (cleaned,'unassigned')
   # Pre-versioned saved lineups may be manual. Keep their selections intact.
   return cleaned,'manual'
  return (starters,'depth-chart') if starters else (empty_lineup(t),'unassigned')
 def fill_photos(self,team):
  """Fill missing catalog portraits once; never replace uploads or edited identities."""
  if team.get('photoCatalogVersion',0)>=164:return
  for group in ['roster','staff']:
   source={p['id']:p for t in self.seed.values() for p in t.get(group,[]) if p.get('photo')}
   for person in team.get(group,[]):
    match=source.get(person.get('id'))
    if match and not person.get('photo') and person.get('name','').strip().casefold()==match['name'].strip().casefold():
     person['photo']=match['photo'];person['photoSource']=match.get('photoSource','')
  team['photoCatalogVersion']=164
 def summaries(self):
  return [dict(id=t['id'],name=t['name'],abbr=t['abbr'],color=t['color'],secondary=t['secondary'],players=len(t['roster']),coaches=len(t.get('staff',[])),source=t.get('source',{}),hasStartingLineup=published_lineup(t) is not None,lineupSource=self.lineup_for(t)[1]) for t in sorted(self.teams.values(),key=lambda t:t['name'])]
 def get(self,key):
  if key not in self.teams:raise ValueError('Select a saved team.')
  return copy.deepcopy(self.teams[key])
 def put(self,t):
  t=copy.deepcopy(t);key=t.setdefault('id','custom-'+str(uuid.uuid4()));updated={**self.overrides,key:t}
  tmp=self.path.with_suffix('.tmp');tmp.write_text(json.dumps(updated,ensure_ascii=False));tmp.replace(self.path)
  self.overrides=updated;self.teams[key]=t;return key

def empty_lineup(t):
 def first(pos):
  matches=[p['id'] for p in t['roster'] if p['position']==pos]
  return matches[0] if len(matches)==1 else ''
 return {'formation':'4-3-4','offense':['']*10,'defense':['']*11,'quarterback':first('QB'),'specialTeams':{key:first(pos) if pos else '' for key,pos in SPECIAL_POSITIONS.items()}}
