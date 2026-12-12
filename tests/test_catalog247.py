import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('catalog247', ROOT / 'scripts/refresh-nfl-catalog247.py')
catalog247 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(catalog247)


class Catalog247Tests(unittest.TestCase):
    def test_every_team_logo_slot_matches_the_supplied_asset_assignment(self):
        catalog = json.loads((ROOT / 'nfl-2026.json').read_text())
        manifest = json.loads((ROOT / 'assets/catalog-assignments247.json').read_text())
        marks = {row['teamId']: row['src'] for row in manifest['items'] if row['kind'] == 'team'}
        self.assertEqual(len(marks), 32)
        for team in catalog['teams']:
            self.assertEqual(team['logo'], marks[team['id']])
            self.assertEqual(team['heroLogo'], marks[team['id']])
        washington = next(t for t in catalog['teams'] if t['abbr'] == 'WSH')
        self.assertEqual(washington['logo'], 'broadcast-logos226/teams/WAS.png')

    def test_confirmed_provider_errors_are_excluded_by_team_and_stable_id(self):
        self.assertTrue(catalog247.roster_exclusion('nfl-28', {'id': '2548591'}))
        self.assertTrue(catalog247.roster_exclusion('nfl-16', {'id': '4687486'}))
        self.assertIsNone(catalog247.roster_exclusion('nfl-18', {'id': '4687486'}))
        self.assertIsNone(catalog247.roster_exclusion('nfl-20', {'id': '4599158', 'dateOfBirth': None}))
        catalog = json.loads((ROOT / 'nfl-2026.json').read_text())
        for team in catalog['teams']:
            for person in team['roster']:
                self.assertIsNone(catalog247.roster_exclusion(team['id'], {'id': person['sourceId']}))

    def test_receivers_choose_lowest_rank_within_each_published_slot(self):
        def entry(identifier, slot, rank):
            return {'athlete': {'$ref': 'https://sports.core.api.espn.com/athletes/' + identifier + '?lang=en'}, 'slot': slot, 'rank': rank}
        group = {'positions': {'wr': {'athletes': [entry('reserve-2', 2, 5), entry('third', 8, 3), entry('first', 1, 1), entry('reserve-1', 1, 4), entry('second', 2, 2)]}}}
        self.assertEqual(catalog247.starting_positions(group)['wr'], ['nfl-first', 'nfl-second', 'nfl-third'])

    def test_every_seed_starter_belongs_to_the_current_roster(self):
        catalog = json.loads((ROOT / 'nfl-2026.json').read_text())
        self.assertEqual(len(catalog['teams']), 32)
        for team in catalog['teams']:
            lineup = team['startingLineup']
            ids = {p['id'] for p in team['roster']}
            self.assertEqual(len(lineup['offense']), 10)
            self.assertEqual(len(lineup['defense']), 11)
            self.assertEqual(len(set(lineup['offense'])), 10)
            self.assertEqual(len(set(lineup['defense'])), 11)
            for identifier in lineup['offense'] + lineup['defense'] + [lineup['quarterback']] + list(lineup['specialTeams'].values()):
                self.assertIn(identifier, ids, team['name'])

    def test_seed_preserves_published_depth_for_all_selected_roles(self):
        catalog = json.loads((ROOT / 'nfl-2026.json').read_text())
        for team in catalog['teams']:
            groups = {g['name']: g for g in team['depthChart']}
            defense_group = groups[team['source']['defenseFormation']]
            def first(key):
                return min(defense_group['positions'][key]['athletes'], key=lambda p: p['rank'])['id']
            self.assertEqual(team['startingLineup']['defense'][-3], first('fs'))
            self.assertEqual(team['startingLineup']['defense'][-2], first('ss'))
            for group in team['depthChart']:
                for position in group['positions'].values():
                    self.assertTrue(all('slot' in p and 'rank' in p for p in position['athletes']))

    def test_roster_and_statistics_dates_are_distinct(self):
        catalog = json.loads((ROOT / 'nfl-2026.json').read_text())
        for team in catalog['teams']:
            source = team['source']
            self.assertEqual(source['rosterFetchedAt'], source['fetchedAt'])
            self.assertLess(source['statsFetchedAt'], source['rosterFetchedAt'])
            self.assertTrue(source['depthChartFetchedAt'])
            for player in team['roster']:
                if player.get('stats') or player.get('seasonStats'):
                    self.assertTrue(player.get('statsFetchedAt'), player['name'])


if __name__ == '__main__':
    unittest.main()
