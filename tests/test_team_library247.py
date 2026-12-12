import copy
import importlib.util
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from team_library import (TeamLibrary, TEAM_FIELDS, PERSON_FIELDS, clean_lineup,
                          empty_lineup, field_digest, published_lineup)


def player(pid, pos='WR', name=None):
    return dict(id=pid, name=name or pid.upper(), number='1', position=pos,
                photo='assets/headshots/nfl-' + str(int(field_digest(pid)[:8],16)) + '.png', stats={'YDS': '10'},
                status='Active', seasonStats={'passing': {}}, sourceId=pid)


def team(key='nfl-test', version=0):
    roster = [player('backup-qb', 'QB'), player('qb', 'QB')]
    roster += [player('o' + str(i), 'LT' if i == 0 else 'WR') for i in range(10)]
    roster += [player('d' + str(i), 'CB') for i in range(11)]
    roster += [player('k', 'K'), player('p', 'P'), player('ls', 'LS'), player('backup')]
    t = dict(id=key, name='Test Team', shortName='Test', abbr='TST', color='#123456',
             secondary='#ffffff', logo='', heroLogo='', coach='Coach One', record='1-0',
             roster=roster, staff=[dict(id='coach', name='Coach One', role='HEAD COACH',
                                      detail='', photo='assets/headshots/coach-abc.png')],
             source={'fetchedAt': '2026-09-22', 'season': 2026})
    if version:
        t['catalogVersion'] = version
        t['source'].update(depthChart='https://example.org/depth', depthChartFetchedAt='2026-12-11')
        t['startingLineup'] = dict(formation='4-3-4', offense=['o'+str(i) for i in range(10)],
                                  defense=['d'+str(i) for i in range(11)], quarterback='qb',
                                  specialTeams=dict(kicker='k', punter='p', longSnapper='ls',
                                                    holder='', kickReturner='o7', puntReturner='o8'))
    return t


def baseline(t):
    result = dict(fields={k:field_digest(t.get(k,v)) for k,v in TEAM_FIELDS.items()}, legacyLineup=empty_lineup(t))
    for group, fields in PERSON_FIELDS.items():
        result[group] = {p['id']:{k:field_digest(p.get(k,v)) for k,v in fields.items()} for p in t[group]}
    return result


class LibraryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root/'data').mkdir()
        self.old = team()
        self.fresh = team(version=247)

    def library(self, overrides=None, fresh=None, old=None):
        fresh = fresh or self.fresh
        (self.root/'nfl-2026.json').write_text(json.dumps({'teams':[fresh]}))
        (self.root/'catalog-baseline247.json').write_text(json.dumps({'teams':{self.old['id']:baseline(old or self.old)}}))
        (self.root/'data/team-library.json').write_text(json.dumps(overrides or {}))
        return TeamLibrary(self.root,self.root/'data')

    def test_starters_come_from_chart_not_alphabetical_or_roster_order(self):
        library=self.library()
        lineup,mode=library.lineup_for(library.get(self.fresh['id']))
        self.assertEqual(lineup,self.fresh['startingLineup'])
        self.assertEqual(mode,'depth-chart')
        self.assertEqual(lineup['quarterback'],'qb')

    def test_invalid_and_duplicate_chart_members_are_unassigned(self):
        t=copy.deepcopy(self.fresh)
        t['startingLineup']['offense'][:3]=['qb','o1','o1']
        t['startingLineup']['defense'][2]='departed'
        t['startingLineup']['specialTeams']['kicker']='other-team'
        lineup=published_lineup(t)
        self.assertEqual(lineup['offense'][:3],['','o1',''])
        self.assertEqual(lineup['defense'][2],'')
        self.assertEqual(lineup['specialTeams']['kicker'],'')

    def test_unattributed_depth_chart_is_not_used(self):
        t=copy.deepcopy(self.fresh);t['source'].pop('depthChart')
        self.assertIsNone(published_lineup(t))
        lineup,mode=self.library().lineup_for(t)
        self.assertEqual(lineup['quarterback'],'')
        self.assertEqual(lineup['offense'],['']*10)
        self.assertEqual(mode,'unassigned')

    def test_old_generated_empty_lineup_is_populated(self):
        old=copy.deepcopy(self.old);old['lineup']=empty_lineup(old)
        library=self.library({old['id']:old})
        updated=library.get(old['id'])
        self.assertEqual(updated['lineup'],self.fresh['startingLineup'])
        self.assertEqual(updated['lineupSource'],'depth-chart')

    def test_three_way_refresh_keeps_edits_deletions_and_custom_people(self):
        old=copy.deepcopy(self.old);fresh=copy.deepcopy(self.fresh)
        old.update(color='#abcdef',logo='data:image/png;base64,AAAA')
        old['roster'][1].update(name='Custom QB',photo='data:image/png;base64,BBBB',stats={'YDS':'777'})
        old['staff'][0]['photo']='data:image/png;base64,CCCC'
        old['roster']=[p for p in old['roster'] if p['id']!='o9']
        old['roster'].append(player('custom'))
        fresh['roster']=[p for p in fresh['roster'] if p['id']!='d10']
        fresh['roster'].append(player('new'))
        fresh['roster'][1].update(number='12',status='Questionable',stats={'YDS':'200'})
        fresh['record']='9-4'
        library=self.library({old['id']:old},fresh)
        updated=library.get(old['id']);people={p['id']:p for p in updated['roster']}
        self.assertEqual(updated['color'],'#abcdef')
        self.assertEqual(updated['logo'],'data:image/png;base64,AAAA')
        self.assertEqual(updated['record'],'9-4')
        self.assertNotIn('o9',people)
        self.assertNotIn('d10',people)
        self.assertIn('custom',people);self.assertIn('new',people)
        self.assertEqual(people['qb']['name'],'Custom QB')
        self.assertEqual(people['qb']['photo'],'data:image/png;base64,BBBB')
        self.assertEqual(people['qb']['stats'],{'YDS':'777'})
        self.assertEqual(people['qb']['number'],'12')
        self.assertEqual(people['qb']['status'],'Questionable')
        self.assertEqual(updated['staff'][0]['photo'],'data:image/png;base64,CCCC')

    def test_manually_edited_departed_person_is_retained(self):
        old=copy.deepcopy(self.old);fresh=copy.deepcopy(self.fresh)
        old['roster'][1]['number']='99'
        fresh['roster']=[p for p in fresh['roster'] if p['id']!='qb']
        updated=self.library({old['id']:old},fresh).get(old['id'])
        self.assertEqual(next(p for p in updated['roster'] if p['id']=='qb')['number'],'99')

    def test_explicitly_cleared_photo_is_not_refilled_by_legacy_migration(self):
        old=copy.deepcopy(self.old);old['roster'][1]['photo']=''
        updated=self.library({old['id']:old}).get(old['id'])
        self.assertEqual(next(p for p in updated['roster'] if p['id']=='qb')['photo'],'')

    def test_manual_lineup_and_intentional_empty_slots_survive_refresh(self):
        old=copy.deepcopy(self.old)
        old['lineup']=copy.deepcopy(self.fresh['startingLineup'])
        old['lineup']['offense'][3]=''
        old['lineup']['quarterback']='backup-qb'
        updated=self.library({old['id']:old}).get(old['id'])
        self.assertEqual(updated['lineup'],old['lineup'])
        self.assertEqual(updated['lineupSource'],'manual')

    def test_reset_keeps_valid_saved_member_when_chart_slot_missing(self):
        library=self.library();t=copy.deepcopy(self.fresh)
        t['startingLineup']['offense'][3]=''
        t['lineup']=copy.deepcopy(self.fresh['startingLineup']);t['lineup']['offense'][3]='backup'
        t['lineupSource']='manual'
        lineup,mode=library.lineup_for(t,force=True)
        self.assertEqual(lineup['offense'][3],'backup')
        self.assertEqual(mode,'depth-chart')

    def test_custom_team_and_repeat_migration_are_unchanged(self):
        custom=team('custom-one');custom['name']='My Team'
        library=self.library({custom['id']:custom})
        self.assertEqual(library.get(custom['id'])['name'],'My Team')
        before=copy.deepcopy(library.overrides)
        library.reconcile_overrides()
        self.assertEqual(library.overrides,before)


