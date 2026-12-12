const cleanUrl = value => {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};

export function starterSummary247(team, lineup = team.startingLineup) {
  const roster = new Set((team.roster || []).map(player => player.id));
  const assigned = id => Boolean(id && roster.has(id));
  return {
    offense: (lineup?.offense || []).filter(assigned).length,
    defense: (lineup?.defense || []).filter(assigned).length,
    quarterback: assigned(lineup?.quarterback),
    special: Object.values(lineup?.specialTeams || {}).filter(assigned).length,
    published: Boolean(cleanUrl(team.source?.depthChart) && team.startingLineup && ([...(team.startingLineup.offense || []), ...(team.startingLineup.defense || []), team.startingLineup.quarterback, ...Object.values(team.startingLineup.specialTeams || {})].some(assigned))),
    date: String(team.source?.depthChartFetchedAt || '').slice(0, 10),
    url: cleanUrl(team.source?.depthChart),
    manual: team.lineupSource === 'manual'
  };
}

export function starterCard247(team, lineup, esc) {
  if (!team.catalogId && !team.startingLineup) return '';
  const summary = starterSummary247(team, lineup);
  const title = summary.manual ? 'Saved manual lineup' : summary.published ? 'Published depth-chart starters' : 'Starting assignments';
  return `<div class="card starter-status247" style="margin-bottom:18px"><h3>${title}</h3><p>${summary.quarterback ? 'QB assigned' : 'QB unassigned'} · ${summary.offense}/10 offense · ${summary.defense}/11 defense · ${summary.special}/6 special teams${summary.date ? ' · Retrieved ' + esc(summary.date) + ' UTC' : ''}</p>${summary.published ? `<p class="help">You can adjust any position below. Published depth charts may include injured players; review player status before the show.</p><button type="button" id="load-starters247">Use latest published starters</button><span class="help"> Replaces the current lineup with the published assignments where available.</span>` : '<p class="help">No published starting lineup is available for this team. Assign its players below.</p>'}${summary.url ? `<p><a style="color:#b9d7ff" href="${esc(summary.url)}" target="_blank" rel="noopener">View depth-chart source</a></p>` : ''}</div>`;
}
