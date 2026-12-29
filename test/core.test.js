const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const K = require('../js/core.js');
const q = (id, s) => K.question(K.BY_ID[id], s), j = (t, id, s) => K.judge(t, q(id, s));

test('every country has a flag, capital, region and coordinates', () => {
  assert.equal(K.C.length, 197);
  for (const c of K.C) {
    assert.ok(fs.existsSync(path.join(__dirname, '../flags', c.id.toLowerCase() + '.svg')), c.id);
    assert.ok(c.cap && c.region && c.cur, c.id);
    assert.ok(Math.abs(c.at[0]) > 0.1 && Math.abs(c.at[1]) > 0.05 && Math.abs(c.at[0]) < 66, c.id);
  }
});
test('typed answers: accents, abbreviations and small typos pass', () => {
  assert.equal(j('chisinau', 'MD', 'cap'), 'right');
  assert.equal(j('washington dc', 'US', 'cap'), 'right');
  assert.equal(j('st. johns', 'AG', 'cap'), 'right');
  assert.equal(j("ndjamena", 'TD', 'cap'), 'right');
  assert.equal(j('Ouagadougo', 'BF', 'cap'), 'typo');
  assert.equal(j('cote divoire', 'CI', 'rev'), 'right');
  assert.equal(j('  ', 'FR', 'cap'), 'empty');
});
test('real places are never taken as typos', () => {
  assert.equal(j('Kingston', 'VC', 'cap'), 'wrong');
  assert.equal(j('Kingstown', 'JM', 'cap'), 'wrong');
  assert.equal(j('Austria', 'AU', 'flag'), 'wrong');
  assert.equal(j('Niger', 'NG', 'flag'), 'wrong');
  assert.equal(j('Iran', 'IQ', 'flag'), 'wrong');
  assert.equal(j('Dominica', 'DO', 'rev'), 'wrong');
});
test('no answer is accepted for a different country, except identical flags', () => {
  for (const s of ['cap', 'flag', 'rev']) for (const a of K.C) for (const b of K.C) {
    if (a === b || (s === 'flag' && K.SAME_FLAG.some(g => g.includes(a.id) && g.includes(b.id)))) continue;
    if (s === 'cap' && (b.alt || []).includes(a.cap)) continue; // Jerusalem, for Palestine
    const r = K.judge(s === 'cap' ? a.cap : a.name, K.question(b, s));
    if (['right', 'typo'].includes(r)) assert.fail(`${a.name} accepted for ${b.name} (${s})`);
  }
});
test('several-capital countries', () => {
  assert.equal(j('La Paz', 'BO', 'cap'), 'right');
  assert.equal(j('Cape Town', 'ZA', 'cap'), 'right');
  assert.equal(j('Cape Town', 'ZA', 'sat'), 'wrong');
  assert.equal(j('Monaco', 'ID', 'flag'), 'right');
  assert.equal(j('France', 'FR', 'sat'), 'country');
  assert.equal(j('Turkey', 'TR', 'sat'), 'country');
});
test('choices: four distinct, exactly one acceptable', () => {
  const r = K.rng(1), all = K.pool({ region: 'All', level: 'all', extra: true, skills: { cap: 1, rev: 1, flag: 1, sat: 1 } });
  assert.equal(all.length, 197 * 4 + K.X.length);
  for (const x of all) {
    const c = K.choices(x, r);
    assert.equal(new Set(c).size, 4, x.key);
    assert.equal(c.filter(o => K.judge(o, x) === 'right').length, 1, x.key + ' ' + c);
  }
});
test('spaced repetition', () => {
  let c = K.review(null, true, 100);
  assert.deepEqual([c.b, c.due], [1, 101]);
  assert.equal(K.review(c, true, 100).b, 1);
  c = K.review(c, true, 101);
  assert.deepEqual([c.b, c.due], [2, 104]);
  c = K.review(c, false, 104);
  assert.deepEqual([c.b, c.due], [0, 104]);
});
test('daily bee is stable and varies by day', () => {
  const a = K.daily('2026-12-29').map(x => x.key);
  assert.deepEqual(a, K.daily('2026-12-29').map(x => x.key));
  assert.notDeepEqual(a, K.daily('2026-12-30').map(x => x.key));
  assert.equal(new Set(a.map(k => k.split(':')[0])).size, 10);
});
test('ladder runs past the end of a small pool, clues never name the answer', () => {
  const r = K.rng(3), used = new Set(), p = K.pool({ region: 'South America', level: 'known', skills: { cap: 1 } });
  for (let i = 0; i < 60; i++) assert.ok(K.ladder(p, 1 + i % 7, used, r));
  for (const c of K.C) for (const k of K.clues(c)) assert.ok(!K.norm(k.text).includes(K.norm(c.cap)) || c.nb.some(n => K.norm(n).includes(K.norm(c.cap))), c.id + k.text);
});
test('look-alike groups use real ids and never pair identical flags', () => {
  for (const g of K.LOOKALIKES) { g.forEach(id => assert.ok(K.BY_ID[id], id)); for (const s of K.SAME_FLAG) assert.ok(!s.every(i => g.includes(i))); }
});
