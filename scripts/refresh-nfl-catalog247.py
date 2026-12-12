#!/usr/bin/env python3
"""Build the release-247 roster/depth snapshot from ESPN public responses.

This is a one-time release builder, not an ongoing roster synchronization job.
Saved operator teams already at catalogVersion 247 intentionally do not accept
another version-247 snapshot. For a later release, advance the catalog version
AND provide matching migration baseline lineage for every supported upgrade
path. Merely changing VERSION while reusing catalog-baseline247.json can mistake
earlier provider changes for operator edits. Keep the September baseline intact
for the existing pre-247 to 247 migration.

Reproduction inputs in --raw-directory:
  teams.json: https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams?limit=100
  nfl-ID-roster.json (each team ID):
    https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/ID/roster
  nfl-ID-depth.json (each team ID; use the provider's reported season):
    https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/YEAR/teams/ID/depthcharts
  fetch-manifest.json: a JSON array with one entry for each downloaded response,
    containing file, url, and the actual UTC ISO-8601 fetchedAt timestamp.
    Failed fetches must carry an error field; never relabel cached data as fresh.

Example (write to a staging file first):
  python3 scripts/refresh-nfl-catalog247.py --raw-directory /path/to/raw \\
    --catalog /path/to/prior/nfl-2026.json --output /path/to/staged.json \\
    --report /path/to/roster-report.json

The prior catalog is a required provenance input even when using its default
path. Existing staff, curated identity artwork, local photo paths, and explicitly
dated statistics are retained; the asset import is separate. This builder does
not download responses, update coaching staff, regenerate migration baselines,
or publish the result. Retain the raw responses, manifest, prior catalog and
report together to reproduce and audit a release.
"""
import argparse
import copy
import json
from pathlib import Path

VERSION = 247
OFFENSE = ['lt', 'lg', 'c', 'rg', 'rt']
SECONDARY = ['lcb', 'fs', 'ss', 'rcb']
DEFENSE = {
    'Base 4-3 D': ('4-3-4', ['lde', 'ldt', 'rdt', 'rde', 'wlb', 'mlb', 'slb'] + SECONDARY),
    'Base 3-4 D': ('3-4-4', ['lde', 'nt', 'rde', 'wlb', 'lilb', 'rilb', 'slb'] + SECONDARY),
}
SPECIAL = {'kicker': 'pk', 'punter': 'p', 'longSnapper': 'ls', 'holder': 'h', 'kickReturner': 'kr', 'puntReturner': 'pr'}
# Release-specific corrections verified against official club rosters/history.
# See roster-data-audit247.json. Never exclude players merely for missing a DOB
# or headshot, and never apply a stale-team correction to a different club.
ROSTER_EXCLUSIONS = {
    ('nfl-28', '2548591'): 'Billy Kilmer is a retired historical player, not a current Washington roster member.',
    ('nfl-16', '4687486'): 'Matt Lauter was waived by Minnesota; the current club roster no longer includes him.',
}


def roster_exclusion(team_id, athlete):
    return ROSTER_EXCLUSIONS.get((team_id, str(athlete['id'])))


def player_id(entry):
    return 'nfl-' + entry['athlete']['$ref'].split('/athletes/')[1].split('?')[0]


def starting_positions(group):
    """Lowest published rank *within each slot*, not roster/JSON array order."""
    result = {}
    for key, row in group['positions'].items():
        slots = {}
        for entry in row.get('athletes', []):
            slot = entry['slot']
            if slot not in slots or entry['rank'] < slots[slot]['rank']:
                slots[slot] = entry
        result[key] = [player_id(entry) for _, entry in sorted(slots.items())]
    return result


def make_lineup(depth, roster_ids):
    groups = depth['items']
    offense_group = next(group for group in groups if group['name'] == '3WR 1TE')
    defense_group = next(group for group in groups if group['name'] in DEFENSE)
    special_group = next(group for group in groups if group['name'] == 'Special Teams')
    offense, defense, special = map(starting_positions, [offense_group, defense_group, special_group])
    def first(positions, key):
        found = positions.get(key, [])
        return found[0] if found else ''
    receivers = offense.get('wr', [])
    if len(receivers) != 3:
        raise ValueError('3WR 1TE must provide three distinct published receiver slots')
    formation, keys = DEFENSE[defense_group['name']]
    lineup = {
        'formation': formation,
        'offense': [first(offense, key) for key in OFFENSE] + [receivers[0], receivers[1], first(offense, 'te'), first(offense, 'rb'), receivers[2]],
        'defense': [first(defense, key) for key in keys],
        'quarterback': first(offense, 'qb'),
        'specialTeams': {key: first(special, position) for key, position in SPECIAL.items()},
    }
    for unit in ['offense', 'defense']:
        ids = [identifier for identifier in lineup[unit] if identifier]
        if len(ids) != len(set(ids)):
            raise ValueError('Duplicate starter inside ' + unit)
    selected = lineup['offense'] + lineup['defense'] + [lineup['quarterback']] + list(lineup['specialTeams'].values())
    if any(identifier and identifier not in roster_ids for identifier in selected):
        raise ValueError('Depth-chart starter is absent from the current roster')
    return lineup, offense_group['name'], defense_group['name']


def slim_depth(depth):
    return [{'name': group['name'], 'id': group['id'], 'positions': {
        key: {'label': row['position']['displayName'], 'athletes': [
            {'id': player_id(entry), 'slot': entry['slot'], 'rank': entry['rank']}
            for entry in row.get('athletes', [])]}
        for key, row in group['positions'].items()}} for group in depth['items']]


