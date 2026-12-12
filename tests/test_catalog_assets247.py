import copy
import json
import unittest
from pathlib import Path

import test_team_library247 as fixtures


PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2foAAAAASUVORK5CYII='


class CatalogAssetTests(unittest.TestCase):
    library = fixtures.LibraryTests.library
    setUp = fixtures.ControllerTests.setUp

    def select(self):
        self.core.update('library_assign', {'team': 'away', 'id': 'nfl-test'})

    def test_versioned_portraits_can_be_assigned_and_round_trip(self):
        c = self.core
        self.select()
        source = 'assets/headshots/nfl-123-247-abcdef123456.png'
        c.LIBRARY.teams['nfl-test']['roster'][0]['photo'] = source
        person = c.LIBRARY.teams['nfl-test']['roster'][0]
        c.update('asset_assign', {'id': 'catalog-player-' + person['id'], 'target': {'type': 'player', 'side': 'away', 'personId': 'qb'}})
        self.assertEqual(next(row for row in c.STATE['teams']['away']['roster'] if row['id'] == 'qb')['photo'], source)
        exported = copy.deepcopy(c.STATE)
        c.update('restore', {'state': exported})
        self.assertEqual(next(row for row in c.STATE['teams']['away']['roster'] if row['id'] == 'qb')['photo'], source)
        for invalid in ['assets/headshots/../nfl-123.png', 'assets/headshots/nfl-123-247-wrong.png', 'https://example.com/nfl-123.png']:
            self.assertFalse(c.valid_image(invalid))

    def test_every_bundled_personnel_portrait_passes_import_validation(self):
        catalog = json.loads((Path(__file__).resolve().parents[1] / 'nfl-2026.json').read_text())
        for team in catalog['teams']:
            for person in team['roster'] + team['staff']:
                self.assertTrue(self.core.valid_image(person.get('photo', '')), person['name'])

    def catalog_team(self, count=2):
        other = fixtures.team('nfl-other', 247)
        other['roster'] = [fixtures.player('catalog-extra-' + str(i)) for i in range(count)]
        other['staff'] = []
        self.core.LIBRARY.teams[other['id']] = other
        return other

    def request(self, endpoint, **kwargs):
        return json.loads(self.core.pages_request(json.dumps(dict(endpoint=endpoint, **kwargs))))

    def test_catalog_endpoint_exposes_all_identity_links_without_saving_catalog_rows(self):
        c = self.core
        self.select()
        self.catalog_team(1105)
        before = copy.deepcopy(c.STATE['assetLibrary'])
        library_before = copy.deepcopy(c.LIBRARY.overrides)
        response = self.request('teams', query={'assets': '1'})
        self.assertEqual(response['status'], 200)
        items = response['data']['items']
        self.assertGreater(len(items), c.ASSET_LIMIT)
        example = next(row for row in items if row['id'] == 'catalog-player-catalog-extra-1104')
        self.assertEqual(example['personId'], 'catalog-extra-1104')
        self.assertEqual(example['assignments'][0]['teamId'], 'nfl-other')
        self.assertEqual(example['assignments'][0]['role'], 'WR')
        self.assertEqual(c.STATE['assetLibrary'], before)
        self.assertEqual(c.LIBRARY.overrides, library_before)
        self.assertEqual(json.loads(c.pages_snapshot())['state']['assetLibrary'], before)

    def test_player_assignment_updates_only_photo_and_persists_selected_team(self):
        c = self.core
        self.select()
        before = copy.deepcopy(next(row for row in c.STATE['teams']['away']['roster'] if row['id'] == 'qb'))
        source = c.find_asset247('catalog-player-backup-qb')['src']
        c.update('asset_assign', {'id': 'catalog-player-backup-qb', 'target': {'type': 'player', 'side': 'away', 'personId': 'qb'}})
        after = next(row for row in c.STATE['teams']['away']['roster'] if row['id'] == 'qb')
        self.assertEqual(after['photo'], source)
        for key in ['id', 'name', 'number', 'position', 'stats', 'status', 'sourceId', 'seasonStats']:
            self.assertEqual(after[key], before[key], key)
        saved = next(row for row in c.LIBRARY.get('nfl-test')['roster'] if row['id'] == 'qb')
        self.assertEqual(saved['photo'], source)
        self.assertEqual(c.STATE['lineups']['away']['quarterback'], 'qb')

    def test_coach_assignment_preserves_identity_and_persists_photo(self):
        c = self.core
        self.select()
        coach = copy.deepcopy(c.STATE['teams']['away']['staff'][0])
        source = c.find_asset247('catalog-coach-coach')['src']
        c.STATE['teams']['away']['staff'][0]['photo'] = PNG
        c.update('asset_assign', {'id': 'catalog-coach-coach', 'target': {'type': 'coach', 'side': 'away', 'personId': 'coach'}})
        self.assertEqual(c.STATE['teams']['away']['staff'][0], coach)
        self.assertEqual(c.LIBRARY.get('nfl-test')['staff'][0]['photo'], source)

    def test_full_saved_registry_still_allows_catalog_assignment(self):
        c = self.core
        self.select()
        self.catalog_team()
        c.STATE['assetLibrary'] = {'items': [dict(id='saved-' + str(i), name='Saved ' + str(i), filename=str(i) + '.png', src='assets/headshots/nfl-' + str(100000 + i) + '.png', kind='player') for i in range(c.ASSET_LIMIT)]}
        c.ensure_assets()
        before = copy.deepcopy(c.STATE['assetLibrary'])
        source = c.find_asset247('catalog-player-catalog-extra-0')['src']
        c.update('asset_assign', {'id': 'catalog-player-catalog-extra-0', 'target': {'type': 'player', 'side': 'away', 'personId': 'qb'}})
        self.assertEqual(next(row for row in c.STATE['teams']['away']['roster'] if row['id'] == 'qb')['photo'], source)
        self.assertEqual(c.STATE['assetLibrary'], before)
        with self.assertRaisesRegex(ValueError, 'Catalog photos can still be assigned'):
            c.update('asset_rename', {'id': 'catalog-player-catalog-extra-1', 'name': 'Custom label'})
        self.assertEqual(c.STATE['assetLibrary'], before)

    def test_rename_pins_only_requested_catalog_asset(self):
        c = self.core
        self.catalog_team(1105)
        before = len(c.STATE['assetLibrary']['items'])
        c.update('asset_rename', {'id': 'catalog-player-catalog-extra-1', 'name': 'Player portrait'})
        self.assertEqual(len(c.STATE['assetLibrary']['items']), before + 1)
        item = c.find_asset247('catalog-player-catalog-extra-1')
        self.assertEqual(item['name'], 'Player portrait')
        self.assertNotIn('assignments', item)
        c.update('asset_rename', {'id': item['id'], 'name': 'Updated portrait'})
        self.assertEqual(len(c.STATE['assetLibrary']['items']), before + 1)
        self.assertEqual(c.find_asset247(item['id'])['name'], 'Updated portrait')

    def test_rename_reuses_already_saved_source(self):
        c = self.core
        self.select()
        source = c.find_asset247('catalog-player-qb')['src']
        existing = next(row for row in c.STATE['assetLibrary']['items'] if row['src'] == source)
        before = len(c.STATE['assetLibrary']['items'])
        c.update('asset_rename', {'id': 'catalog-player-qb', 'name': 'Custom QB portrait'})
        self.assertEqual(len(c.STATE['assetLibrary']['items']), before)
        self.assertEqual(c.find_asset247(existing['id'])['name'], 'Custom QB portrait')

    def test_catalog_identity_deduplication_does_not_misattribute_different_image(self):
        c = self.core
        other = self.catalog_team(0)
        original = copy.deepcopy(c.LIBRARY.get('nfl-test')['roster'][1])
        other['roster'] = [original]
        entry = next(row for row in c.catalog_assets247()['items'] if row['id'] == 'catalog-player-qb')
        self.assertEqual({row['teamId'] for row in entry['assignments']}, {'nfl-test', 'nfl-other'})
        original['photo'] = 'assets/headshots/nfl-9999999.png'
        entry = next(row for row in c.catalog_assets247()['items'] if row['id'] == 'catalog-player-qb')
        self.assertEqual([row['teamId'] for row in entry['assignments']], ['nfl-test'])

    def test_uploaded_person_photo_survives_catalog_listing_reselection_and_restore(self):
        c = self.core
        self.select()
        c.update('asset_upload', {'items': [dict(name='My portrait', filename='portrait.png', src=PNG, kind='player')]})
        uploaded = next(row for row in c.STATE['assetLibrary']['items'] if row['src'] == PNG)
        c.update('asset_assign', {'id': uploaded['id'], 'target': {'type': 'player', 'side': 'away', 'personId': 'qb'}})
        self.request('teams', query={'assets': '1'})
        c.reconcile_catalog247()
        c.update('library_assign', {'team': 'away', 'id': 'nfl-test'})
        exported = self.request('export')['data']
        c.update('restore', {'state': exported})
        self.assertEqual(next(row for row in c.STATE['teams']['away']['roster'] if row['id'] == 'qb')['photo'], PNG)
        self.assertEqual(next(row for row in c.STATE['assetLibrary']['items'] if row['id'] == uploaded['id'])['name'], 'My portrait')

    def test_invalid_catalog_assignment_rolls_back_through_browser_endpoint(self):
        c = self.core
        self.select()
        before = copy.deepcopy(c.STATE)
        response = self.request('action', body={'revision': c.STATE['revision'], 'action': 'asset_assign', 'payload': {'id': 'catalog-player-qb', 'target': {'type': 'player', 'side': 'away', 'personId': 'missing'}}})
        self.assertEqual(response['status'], 400)
        self.assertIn('Choose a person', response['data']['error'])
        self.assertEqual(c.STATE, before)


if __name__ == '__main__':
    unittest.main()
