import copy
import importlib.util
import json
import unittest

import test_team_library247 as fixtures


class ControllerAuditTests(unittest.TestCase):
    library = fixtures.LibraryTests.library
    setUp = fixtures.ControllerTests.setUp

    def action(self, action, payload=None, revision=None):
        c=self.core
        return json.loads(c.pages_request(json.dumps({'endpoint':'action','body':{'revision':c.STATE['revision'] if revision is None else revision,'action':action,'payload':payload or {}}})))

    def reload(self):
        spec=importlib.util.spec_from_file_location('test_reload248',self.root/'core.py')
        module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        return module

    def test_imported_linked_team_and_manual_lineup_survive_reselection_and_reload(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        saved=copy.deepcopy(c.STATE)
        saved['teams']['away'].update(name='Imported name',color='#abcdef',lineupSource='manual')
        saved['lineups']['away']['quarterback']='backup-qb'
        self.assertEqual(self.action('restore',{'state':saved})['status'],200)
        self.assertEqual(self.action('library_assign',{'team':'away','id':'nfl-test'})['status'],200)
        restored=self.reload()
        self.assertEqual(restored.STATE['teams']['away']['name'],'Imported name')
        self.assertEqual(restored.STATE['teams']['away']['color'],'#abcdef')
        self.assertEqual(restored.STATE['lineups']['away']['quarterback'],'backup-qb')
        self.assertEqual(restored.LIBRARY.get('nfl-test')['lineupSource'],'manual')

    def test_deleting_player_clears_all_side_references_and_keeps_show_importable(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        cue={'type':'situation','team':'away','situationKind':'kicker','kickerId':'k'}
        c.update('preview',cue);c.update('take',{})
        c.update('playlist_save',{'items':[{'id':'kicker','name':'Kicker','seconds':8,'cue':cue}]})
        c.STATE['program']['qbStats']={'type':'qbstats','team':'home','sidePlayerId':'home-1','visible':False}
        c.update('roster',{'team':'away','players':[p for p in c.STATE['teams']['away']['roster'] if p['id']!='k']})
        self.assertEqual(c.STATE['preview']['kickerId'],'')
        self.assertEqual(c.STATE['program']['graphic']['kickerId'],'')
        self.assertEqual(c.STATE['program']['cueLibrary']['situation:away']['kickerId'],'')
        self.assertEqual(c.STATE['program']['playlist'][0]['cue']['kickerId'],'')
        self.assertEqual(c.STATE['program']['qbStats']['sidePlayerId'],'home-1')
        exported=json.loads(c.pages_request(json.dumps({'endpoint':'export'})))['data']
        self.assertEqual(self.action('restore',{'state':exported})['status'],200)

    def test_incomplete_saved_show_fails_without_replacing_original_data(self):
        c=self.core;saved=copy.deepcopy(c.STATE);saved.pop('lineups')
        encoded=json.dumps(saved);c.STATE_FILE.write_text(encoded)
        with self.assertRaisesRegex(ValueError,'saved data has not been changed'):self.reload()
        self.assertEqual(c.STATE_FILE.read_text(),encoded)

    def test_team_switch_clears_old_person_references_in_playlist(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        cue={'type':'situation','team':'away','situationKind':'kicker','kickerId':'k'}
        c.update('playlist_save',{'items':[{'id':'kicker','name':'Kicker','seconds':8,'cue':cue}]})
        next_team=copy.deepcopy(self.fresh);next_team['id']='custom-other'
        next_team['roster']=[dict(p,id='other-'+p['id']) for p in next_team['roster']]
        next_team.pop('startingLineup');c.LIBRARY.put(next_team)
        self.assertEqual(self.action('library_assign',{'team':'away','id':'custom-other'})['status'],200)
        self.assertEqual(c.STATE['program']['playlist'][0]['cue']['kickerId'],'')
        self.assertEqual(self.action('playlist_take',{'id':'kicker'})['status'],200)

    def test_changing_kicker_position_keeps_saved_situation_usable(self):
        c=self.core;c.update('library_assign',{'team':'away','id':'nfl-test'})
        c.update('preview',{'type':'situation','situationKind':'kicker','kickerId':'k'})
        players=copy.deepcopy(c.STATE['teams']['away']['roster'])
        next(p for p in players if p['id']=='k')['position']='P'
        c.update('roster',{'team':'away','players':players})
        self.assertEqual(c.STATE['preview']['kickerId'],'')
        self.assertEqual(self.action('preview',{'type':'situation'})['status'],200)

    def test_invalid_json_saved_show_fails_without_replacing_original_data(self):
        c=self.core;encoded='{"teams":';c.STATE_FILE.write_text(encoded)
        with self.assertRaisesRegex(ValueError,'saved data has not been changed'):self.reload()
        self.assertEqual(c.STATE_FILE.read_text(),encoded)

    def test_cleared_photo_survives_selected_team_startup_migration(self):
        c=self.core;old=copy.deepcopy(self.old)
        old['roster'][1]['photo']=''
        c.STATE['teams']['away']=old;c.STATE['lineups']['away']=fixtures.empty_lineup(old)
        c.STATE['teamSelections']={'away':'nfl-test'};c.save()
        restored=self.reload()
        self.assertEqual(next(p for p in restored.STATE['teams']['away']['roster'] if p['id']=='qb')['photo'],'')

    def test_every_graphic_can_preview_take_update_and_hide(self):
        c=self.core;c.update('branding',{'gameStart':'2027-01-01T00:00:00Z'})
        for kind in sorted(c.GRAPHICS):
            with self.subTest(kind=kind):
                for action,payload in [('preview',{'type':kind,'team':'away'}),('take',{})]:
                    result=self.action(action,payload);self.assertEqual(result['status'],200,result)
                if kind!='transition':self.assertEqual(self.action('update_live')['status'],200)
                hide='countdown_visibility' if kind=='countdown' else 'qb_stats_visibility' if kind=='qbstats' else 'hide'
                self.assertEqual(self.action(hide,{'visible':False} if hide!='hide' else {})['status'],200)

    def test_replaced_transition_timer_cannot_hide_new_graphic(self):
        c=self.core;c.update('preview',{'type':'transition','transitionStyle':'team'})
        c.update('take',{});deadline=c.STATE['program']['timedGraphic']['until']
        c.update('preview',{'type':'lowerthird','title':'New graphic','outTransition':'fade'})
        c.update('take',{});take_id=c.STATE['program']['takeId']
        self.assertFalse(c.expire_timed_graphic(deadline+1))
        self.assertEqual(c.STATE['program']['graphic']['type'],'lowerthird')
        self.assertEqual(c.STATE['program']['graphic']['outTransition'],'fade')
        self.assertEqual(c.STATE['program']['takeId'],take_id)

    def test_hide_invalidates_pending_lineup_step(self):
        c=self.core;c.update('preview',{'type':'offense','lineupPhase':'title'});c.update('take',{})
        expected=c.STATE['program']['takeId'];self.action('hide')
        response=self.action('lineup_step',{'expectedTakeId':expected,'cue':{'type':'offense','team':'away','lineupPhase':'players','lineupGroup':0}})
        self.assertEqual(response['status'],400)
        self.assertEqual(c.STATE['program']['graphic']['type'],'none')

    def test_stale_revision_cannot_retake_a_hidden_graphic(self):
        self.action('preview',{'type':'lowerthird'});self.action('take')
        stale=self.core.STATE['revision'];self.action('hide')
        self.assertEqual(self.action('take',revision=stale)['status'],409)
        self.assertEqual(self.core.STATE['program']['graphic']['type'],'none')


if __name__=='__main__':unittest.main()