def build(seed, raw_directory):
    raw = Path(raw_directory)
    manifest = {entry['file']: entry for entry in json.loads((raw / 'fetch-manifest.json').read_text())}
    current = json.loads((raw / 'teams.json').read_text())['sports'][0]['leagues'][0]
    season = current['season']['year']
    if season != seed['season']:
        raise ValueError('Provider season differs from the catalog; review the season migration first')
    old_players = {person['id']: (person, team) for team in seed['teams'] for person in team['roster']}
    catalog = copy.deepcopy(seed)
    report = []
    for team in catalog['teams']:
        roster_file, depth_file = team['id'] + '-roster.json', team['id'] + '-depth.json'
        roster_meta, depth_meta = manifest[roster_file], manifest[depth_file]
        if 'error' in roster_meta or 'error' in depth_meta:
            raise ValueError('Incomplete source download: ' + team['id'])
        response = json.loads((raw / roster_file).read_text())
        if response.get('status') != 'success' or response['season']['year'] != season:
            raise ValueError('Invalid roster response: ' + team['id'])
        old_source = copy.deepcopy(team.get('source', {}))
        roster = []
        for group in response['athletes']:
            for athlete in group['items']:
                if roster_exclusion(team['id'], athlete):
                    continue
                identifier = 'nfl-' + str(athlete['id'])
                previous, previous_team = old_players.get(identifier, ({}, {}))
                person = copy.deepcopy(previous)
                person.update({
                    'id': identifier, 'sourceId': str(athlete['id']),
                    'name': athlete.get('displayName') or athlete['fullName'],
                    'number': str(athlete.get('jersey') or ''),
                    'position': {'PK': 'K'}.get(athlete['position']['abbreviation'], athlete['position']['abbreviation']),
                    'status': athlete.get('status', {}).get('name', ''),
                    'rosterGroup': group['position'],
                    'rosterFetchedAt': roster_meta['fetchedAt'],
                    'injuries': [{'status': injury.get('status', ''), 'date': injury.get('date', '')} for injury in athlete.get('injuries', [])],
                    'sourceUrl': next((link['href'] for link in athlete.get('links', []) if 'playercard' in link.get('rel', [])), ''),
                    'photoSource': athlete.get('headshot', {}).get('href', previous.get('photoSource', '')),
                })
                person.setdefault('photo', '')
                if previous.get('statsFetchedAt'):
                    person['statsFetchedAt'] = previous['statsFetchedAt']
                elif previous.get('seasonStats') or previous.get('stats'):
                    person['statsFetchedAt'] = previous_team.get('source', {}).get('statsFetchedAt') or previous_team.get('source', {}).get('fetchedAt', seed.get('fetchedAt', ''))
                else:
                    person['statsFetchedAt'] = ''
                person.setdefault('stats', {})
                person.setdefault('seasonStats', {})
                person.setdefault('statsStatus', 'Not available in the roster feed')
                roster.append(person)
        if len(roster) != len({person['id'] for person in roster}):
            raise ValueError('Duplicate roster player: ' + team['id'])
        depth = json.loads((raw / depth_file).read_text())
        lineup, offense_name, defense_name = make_lineup(depth, {person['id'] for person in roster})
        team.update({'roster': roster, 'record': response['team'].get('recordSummary', team.get('record', '')), 'catalogVersion': VERSION, 'startingLineup': lineup, 'depthChart': slim_depth(depth)})
        team['source'].update({
            'season': season, 'seasonType': response['season']['name'],
            'fetchedAt': roster_meta['fetchedAt'], 'rosterFetchedAt': roster_meta['fetchedAt'],
            'rosterProviderUpdatedAt': response.get('timestamp', ''), 'roster': roster_meta['url'],
            'statsFetchedAt': old_source.get('statsFetchedAt') or old_source.get('fetchedAt', seed.get('fetchedAt', '')),
            'depthChart': depth_meta['url'], 'depthChartFetchedAt': depth_meta['fetchedAt'],
            'lineupSource': 'ESPN published depth chart', 'offenseFormation': offense_name, 'defenseFormation': defense_name,
            'lineupNote': 'Published first player in each depth-chart slot; availability is shown separately. Confirm game-day actives before broadcast.',
        })
        report.append({'team': team['abbr'], 'players': len(roster), 'added': len({p['id'] for p in roster} - {p['id'] for p in next(t for t in seed['teams'] if t['id'] == team['id'])['roster']}), 'quarterback': next(p['name'] for p in roster if p['id'] == lineup['quarterback']), 'formation': lineup['formation'], 'unassigned': sum(not value for value in lineup['offense'] + lineup['defense'] + [lineup['quarterback']] + list(lineup['specialTeams'].values()))})
    catalog['catalogVersion'] = VERSION
    catalog['fetchedAt'] = max(entry['fetchedAt'] for entry in manifest.values() if 'fetchedAt' in entry)
    return catalog, report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--raw-directory', required=True)
    parser.add_argument('--catalog', default=str(Path(__file__).resolve().parents[1] / 'nfl-2026.json'))
    parser.add_argument('--output', required=True)
    parser.add_argument('--report', required=True)
    args = parser.parse_args()
    catalog, report = build(json.loads(Path(args.catalog).read_text()), args.raw_directory)
    Path(args.output).write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')))
    Path(args.report).write_text(json.dumps(report, indent=2))
    print(json.dumps({'teams': len(catalog['teams']), 'players': sum(len(team['roster']) for team in catalog['teams']), 'unassignedStarterSlots': sum(team['unassigned'] for team in report)}))


if __name__ == '__main__':
    main()
