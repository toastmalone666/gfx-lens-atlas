const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lenses, meta } = require('../data/lenses.json');
const { defaults, filterLenses, normalize } = require('../core.js');
const find = overrides => filterLenses(lenses, { ...defaults, ...overrides });

test('all source entries have unique identities and known coverage states', () => {
  assert.equal(lenses.length, 1057);
  assert.deepEqual(meta.counts, { direct: 1001, reducer: 56 });
  assert.equal(new Set(lenses.map(l => l.id)).size, lenses.length);
  assert.equal(find({}).length, 1001);
  assert.equal(find({ setup: 'reducer' }).length, 56);
  for (const l of lenses) for (const c of Object.values(l.coverage)) assert.ok(['good','soft','limited','hard','unknown'].includes(c.status));
});
test('source colors map to correct crop ratings, including merged cells', () => {
  const byId = Object.fromEntries(lenses.map(l => [l.id, l]));
  assert.equal(byId['lens-34'].coverage.full.status, 'hard');
  assert.equal(byId['lens-34'].coverage.pano.status, 'good');
  assert.equal(byId['lens-37'].coverage.square.status, 'unknown');
  for (const crop of ['full','pano','square']) {
    assert.equal(byId['lens-50'].coverage[crop].status, 'limited');
    assert.equal(byId['lens-50'].coverage[crop].sourceCell, 'E50');
    assert.equal(byId['lens-598'].coverage[crop].status, 'good');
    assert.equal(byId['lens-598'].coverage[crop].note, 'at least at 2oomm, wider angles may vary');
  }
  for (const l of lenses.filter(l => l.setup === 'reducer')) for (const c of Object.values(l.coverage)) assert.equal(c.status, 'unknown');
});
test('search handles source numeric spelling, accents, f-stops and multiple words', () => {
  assert.equal(normalize('Voigtländer 5o f/1.4'), 'voigtlander 50 1.4');
  const a = find({ q: '50 f/1.4 Zeiss' });
  assert.ok(a.length > 0);
  assert.ok(a.some(l => l.id === 'lens-400'));
  assert.ok(find({ q: 'voigtlander' }).length > 0);
  assert.equal(find({ q: 'thislensdoesnotexist' }).length, 0);
});
test('crop filter actually changes the set of usable lenses', () => {
  const full = find({ coverage: 'good' });
  const pano = find({ coverage: 'good', crop: 'pano' });
  assert.equal(full.length, 533);
  assert.ok(pano.length > full.length);
  assert.ok(!full.some(l => l.id === 'lens-34'));
  assert.ok(pano.some(l => l.id === 'lens-34'));
});
test('focal filtering includes overlapping zooms and excludes gaps in grouped lenses', () => {
  assert.ok(find({ min: '20', max: '20' }).some(l => l.id === 'lens-37'));
  assert.ok(!find({ min: '20', max: '20' }).some(l => l.id === 'lens-67'));
  assert.ok(find({ min: '21', max: '21' }).some(l => l.id === 'lens-67'));
  assert.equal(find({ min: '100', max: '10' }).length, 0);
});
test('combined filters, saved set and coverage sorting stay coherent', () => {
  assert.ok(find({ brand: 'Canon', mount: 'Canon EF', kind: 'Zoom' }).every(l => l.brand === 'Canon' && l.mounts.includes('Canon EF') && l.kind === 'Zoom'));
  assert.deepEqual(filterLenses(lenses, { ...defaults, saved: true }, new Set(['lens-34'])).map(l => l.id), ['lens-34']);
  assert.equal(find({ sort: 'coverage' })[0].coverage.full.status, 'good');
});
test('JSON and browser data stay identical', () => {
  const fs = require('node:fs'); const vm = require('node:vm');
  const sandbox = { window: {} }; vm.runInNewContext(fs.readFileSync(require.resolve('../data/lenses.js'), 'utf8'), sandbox);
  assert.equal(JSON.stringify(sandbox.window.GFX_DATA), JSON.stringify({ meta, lenses }));
});
test('chan blog reference IDs correct source o substitutions while preserving original notes', () => {
  let corrected = 0;
  for (const lens of lenses) {
    const sourceLinks = lens.notes.match(/chan\.nds\.hk\/blog\/\?p=[0-9o]+/gi) || [];
    for (const source of sourceLinks.filter(link => /o/i.test(link.split('?p=')[1]))) {
      const expected = source.replace(/(\?p=)([0-9o]+)/i, (_, prefix, id) => prefix + id.replace(/o/gi, '0'));
      assert.ok(lens.links.includes(expected), `${lens.id}: missing ${expected}`);
      assert.ok(!lens.links.includes(source), `${lens.id}: uncorrected ${source}`);
      assert.ok(Object.values(lens.sourceCells).some(cell => cell.includes(source)), `${lens.id}: source not retained`);
      corrected++;
    }
    for (const link of lens.links) {
      assert.doesNotMatch(link, /chan\.nds\.hk\/blog\/\?p=[0-9o]*o/i);
    }
  }
  assert.equal(corrected, 40);
});
