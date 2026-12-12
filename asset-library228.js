import {groupedPlayerOptions} from './player-options228.js?v=update248';
import {nflLogoAssignments226} from './nfl-logos226.js';
import {mlbLogoAssignments236} from './mlb-logos236.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds = {team:'Team logos', player:'Players', coach:'Coaches', branding:'Show logos', other:'Other images'};
const slots = {teamLogo:'Team logo', heroLogo:'Raised team logo / helmet', player:'Player photo', coach:'Coach photo', networkLogo:'Network logo', sponsorLogo:'Sponsor logo', secondaryLogo:'Secondary show logo', introLogo:'Intro logo', conferenceLogo:'Transition logo', storyImage:'Story wall image', campaignLogo:'Campaign logo', campaignImage:'Campaign custom image / QR'};
const brandingLabels = {networkLogo:'Network logo', sponsorLogo:'Sponsor logo', secondaryLogo:'Secondary show logo', introLogo:'Intro logo', conferenceLogo:'Transition logo'};
const option = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;

export function mergeCatalogAssets247(saved, catalog) {
  const bySource = new Map(catalog.map(item => [item.src, item]));
  const seen = new Set(saved.map(item => item.src));
  return [...saved.map(item => ({...bySource.get(item.src), ...item})), ...[...bySource.values()].filter(item => !seen.has(item.src))];
}

export function assetUses(state, catalog = []) {
  const uses = new Map();
  const add = (src, label) => { if (src) uses.set(src, [...new Set([...(uses.get(src) || []), label])]); };
  for (const item of catalog) for (const target of item.assignments || []) {
    add(item.src, `${target.teamAbbr || target.teamName} · ${target.name}${target.role ? ' · ' + target.role : ''} · Saved team`);
  }
  // These assignments predate the library and apply to every NFL score feed,
  // even when that team is not the current home or away team.
  for (const team of nflLogoAssignments226) {
    const src = 'broadcast-logos226/teams/' + team.file;
    const label = `${team.code} · Bottom scores & Feed scorebug`;
    add(src, label); add(new URL('./' + src, import.meta.url).href, label);
  }
  for (const team of mlbLogoAssignments236) {
    const src = 'broadcast-logos236/mlb/' + team.file;
    const label = `MLB ${team.code} · Default bottom scores & Feed scorebug`;
    add(src, label); add(new URL('./' + src, import.meta.url).href, label);
  }
  for (const [side, team] of Object.entries(state.teams || {})) {
    const label = team.abbr || team.name || (side === 'away' ? 'Away team' : 'Home team');
    add(team.logo, `${label} · team logo`); add(team.heroLogo, `${label} · raised logo`);
    for (const player of team.roster || []) add(player.photo, `${label} · ${player.number || ''} ${player.name}`.trim());
    for (const coach of team.staff || []) add(coach.photo, `${label} · ${coach.name}`);
  }
  for (const [field, label] of Object.entries(brandingLabels)) add(state.branding?.[field], label);
  add(state.preview?.storyImage, 'Story wall · preview');
  const campaignCues = [[state.preview, 'preview'], [state.program?.graphic, 'on air'], ...Object.values(state.program?.cueLibrary || {}).map(cue => [cue, 'saved graphic']), ...(state.program?.playlist || []).map(row => [row.cue, `playlist · ${row.name || 'Campaign'}`])];
  for (const [cue, label] of campaignCues) {
    if (cue?.type !== 'inspirechange') continue;
    add(cue.campaignLogo, `Campaign logo · ${label}`);
    add(cue.campaignImage, `Campaign custom image / QR · ${label}`);
  }
  return uses;
}

