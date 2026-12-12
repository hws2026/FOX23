#!/usr/bin/env python3
"""Refresh source-backed personnel assets without editing saved shows.

coaches produces a reviewed merge patch, photos produces an asset-field patch,
and manifest inventories the final catalog. Source downloads are cached outside
the package; existing portrait files are never overwritten.
"""
import argparse
import concurrent.futures
import hashlib
import html
import json
import re
import time
import unicodedata
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}


def stamp():
    return datetime.now(timezone.utc).isoformat()


def normalized(value):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', html.unescape(value)).encode('ascii', 'ignore').decode().lower())


def fetch(url):
    parsed = urlsplit(url)
    if parsed.scheme != 'https':
        raise ValueError('HTTPS source required')
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0 FOX23 roster asset refresh'})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(.4 * (attempt + 1))


def image_extension(blob):
    if blob.startswith(b'\x89PNG\r\n\x1a\n'):
        return '.png'
    if blob.startswith(b'\xff\xd8\xff'):
        return '.jpg'
    if blob[:4] == b'RIFF' and blob[8:12] == b'WEBP':
        return '.webp'
    raise ValueError('Source did not return a PNG, JPEG or WebP image')


def save_image(person_id, url):
    blob = fetch(url)
    extension = image_extension(blob)
    # Versioned content hashes preserve old catalog images and custom show links.
    name = person_id + '-247-' + hashlib.sha256(blob).hexdigest()[:12] + extension
    relative = 'assets/headshots/' + name
    path = ROOT / relative
    if not path.exists():
        path.write_bytes(blob)
    return relative


class Cards(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.active = None
        self.rows = []
        self.heading = None

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        is_void = tag in VOID
        if not is_void:
            self.depth += 1
        classes = attrs.get('class','')
        if self.active is None and 'd3-o-person-card--' in classes:
            self.active = {'rootDepth':self.depth,'name':'','role':'','images':[],'profile':attrs.get('href','')}
        if self.active is None:
            return
        if tag in {'h2','h3','h5'}:
            if 'title' in classes or 'name' in classes:
                self.heading = 'name'
            elif 'roofline' in classes:
                self.heading = 'role'
        if tag == 'a' and not self.active['profile'] and attrs.get('href'):
            self.active['profile'] = attrs['href']
        if tag in {'img','source'}:
            for field in ['data-srcset','srcset','data-src','src']:
                source = attrs.get(field,'').split(',')[0].strip().split(' ')[0]
                if source.startswith('https://static.clubs.nfl.com/'):
                    self.active['images'].append(source.replace('/t_lazy/','/'))

    def handle_data(self, data):
        if self.active is not None and self.heading:
            self.active[self.heading] += data

    def handle_endtag(self, tag):
        if tag in {'h2','h3','h5'}:
            self.heading = None
        if tag in VOID:
            return
        if self.active is not None and self.depth == self.active['rootDepth']:
            row = self.active
            self.active = None
            row['name'] = ' '.join(row['name'].split())
            row['role'] = ' '.join(row['role'].split())
            if row['name'] and row['role']:
                self.rows.append(row)
        self.depth = max(0, self.depth - 1)


def coach_patch(catalog, work):
    output = {'fetchedAt':stamp(),'teams':[],'errors':[]}
    def refresh(team):
        url = team['source']['coaches']
        cache = work / (team['abbr'] + '-coaches.html')
        if not cache.exists():
            cache.write_bytes(fetch(url))
        parser = Cards()
        parser.feed(cache.read_text())
        if len(parser.rows) < 12:
            raise ValueError('Only %s staff cards parsed; refusing partial replacement' % len(parser.rows))
        existing = {normalized(row['name']):row for row in team.get('staff',[])}
        staff, seen, asset_errors = [], set(), []
        for row in parser.rows:
            key = normalized(row['name'])
            if key in seen:
                continue
            seen.add(key)
            prior = existing.get(key,{})
            identity = prior.get('id') or 'coach-' + hashlib.sha256((team['id']+':'+key).encode()).hexdigest()[:16]
            source = row['images'][0] if row['images'] else ''
            old_file = prior.get('photo','')
            # Same exact person keeps their existing image if its provider URL is
            # unchanged; a new source gets a new file rather than overwriting.
            photo = old_file if old_file and (ROOT / old_file).is_file() and (not source or source == prior.get('photoSource')) else ''
            if source and not photo:
                try:
                    photo = save_image(identity,source)
                except Exception as error:
                    # A failed portrait must not discard a complete current staff
                    # roster. Retain an existing same-person image when possible.
                    photo = old_file if old_file and (ROOT/old_file).is_file() else ''
                    asset_errors.append({'personId':identity,'name':row['name'],'source':source,'reason':str(error),'retainedPhoto':bool(photo)})
            staff.append({**prior,'id':identity,'name':row['name'],'role':row['role'],'detail':prior.get('detail',''),'photo':photo,'photoSource':source or prior.get('photoSource',''),'sourceUrl':urljoin(url,row['profile']) if row['profile'] else url})
        head = next((row['name'] for row in staff if row['role'].lower()=='head coach'),None)
        if not head:
            raise ValueError('No Head Coach role; refusing replacement')
        old_names = set(existing)
        return {'id':team['id'],'abbr':team['abbr'],'coach':head,'staff':staff,'sourceUrl':url,'assetErrors':asset_errors,'added':[row['name'] for row in staff if normalized(row['name']) not in old_names],'removed':[row['name'] for row in team.get('staff',[]) if normalized(row['name']) not in seen]}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        jobs = {pool.submit(refresh,team):team for team in catalog['teams']}
        for future in concurrent.futures.as_completed(jobs):
            team = jobs[future]
            try:
                row = future.result();output['teams'].append(row)
                print(team['abbr'],len(row['staff']),'staff',len(row['added']),'added',len(row['removed']),'removed',flush=True)
            except Exception as error:
                output['errors'].append({'id':team['id'],'abbr':team['abbr'],'error':str(error)})
                print(team['abbr'],'ERROR',str(error),flush=True)
    output['teams'].sort(key=lambda team:team['abbr'])
    (work/'coach-staff247.json').write_text(json.dumps(output,ensure_ascii=False,indent=2))
    return output


def photo_patch(catalog, work):
    output = {'fetchedAt':stamp(),'updates':[],'missing':[]}
    jobs = [(team,group,row) for team in catalog['teams'] for group in ['roster','staff'] for row in team.get(group,[]) if not row.get('photo') or not (ROOT/row['photo']).is_file()]
    def refresh(job):
        team,group,row = job
        source = row.get('photoSource','')
        if not source:
            return {'teamId':team['id'],'personId':row['id'],'kind':'player' if group=='roster' else 'coach','name':row['name'],'reason':'No provider portrait supplied'}
        photo = save_image(row['id'],source)
        return {'teamId':team['id'],'personId':row['id'],'group':group,'photo':photo,'photoSource':source}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(refresh,job):job for job in jobs}
        for future in concurrent.futures.as_completed(futures):
            team,group,row = futures[future]
            try:
                result = future.result()
                output['updates' if result.get('photo') else 'missing'].append(result)
            except Exception as error:
                output['missing'].append({'teamId':team['id'],'personId':row['id'],'name':row['name'],'reason':str(error)})
    (work/'photo-patch247.json').write_text(json.dumps(output,ensure_ascii=False,indent=2))
    print('Downloaded',len(output['updates']),'missing',len(output['missing']),flush=True)
    return output



