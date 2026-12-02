(function (root) {
  'use strict';
  const statuses = {
    good: { label: 'Good', rank: 0 },
    soft: { label: 'Soft vignette / smear', rank: 1 },
    limited: { label: 'Limited zoom range', rank: 2 },
    hard: { label: 'Hard vignette', rank: 3 },
    unknown: { label: 'Unrated', rank: 4 }
  };
  const defaults = { q: '', crop: 'full', coverage: '', brand: '', type: '', kind: '', mount: '', min: '', max: '', setup: 'direct', sort: 'focal', saved: false };
  function normalize(value) {
    return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[0-9o]+(?:\.[0-9o]+)?/g, x => /\d/.test(x) ? x.replace(/o/g, '0') : x)
      .replace(/f\s*\/\s*(?=\d)/g, '').replace(/(\d)mm\b/g, '$1').replace(/[^a-z0-9.]+/g, ' ').trim();
  }
  function indexLens(lens) {
    return normalize([lens.name, lens.originalName, lens.brand, lens.type, lens.kind, lens.mounts.join(' '), lens.notes, ...Object.values(lens.coverage).map(c => c.note)].join(' '));
  }
  function boundsError(state) {
    if ((state.min !== '' && (!Number.isFinite(Number(state.min)) || Number(state.min) < 0)) || (state.max !== '' && (!Number.isFinite(Number(state.max)) || Number(state.max) < 0))) return 'Use positive focal lengths.';
    return state.min !== '' && state.max !== '' && Number(state.min) > Number(state.max) ? 'The minimum focal length must be smaller than the maximum.' : '';
  }
  function filterLenses(lenses, state, savedIds = new Set()) {
    if (boundsError(state)) return [];
    const terms = normalize(state.q).split(/\s+/).filter(Boolean);
    return lenses.filter(lens => {
      if (state.setup !== 'all' && lens.setup !== state.setup) return false;
      if (state.saved && !savedIds.has(lens.id)) return false;
      if (state.brand && lens.brand !== state.brand) return false;
      if (state.type && lens.type !== state.type) return false;
      if (state.kind && lens.kind !== state.kind) return false;
      if (state.mount && !lens.mounts.includes(state.mount)) return false;
      const min = state.min === '' ? -Infinity : Number(state.min), max = state.max === '' ? Infinity : Number(state.max);
      if (lens.focalPoints.length ? !lens.focalPoints.some(f => f >= min && f <= max) : lens.focalMax < min || lens.focalMin > max) return false;
      const rating = lens.coverage[state.crop].status;
      if (state.coverage === 'usable' ? !['good', 'soft'].includes(rating) : state.coverage && rating !== state.coverage) return false;
      const search = lens.searchText || indexLens(lens);
      return terms.every(term => search.includes(term));
    }).sort((a, b) => {
      if (state.sort === 'brand') return a.brand.localeCompare(b.brand) || a.focalMin - b.focalMin || a.sourceRow - b.sourceRow;
      if (state.sort === 'coverage') return statuses[a.coverage[state.crop].status].rank - statuses[b.coverage[state.crop].status].rank || a.focalMin - b.focalMin || a.sourceRow - b.sourceRow;
      return a.focalMin - b.focalMin || a.focalMax - b.focalMax || a.sourceRow - b.sourceRow;
    });
  }
  const api = { statuses, defaults, normalize, indexLens, boundsError, filterLenses };
  root.GFXCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