export function createAssetLibrary({getState, act, imageFile, toast, render, sampleLogo, isOpen = () => false}) {
  let selected = '', search = '', filter = '', page = 0, slot = 'teamLogo', side = 'away', person = '', pending = false, signature = '', catalog = [], catalogLoading = false;
  const pageSize = 24;
  const items = () => mergeCatalogAssets247(getState()?.assetLibrary?.items || [], catalog);
  const visibleItems = () => items().filter(a => (!filter || a.kind === filter) && `${a.name} ${a.filename} ${(a.assignments || []).map(t => `${t.teamName} ${t.teamAbbr} ${t.name} ${t.role}`).join(' ')}`.toLowerCase().includes(search.toLowerCase().trim()));
  const current = () => { const all = items(); return all.find(a => a.id === selected) || all.find(a => a.src === catalog.find(c => c.id === selected)?.src); };
  async function loadCatalog(root) {
    if (catalogLoading) return;
    catalogLoading = true;
    try {
      const response = await fetch('/api/teams?assets=1');
      if (!response.ok) throw Error('Unable to load saved-team assets.');
      const data = await response.json();
      catalog = Array.isArray(data.items) ? data.items : [];
      if (!selected && items().length) selected = items()[0].id;
      if (root.isConnected && isOpen()) { refresh(root); const count=root.querySelector('[data-asset-total247]'); if(count)count.textContent=items().length+' IMAGES'; }
    } catch (error) { if(root.isConnected && isOpen()) toast(error.message,true); }
    finally { catalogLoading = false; }
  }
  const teamSelect = state => `<label>Team<select id="asset-team228">${Object.entries(state.teams).map(([key,t]) => option(key, t.name || (key === 'away' ? 'Away team' : 'Home team'), side)).join('')}</select></label>`;
  function assignment(state) {
    const team = state.teams[side];
    let extra = '';
    if (['teamLogo','heroLogo','player','coach'].includes(slot)) extra += teamSelect(state);
    if (slot === 'player') extra += `<label>Player<select id="asset-person228" required>${groupedPlayerOptions(team.roster, person, {placeholder:'Choose a player'})}</select></label>`;
    if (slot === 'coach') extra += `<label>Coach<select id="asset-person228" required>${option('', 'Choose a coach', person)}${(team.staff || []).map(p => option(p.id, `${p.name} · ${p.role}`, person)).join('')}</select></label>`;
    return `<form id="asset-assign228"><h3>Assign asset</h3><label>Use as<select id="asset-slot228">${Object.entries(slots).map(([key,label]) => option(key,label,slot)).join('')}</select></label><div class="asset-target228">${extra}</div>${slot === 'storyImage' ? '<p class="help">Opens this image in the Story wall preview. Use Take Live when ready.</p>' : ['campaignLogo','campaignImage'].includes(slot) ? '<p class="help">Opens this image in the campaign preview. Use Take Live when ready.</p>' : '<p class="help">Assigning replaces the image in this slot. Current team and show images update wherever they are used.</p>'}<button class="primary">Assign asset</button><p id="asset-assignment-status228" role="status"></p></form>`;
  }
  function cards() {
    const list = visibleItems(), pages = Math.max(1, Math.ceil(list.length / pageSize)); page = Math.min(page, pages - 1);
    const uses = assetUses(getState(), catalog);
    return `<div class="asset-count228" role="status">${list.length} asset${list.length === 1 ? '' : 's'}${search || filter ? ' found' : ''}</div><div class="asset-grid228">${list.slice(page * pageSize, (page + 1) * pageSize).map(a => `<button type="button" class="asset-tile228${a.id === selected ? ' is-selected' : ''}" data-asset228="${esc(a.id)}" aria-pressed="${a.id === selected}" title="${esc(a.name)}"><span class="asset-thumb228"><img src="${esc(a.src)}" alt="" loading="lazy"></span><strong>${esc(a.name)}</strong><small>${esc(kinds[a.kind] || 'Image')}${uses.has(a.src) ? ' · Assigned' : ''}</small></button>`).join('') || '<p class="help">No matching assets. Try another search or upload images above.</p>'}</div><div class="asset-paging228"><button type="button" data-asset-page228="-1"${page === 0 ? ' disabled' : ''}>Previous</button><span>Page ${page + 1} of ${pages}</span><button type="button" data-asset-page228="1"${page >= pages - 1 ? ' disabled' : ''}>Next</button></div>`;
  }
  function detail() {
    const a = current();
    if (!a) return '<div class="asset-empty228"><h3>Select an asset</h3><p>Choose an image to rename it or assign it to a team, player, coach, or show graphic.</p></div>';
    const uses = assetUses(getState(), catalog).get(a.src) || [];
    return `<div class="asset-detail-image228"><img src="${esc(a.src)}" alt="${esc(a.name)}"></div><form id="asset-rename228"><label>Asset name<input name="name" maxlength="120" required value="${esc(a.name)}"></label><p class="help asset-filename228">Original file: ${esc(a.filename || 'Existing show image')}</p><button>Save name</button></form><div class="asset-usage228"><h3>Assignments</h3>${uses.length ? `<ul>${uses.map(u => `<li>${esc(u)}</li>`).join('')}</ul>` : '<p class="help">No current assignments.</p>'}</div>${assignment(getState())}`;
  }
  function view() {
    if (!selected && items().length) selected = items()[0].id;
    return `<div class="asset-library228"><div class="section-top"><div><h2>Asset library</h2><p>Team logos and linked player and coach photos are assigned automatically when you choose a team. Search by team or person to review those assignments, or upload your own images.</p></div><span class="pill" data-asset-total247>${items().length} IMAGES</span></div><form class="card asset-upload228" id="asset-upload228"><div><h3>Upload images</h3><p class="help">PNG, JPEG, or WebP · up to 2 MB each · up to 20 files at once. Alternate filenames such as -1 stay separate. Your library stays available when you import or clear a game.</p></div><label>Images<input id="asset-files228" type="file" accept="image/png,image/jpeg,image/webp" multiple required></label><label>Category<select id="asset-kind228">${Object.entries(kinds).map(([key,label]) => option(key,label,'other')).join('')}</select></label><button class="primary">Upload to library</button><p id="asset-upload-status228" role="status"></p></form><div class="asset-layout228"><article class="card asset-browser228"><div class="asset-filters228"><label>Search assets<input type="search" id="asset-search228" value="${esc(search)}" placeholder="Team, player, coach, or filename"></label><label>Category<select id="asset-filter228">${option('','All images',filter)}${Object.entries(kinds).map(([key,label]) => option(key,label,filter)).join('')}</select></label></div><div id="asset-results228">${cards()}</div></article><aside class="card asset-detail228" id="asset-detail228" aria-label="Selected asset">${detail()}</aside></div></div>`;
  }
  function wireCards(root) {
    root.querySelectorAll('[data-asset228]').forEach(button => button.onclick = () => { selected = button.dataset.asset228; refresh(root); });
    root.querySelectorAll('[data-asset-page228]').forEach(button => button.onclick = () => { page += Number(button.dataset.assetPage228); refresh(root); });
  }
  function refresh(root) {
    if (!root.isConnected || !root.querySelector('#asset-results228')) return;
    root.querySelector('#asset-results228').innerHTML = cards();
    root.querySelector('#asset-detail228').innerHTML = detail();
    wireCards(root); wireDetail(root);
  }
  async function run(button, task) {
    if (pending) return;
    pending = true; if (button) button.disabled = true;
    try { await task(); } catch (error) { toast(error.message || 'Unable to save asset.', true); }
    finally { pending = false; if (button?.isConnected) button.disabled = false; const status=document.querySelector('#asset-upload-status228'); if(status)status.textContent=''; }
  }
  function wireDetail(root) {
    const rename = root.querySelector('#asset-rename228');
    if (rename) rename.onsubmit = e => { e.preventDefault(); const a = current(), name = rename.elements.name.value.trim(); run(e.submitter, async () => { await act('asset_rename', {id:a.id,name}); selected=items().find(item=>item.src===a.src)?.id||selected; toast('Asset name saved. Original filename kept.'); refresh(root); }); };
    const choose = root.querySelector('#asset-slot228');
    if (choose) choose.onchange = () => { slot = choose.value; person = ''; root.querySelector('#asset-detail228').innerHTML = detail(); wireDetail(root); };
    const team = root.querySelector('#asset-team228');
    if (team) team.onchange = () => { side = team.value; person = ''; root.querySelector('#asset-detail228').innerHTML = detail(); wireDetail(root); };
    const player = root.querySelector('#asset-person228'); if (player) player.onchange = () => { person = player.value; };
    const assign = root.querySelector('#asset-assign228');
    if (assign) assign.onsubmit = e => { e.preventDefault(); const a = current(), chosenSlot = slot, chosenSide = side, chosenPerson = person; run(e.submitter, async () => {
      let target;
      if (['teamLogo','heroLogo'].includes(chosenSlot)) target = {type:'team',side:chosenSide,field:chosenSlot === 'teamLogo' ? 'logo' : 'heroLogo'};
      else if (['player','coach'].includes(chosenSlot)) { if (!chosenPerson) throw Error(`Choose a ${chosenSlot}.`); target = {type:chosenSlot,side:chosenSide,personId:chosenPerson}; }
      else if (['storyImage','campaignLogo','campaignImage'].includes(chosenSlot)) target = {type:'preview',field:chosenSlot};
      else { target = {type:'branding',field:chosenSlot}; if (chosenSlot === 'conferenceLogo' && sampleLogo) target.autoColor = await sampleLogo(a.src); }
      await act('asset_assign', {id:a.id,target}); await loadCatalog(root); selected=items().find(item=>item.src===a.src)?.id||selected; refresh(root); toast(`Assigned ${a.name} to ${slots[chosenSlot].toLowerCase()}.`);
    }); };
  }
  function bind(root) {
    wireCards(root); wireDetail(root);
    loadCatalog(root);
    root.querySelector('#asset-search228').oninput = e => { search = e.target.value; page = 0; refresh(root); };
    root.querySelector('#asset-filter228').onchange = e => { filter = e.target.value; page = 0; refresh(root); };
    root.querySelector('#asset-upload228').onsubmit = e => { e.preventDefault(); const files = [...root.querySelector('#asset-files228').files], kind = root.querySelector('#asset-kind228').value; run(e.submitter, async () => {
      if (!files.length || files.length > 20) throw Error('Choose between 1 and 20 images.');
      root.querySelector('#asset-upload-status228').textContent = 'Reading images…';
      const uploaded = [];
      for (const file of files) { const src = await imageFile(file); if (!src) throw Error(`${file.name} is empty.`); uploaded.push({name:file.name.replace(/\.[^.]+$/, '').slice(0,120),filename:file.name,src,kind}); }
      await act('asset_upload', {items:uploaded});
      selected = items().find(a => a.src === uploaded[0].src)?.id || selected; search = ''; filter = ''; page = 0;
      toast(`${files.length} image${files.length === 1 ? '' : 's'} added to your library.`); pending = false; render();
    }); };
  }
  function observe() {
    const next = JSON.stringify((getState()?.assetLibrary?.items || []).map(a => [a.id,a.name,a.kind,a.filename,a.src?.length]));
    const changed = signature && signature !== next; signature = next;
    if (changed && isOpen() && !pending && !document.querySelector('#controls')?.contains(document.activeElement)) render();
  }
  return {view,bind,observe};
}