def merge_patches(catalog, work):
    """Merge successful source patches into the latest catalog by stable IDs."""
    teams = {team['id']:team for team in catalog['teams']}
    marks = json.loads((ROOT/'broadcast-logos226/assignments.json').read_text())
    logos = {row['code']:row for row in marks['teams']}
    for team in catalog['teams']:
        code = {'WSH':'WAS'}.get(team['abbr'],team['abbr'])
        mark = logos[code]
        path = 'broadcast-logos226/teams/'+mark['file']
        if not (ROOT/path).is_file():
            raise ValueError('Missing supplied team logo: '+path)
        for field in ['logo','heroLogo']:
            if not team.get(field):
                team[field] = path
    summary = {'mergedAt':stamp(),'coachTeams':[],'photoUpdates':0,'skippedPhotoUpdates':[],'coachErrors':[],'photoErrors':[]}
    coach_path = work/'coach-staff247.json'
    if coach_path.exists():
        patch = json.loads(coach_path.read_text())
        summary['coachErrors'] = patch.get('errors',[])
        for update in patch.get('teams',[]):
            team = teams.get(update['id'])
            if not team:
                raise ValueError('Unknown team in coaching patch: '+update['id'])
            cache = work/(team['abbr']+'-coaches.html')
            if not cache.is_file():
                raise ValueError('Missing source evidence for coaching patch: '+team['abbr'])
            staff = update['staff']
            if len(staff) < 12 or not any(person.get('role','').lower()=='head coach' for person in staff):
                raise ValueError('Incomplete coaching patch: '+team['abbr'])
            if len({person['id'] for person in staff}) != len(staff):
                raise ValueError('Duplicate coaching identity in '+team['abbr'])
            for person in staff:
                if person.get('photo') and not (ROOT/person['photo']).is_file():
                    raise ValueError('Missing coach portrait: '+person['photo'])
            team['staff'] = staff
            team['coach'] = update['coach']
            team.setdefault('source',{})['coachesFetchedAt'] = datetime.fromtimestamp(cache.stat().st_mtime,timezone.utc).isoformat()
            team['source']['coaches'] = update['sourceUrl']
            summary['coachTeams'].append({'teamId':team['id'],'teamAbbr':team['abbr'],'count':len(staff),'added':update.get('added',[]),'removed':update.get('removed',[]),'assetErrors':update.get('assetErrors',[])})
    photo_path = work/'photo-patch247.json'
    if photo_path.exists():
        patch = json.loads(photo_path.read_text())
        summary['photoErrors'] = [row for row in patch.get('missing',[]) if any(person['id']==row['personId'] for person in teams.get(row['teamId'],{}).get('roster',[]) + teams.get(row['teamId'],{}).get('staff',[]))]
        for update in patch.get('updates',[]):
            team = teams.get(update['teamId'])
            person = next((row for row in (team or {}).get(update['group'],[]) if row['id']==update['personId']),None)
            if not person:
                summary['skippedPhotoUpdates'].append({'teamId':update['teamId'],'personId':update['personId'],'reason':'Identity no longer present in latest catalog'})
                continue
            image_extension((ROOT/update['photo']).read_bytes())
            person.update({key:update[key] for key in ['photo','photoSource']})
            person['photoFetchedAt'] = patch['fetchedAt']
            summary['photoUpdates'] += 1
    (work/'asset-merge247.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
    print(json.dumps({'coachTeams':len(summary['coachTeams']),'photoUpdates':summary['photoUpdates'],'coachErrors':summary['coachErrors'],'photoErrors':summary['photoErrors'],'skippedPhotoUpdates':summary['skippedPhotoUpdates']},indent=2))
    return summary


def manifest(catalog, work):
    marks = json.loads((ROOT/'broadcast-logos226/assignments.json').read_text())
    logos = {row['code']:row for row in marks['teams']}
    output = {'version':247,'fetchedAt':catalog.get('fetchedAt'),'items':[],'missing':[]}
    seen = set()
    for team in catalog['teams']:
        common = {'teamId':team['id'],'teamName':team['name'],'teamAbbr':team['abbr']}
        mark = logos.get({'WSH':'WAS'}.get(team['abbr'],team['abbr']))
        if not mark:
            raise ValueError('Missing curated logo assignment: '+team['abbr'])
        path = 'broadcast-logos226/teams/'+mark['file']
        if not (ROOT/path).is_file():
            raise ValueError('Missing logo file: '+path)
        output['items'].append({**common,'id':'bundled-team-'+Path(mark['file']).stem.lower(),'kind':'team','name':team['name'],'filename':mark['file'],'src':path,'slots':['logo','heroLogo'],'source':'Supplied broadcast team logo'})
        for group,kind in [('roster','player'),('staff','coach')]:
            for person in team.get(group,[]):
                src = person.get('photo','')
                if not src:
                    output['missing'].append({**common,'personId':person['id'],'kind':kind,'name':person['name'],'source':person.get('photoSource',''),'reason':'Provider portrait awaiting download' if person.get('photoSource') else 'No provider portrait supplied'})
                    continue
                if not (ROOT/src).is_file():
                    raise ValueError('Missing personnel file: '+src)
                image_extension((ROOT/src).read_bytes())
                identity = 'catalog-'+kind+'-'+person['id']
                if identity in seen:
                    raise ValueError('Duplicate personnel identity: '+identity)
                seen.add(identity)
                output['items'].append({**common,'id':identity,'kind':kind,'src':src,'name':person['name'],'filename':Path(src).name,'personId':person['id'],'role':person.get('position',person.get('role','')),'source':person.get('photoSource',''),'slots':['photo']})
    target = ROOT/'assets/catalog-assignments247.json'
    target.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')))
    report = {'generatedAt':stamp(),'catalogFetchedAt':catalog.get('fetchedAt'),'coachSources':[{ 'teamId':team['id'],'teamAbbr':team['abbr'],'source':team.get('source',{}).get('coaches',''),'fetchedAt':team.get('source',{}).get('coachesFetchedAt'),'status':'current source fetched' if team.get('source',{}).get('coachesFetchedAt') else 'previous snapshot retained; current staff not verified'} for team in catalog['teams']],'manifest':str(target),'counts':{kind:sum(row['kind']==kind for row in output['items']) for kind in ['team','player','coach']},'missing':output['missing'],'validatedFiles':len(set(row['src'] for row in output['items']))}
    (work/'asset-audit247.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps({key:value for key,value in report.items() if key not in {'missing','coachSources'}},indent=2))
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation',choices=['coaches','photos','merge','manifest'])
    parser.add_argument('--work',type=Path,required=True)
    parser.add_argument('--catalog',type=Path,default=ROOT/'nfl-2026.json')
    args = parser.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    catalog = json.loads(args.catalog.read_text())
    result = {'coaches':coach_patch,'photos':photo_patch,'merge':merge_patches,'manifest':manifest}[args.operation](catalog,args.work)
    if args.operation == 'merge':
        args.catalog.write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+'\n')
    return 1 if result.get('errors') else 0


if __name__ == '__main__':
    raise SystemExit(main())
