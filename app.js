(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const { defaults, statuses, indexLens, boundsError, filterLenses } = GFXCore;
  const data = window.GFX_DATA;
  if (!data) { $('result-count').textContent = 'Lens data could not be loaded. Please reload the page.'; return; }
  const lenses = data.lenses.map(l => ({ ...l, searchText: indexLens(l) }));
  const byId = new Map(lenses.map(l => [l.id, l]));
  const cropNames = { full: '4:3 · Full sensor', pano: 'Panorama · 1:3 / 24:65', square: '1:1 · Square' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const params = new URLSearchParams(location.search);
  const state = { ...defaults };
  let visibleCount = 48;
  let selected = [];
  let saved = new Set();
  try { const stored = JSON.parse(localStorage.getItem('gfx-atlas-saved') || '[]'); if (Array.isArray(stored)) saved = new Set(stored.filter(id => byId.has(id))); } catch (_) { /* Storage may be disabled. */ }
  const controls = ['coverage', 'brand', 'type', 'kind', 'mount', 'min', 'max', 'setup', 'sort'];
  for (const [id, values] of [['brand', lenses.map(l => l.brand)], ['type', lenses.map(l => l.type)], ['mount', lenses.flatMap(l => l.mounts)]]) {
    [...new Set(values)].sort((a, b) => a.localeCompare(b)).forEach(value => { const option = document.createElement('option'); option.value = value; option.textContent = value; $(id).append(option); });
  }
  for (const key of Object.keys(defaults)) {
    const value = params.get(key);
    if (value === null) continue;
    if (key === 'saved') state.saved = value === '1';
    else if (key === 'q') state.q = value.slice(0, 300);
    else if (key === 'crop') { if (Object.hasOwn(cropNames, value)) state.crop = value; }
    else if (key === 'min' || key === 'max') { if (Number.isFinite(Number(value)) && Number(value) >= 0) state[key] = value; }
    else if ([...$(key).options].some(o => o.value === value)) state[key] = value;
  }
  function syncControls() {
    $('search').value = state.q;
    controls.forEach(id => { $(id).value = state[id]; });
    document.querySelector(`input[name="crop"][value="${state.crop}"]`).checked = true;
    $('shortlist-toggle').setAttribute('aria-pressed', String(state.saved));
    $('saved-count').textContent = saved.size;
  }
  function updateUrl(lensId) {
    const query = new URLSearchParams();
    Object.entries(state).forEach(([key, value]) => { if (value !== defaults[key]) query.set(key, key === 'saved' ? '1' : value); });
    if (lensId) query.set('lens', lensId);
    try { history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : '') + location.hash); } catch (_) { /* file:// browsing may restrict history. */ }
  }
  function badge(status) { return `<span class="badge ${status}">${statuses[status].label}</span>`; }
  function card(lens) {
    const rating = lens.coverage[state.crop];
    const isSaved = saved.has(lens.id), isCompared = selected.includes(lens.id);
    return `<article class="lens-card"><div class="card-top"><span class="card-maker">${esc(lens.brand)}</span><button class="save-button ${isSaved ? 'is-saved' : ''}" data-save="${lens.id}" aria-label="${isSaved ? 'Unsave' : 'Save'} ${esc(lens.name)}" aria-pressed="${isSaved}">${isSaved ? '★' : '☆'}</button></div><button class="lens-title" data-detail="${lens.id}">${esc(lens.name)}</button><p class="lens-type">${esc(lens.type)} <span>·</span> ${esc(lens.kind)}</p><div class="card-rating"><span class="crop-caption">${esc(cropNames[state.crop])}</span>${badge(rating.status)}</div><p class="card-note">${esc(rating.note || lens.notes || 'No written notes in the source. Open the lens for all crop ratings.')}</p><div class="card-bottom"><button class="text-button details-button" data-detail="${lens.id}">Lens notes</button><label class="compare-check"><input type="checkbox" data-compare="${lens.id}" ${isCompared ? 'checked' : ''} ${selected.length >= 3 && !isCompared ? 'disabled' : ''}>Compare</label></div>${lens.setup === 'reducer' ? '<span class="setup-tag">With 0.71× focal reducer</span>' : ''}</article>`;
  }
  function render() {
    const results = filterLenses(lenses, state, saved);
    $('result-count').textContent = `${results.length.toLocaleString()} ${results.length === 1 ? 'lens entry' : 'lens entries'}`;
    $('result-context').textContent = `Coverage shown for ${cropNames[state.crop]}${state.saved ? ' · Your saved lenses' : ''}`;
    $('filter-error').textContent = boundsError(state);
    $('filter-error').hidden = !boundsError(state);
    $('lens-grid').innerHTML = results.slice(0, visibleCount).map(card).join('');
    $('empty').hidden = results.length > 0 || !!boundsError(state);
    $('load-more').hidden = results.length <= visibleCount;
    $('load-more').textContent = `Show more lenses (${Math.min(visibleCount, results.length)} of ${results.length})`;
    $('saved-count').textContent = saved.size;
    $('shortlist-toggle').setAttribute('aria-pressed', String(state.saved));
    $('compare-dock').hidden = selected.length === 0;
    $('compare-count').textContent = `${selected.length} of 3 selected`;
    $('compare-open').disabled = selected.length < 2;
    updateUrl($('lens-dialog').open ? $('lens-dialog').dataset.lens : null);
  }
  function refresh() { visibleCount = 48; render(); }
  function reset() { Object.assign(state, defaults); syncControls(); refresh(); }
  function openLens(id) {
    const lens = byId.get(id);
    if (!lens) return;
    const ratings = Object.entries(cropNames).map(([crop, label]) => `<div class="detail-rating"><div><strong>${label}</strong>${badge(lens.coverage[crop].status)}</div><p>${esc(lens.coverage[crop].note || 'No written crop-specific note.')}</p></div>`).join('');
    const urls = lens.links.map(url => `<li><a href="${esc(/^https?:\/\//i.test(url) ? url : 'https://' + url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></li>`).join('');
    $('lens-dialog-content').innerHTML = `<div class="dialog-head"><p class="eyebrow">${esc(lens.brand)} · Source row ${lens.sourceRow}</p><button class="close-button" data-close aria-label="Close lens details">×</button></div><h2 id="lens-dialog-title">${esc(lens.name)}</h2><p class="detail-subtitle">${esc(lens.type)} · ${esc(lens.kind)}${lens.mounts.length ? ' · ' + esc(lens.mounts.join(', ')) : ''}</p>${lens.setup === 'reducer' ? `<p class="notice">0.71× focal-reducer reference. The source lists ${esc(lens.reducedFocal)} mm after reduction and ${esc(lens.sourceEquivalent)} mm full-frame equivalent. No coverage rating is provided for this setup.</p>` : ''}<div class="detail-ratings">${ratings}</div><h3>Original notes</h3><p class="original-notes">${esc(lens.notes || 'No general note was provided for this lens.')}</p>${urls ? `<h3>References from the source</h3><p class="muted">Some chan.nds.hk blog IDs have been corrected from “o” to zero; original notes are preserved. Links have not been independently verified.</p><ul class="references">${urls}</ul>` : ''}<details class="source-details"><summary>Source & original wording</summary><p>© Christian Schnalzger, 2026. <em>${esc(data.meta.sheet)}</em>, row ${lens.sourceRow}. Imported ${esc(data.meta.importedOn)}.</p><p>Original lens label: <strong>${esc(lens.originalName)}</strong></p><p>Ratings follow the source colors. Read the notes before treating a rating as a general compatibility claim.</p></details><div class="dialog-actions"><button class="secondary-button" data-save="${lens.id}">${saved.has(id) ? '★ Saved' : '☆ Save lens'}</button><button class="secondary-button" data-copy="${lens.id}">Copy lens link</button><a class="text-button" target="_blank" rel="noopener noreferrer" href="https://github.com/toastmalone666/gfx-lens-atlas/issues/new?template=lens-report.yml&title=${encodeURIComponent('Lens report: ' + lens.name)}">Report a correction</a></div><p id="copy-status" class="muted" role="status"></p>`;
    $('lens-dialog').dataset.lens = id;
    if (!$('lens-dialog').open) $('lens-dialog').showModal();
    updateUrl(id);
  }
  function openCompare() {
    const chosen = selected.map(id => byId.get(id));
    $('compare-content').innerHTML = `<div class="comparison-scroll"><table class="comparison"><caption class="sr-only">Selected lens coverage and notes</caption><thead><tr><th scope="col">Lens</th>${chosen.map(l => `<th scope="col">${esc(l.name)}</th>`).join('')}</tr></thead><tbody>${Object.entries(cropNames).map(([crop, label]) => `<tr><th scope="row">${label}</th>${chosen.map(l => `<td>${badge(l.coverage[crop].status)}<p>${esc(l.coverage[crop].note)}</p></td>`).join('')}</tr>`).join('')}<tr><th scope="row">Lens type</th>${chosen.map(l => `<td>${esc(l.type)}</td>`).join('')}</tr><tr><th scope="row">Setup</th>${chosen.map(l => `<td>${l.setup === 'direct' ? 'Lens on GFX' : 'With 0.71× focal reducer'}</td>`).join('')}</tr><tr><th scope="row">Notes</th>${chosen.map(l => `<td class="original-notes">${esc(l.notes || 'No general note.')}</td>`).join('')}</tr><tr><th scope="row">Source row</th>${chosen.map(l => `<td>${l.sourceRow}</td>`).join('')}</tr></tbody></table></div>`;
    $('compare-dialog').showModal();
  }
  let searchTimer;
  $('search').addEventListener('input', event => { state.q = event.target.value; clearTimeout(searchTimer); searchTimer = setTimeout(refresh, 100); });
  controls.forEach(id => $(id).addEventListener(id === 'min' || id === 'max' ? 'input' : 'change', () => { state[id] = $(id).value; refresh(); }));
  document.querySelectorAll('input[name="crop"]').forEach(input => input.addEventListener('change', () => { state.crop = input.value; refresh(); }));
  $('reset').addEventListener('click', reset);
  $('empty-reset').addEventListener('click', reset);
  $('shortlist-toggle').addEventListener('click', () => { state.saved = !state.saved; refresh(); });
  $('load-more').addEventListener('click', () => { const firstNew = $('lens-grid').children.length; visibleCount += 48; render(); $('lens-grid').children[firstNew]?.querySelector('.lens-title')?.focus({ preventScroll: true }); });
  $('compare-open').addEventListener('click', openCompare);
  $('compare-clear').addEventListener('click', () => { selected = []; render(); });
  ['about-button', 'credit-button'].forEach(id => $(id).addEventListener('click', () => $('about-dialog').showModal()));
  document.addEventListener('click', async event => {
    const close = event.target.closest('[data-close]');
    if (close) { close.closest('dialog').close(); return; }
    const detail = event.target.closest('[data-detail]');
    if (detail) { openLens(detail.dataset.detail); return; }
    const save = event.target.closest('[data-save]');
    if (save) {
      const id = save.dataset.save;
      saved.has(id) ? saved.delete(id) : saved.add(id);
      try { localStorage.setItem('gfx-atlas-saved', JSON.stringify([...saved])); } catch (_) { /* Saved lenses still work for this visit. */ }
      render();
      if ($('lens-dialog').open) openLens($('lens-dialog').dataset.lens);
      else document.querySelector(`[data-save="${id}"]`)?.focus({ preventScroll: true });
      return;
    }
    const copy = event.target.closest('[data-copy]');
    if (copy) {
      const url = new URL(location.href); url.search = new URLSearchParams({ lens: copy.dataset.copy }).toString(); url.hash = '';
      try { await navigator.clipboard.writeText(url.href); $('copy-status').textContent = 'Lens link copied.'; }
      catch (_) { $('copy-status').textContent = url.href; }
    }
  });
  document.addEventListener('change', event => {
    if (!event.target.matches('[data-compare]')) return;
    const id = event.target.dataset.compare;
    if (event.target.checked && selected.length < 3) selected.push(id);
    else selected = selected.filter(x => x !== id);
    render();
    document.querySelector(`[data-compare="${id}"]`)?.focus({ preventScroll: true });
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
    dialog.addEventListener('close', () => { if (dialog.id === 'lens-dialog') updateUrl(); });
  });
  document.addEventListener('keydown', event => { if (event.key === '/' && !document.querySelector('dialog[open]') && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) { event.preventDefault(); $('search').focus(); } });
  syncControls(); render();
  if (byId.has(params.get('lens'))) openLens(params.get('lens'));
})();