class ControllerTests(unittest.TestCase):
    library=LibraryTests.library
    def setUp(self):
        LibraryTests.setUp(self)
        self.library()
        for name in ['core.py','team_library.py']:shutil.copy(ROOT/name,self.root/name)
        (self.root/'broadcast-logos226').mkdir()
        (self.root/'broadcast-logos226/assignments.json').write_text(json.dumps({'teams':[],'marks':[]}))
        previous=os.environ.get('BROADCAST_DATA')
        os.environ['BROADCAST_DATA']=str(self.root/'data')
        self.addCleanup(lambda:os.environ.pop('BROADCAST_DATA',None) if previous is None else os.environ.__setitem__('BROADCAST_DATA',previous))
        spec=importlib.util.spec_from_file_location('test_core247',self.root/'core.py')
        self.core=importlib.util.module_from_spec(spec);spec.loader.exec_module(self.core)

    def test_assignment_populates_all_groups_and_preserves_game(self):
        c=self.core;c.STATE['game']['scores']['away']=17
        c.update('library_assign',{'team':'away','id':'nfl-test'})
        self.assertEqual(c.STATE['lineups']['away'],self.fresh['startingLineup'])
        self.assertEqual(c.STATE['teams']['away']['lineupSource'],'depth-chart')
        self.assertEqual(c.STATE['teams']['away']['catalogId'],'nfl-test')
        self.assertEqual(c.STATE['game']['scores']['away'],17)

    def test_manual_lineup_saves_and_explicit_starters_reset_works(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        c.update('lineup',{'team':'away','quarterback':'backup-qb'})
        self.assertEqual(c.LIBRARY.get('nfl-test')['lineupSource'],'manual')
        c.update('library_assign',{'team':'away','id':'nfl-test'})
        self.assertEqual(c.STATE['lineups']['away']['quarterback'],'backup-qb')
        c.update('library_starters',{'team':'away'})
        self.assertEqual(c.STATE['lineups']['away']['quarterback'],'qb')
        self.assertEqual(c.LIBRARY.get('nfl-test')['lineupSource'],'depth-chart')

    def test_cloud_reconciliation_migrates_old_snapshot_and_is_idempotent(self):
        c=self.core;old=copy.deepcopy(self.old);old['lineup']=empty_lineup(old)
        c.LIBRARY.overrides={old['id']:old}
        c.STATE['teamSelections']={'away':old['id']}
        c.STATE['teams']['away']=copy.deepcopy(old)
        c.STATE['lineups']['away']=empty_lineup(old)
        c.reconcile_catalog247()
        self.assertEqual(c.STATE['lineups']['away'],self.fresh['startingLineup'])
        before=copy.deepcopy(c.STATE);c.reconcile_catalog247()
        self.assertEqual(c.STATE,before)

    def test_export_restore_preserves_lineup_mode_and_chart_metadata(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        c.update('lineup',{'team':'away','quarterback':'backup-qb'})
        source_metadata=dict(statsFetchedAt='2026-09-22T21:55:27Z',coachesFetchedAt='2026-12-11T16:45:00Z',rosterProviderUpdatedAt='2026-12-11T16:44:00Z',lineupSource='ESPN published depth chart',offenseFormation='3WR 1TE',defenseFormation='Base 4-3 D',lineupNote='Confirm game-day actives before broadcast.')
        c.STATE['teams']['away']['source'].update(source_metadata)
        saved=copy.deepcopy(c.STATE)
        c.update('restore',{'state':saved})
        restored=c.STATE['teams']['away']
        self.assertEqual(c.STATE['lineups']['away']['quarterback'],'backup-qb')
        self.assertEqual(restored['lineupSource'],'manual')
        self.assertEqual(restored['catalogId'],'nfl-test')
        self.assertEqual(restored['startingLineup'],saved['teams']['away']['startingLineup'])
        self.assertEqual(restored['source']['depthChart'],'https://example.org/depth')
        for key,value in source_metadata.items():self.assertEqual(restored['source'][key],value,key)

    def test_person_roster_metadata_survives_edit_and_import(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        player=next(row for row in c.STATE['teams']['away']['roster'] if row['id']=='qb')
        metadata=dict(rosterGroup='injuredReserveOrOut',rosterFetchedAt='2026-12-11T16:45:00Z',injuries=[{'status':'Out','date':'2026-12-08T12:18Z'}])
        player.update(metadata)
        rows=copy.deepcopy(c.STATE['teams']['away']['roster'])
        next(row for row in rows if row['id']=='qb')['name']='Edited quarterback'
        c.update('roster',{'team':'away','players':rows})
        saved=copy.deepcopy(c.STATE)
        c.update('restore',{'state':saved})
        restored=next(row for row in c.STATE['teams']['away']['roster'] if row['id']=='qb')
        self.assertEqual(restored['name'],'Edited quarterback')
        for key,value in metadata.items():self.assertEqual(restored[key],value,key)

    def test_import_rejects_invalid_or_unbounded_roster_metadata(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        before=copy.deepcopy(c.STATE)
        for metadata in [{'rosterGroup':{}},{'rosterFetchedAt':'x'*121},{'injuries':{}},{'injuries':[{}]*21},{'injuries':['Out']},{'injuries':[{'status':{}}]},{'injuries':[{'date':'x'*121}]}]:
            saved=copy.deepcopy(before)
            saved['teams']['away']['roster'][0].update(metadata)
            response=json.loads(c.pages_request(json.dumps({'endpoint':'action','body':{'revision':before['revision'],'action':'restore','payload':{'state':saved}}})))
            self.assertEqual(response['status'],400,metadata)
            self.assertEqual(c.STATE,before)

    def test_import_injury_metadata_ignores_unrecognized_keys(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        saved=copy.deepcopy(c.STATE)
        saved['teams']['away']['roster'][0]['injuries']=[{'status':'Out','date':'2026-12-08T12:18Z','unrecognized':{'nested':'ignored'}}]
        c.update('restore',{'state':saved})
        self.assertEqual(c.STATE['teams']['away']['roster'][0]['injuries'],[{'status':'Out','date':'2026-12-08T12:18Z'}])

    def test_import_rejects_unbounded_source_dates_without_mutating_show(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        before=copy.deepcopy(c.STATE)
        for field in ['statsFetchedAt','coachesFetchedAt']:
            saved=copy.deepcopy(before);saved['teams']['away']['source'][field]='x'*601
            response=json.loads(c.pages_request(json.dumps({'endpoint':'action','body':{'revision':before['revision'],'action':'restore','payload':{'state':saved}}})))
            self.assertEqual(response['status'],400)
            self.assertEqual(c.STATE,before)


if __name__=='__main__':unittest.main()
