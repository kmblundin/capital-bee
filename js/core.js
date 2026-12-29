// Game rules with no DOM access, so they can be tested in Node.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { COUNTRIES, EXTRA_CITIES };
  const { COUNTRIES: C, EXTRA_CITIES: X } = D;
  const BY_ID = Object.fromEntries([...C, ...X].map(p => [p.id, p]));

  const SKILLS = {
    cap: { label: 'Capitals', ask: 'What is the capital?' },
    rev: { label: 'Countries by capital', ask: 'Which country has this capital?' },
    flag: { label: 'Flags', ask: 'Whose flag is this?' },
    sat: { label: 'Satellite', ask: 'Which city is this?' },
  };

  // Flags that can't be told apart fairly at one size: either answer counts.
  const SAME_FLAG = [['ID', 'MC'], ['RO', 'TD']];
  const LOOKALIKES = [
    ['RO', 'MD', 'AD'], ['ID', 'PL', 'SG'], ['IE', 'CI', 'IN', 'NE'], ['NL', 'LU', 'HR', 'PY'], ['SN', 'ML', 'GN', 'CM'],
    ['AU', 'NZ', 'FJ', 'TV'], ['NO', 'IS', 'DK', 'FI'], ['RU', 'SI', 'SK', 'RS'], ['VE', 'CO', 'EC'], ['SD', 'PS', 'JO', 'KW'],
    ['YE', 'SY', 'EG', 'IQ'], ['QA', 'BH'], ['SV', 'HN', 'NI', 'GT'], ['LV', 'AT', 'PE'], ['KE', 'SS', 'GM'],
    ['BO', 'GH', 'ET', 'LT'], ['BG', 'HU', 'IT', 'MX'], ['CU', 'PH', 'CZ'], ['TR', 'TN'], ['US', 'LR', 'MY'],
    ['HT', 'LI'], ['BE', 'DE'], ['BD', 'JP', 'PW'], ['TZ', 'NA', 'CG', 'KN'], ['UY', 'GR'], ['VN', 'CN', 'MA'], ['SO', 'FM', 'HN'],
  ];

  // ---------- randomness ----------
  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  function shuffle(a, r) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- judging typed answers ----------
  function norm(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/&/g, ' and ')
      .replace(/['’‘ʻ`.]/g, '').replace(/[^a-z]+/g, ' ').trim()
      .replace(/^the /, '').replace(/\bst\b/g, 'saint').replace(/ /g, '');
  }
  function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i), prev2;
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], prev2[j - 2] + 1);
      }
      prev2 = prev; prev = row;
    }
    return prev[b.length];
  }
  const countryNames = c => [c.name, ...(c.ok || [])];
  const cityNames = p => [p.cap, ...p.capOk];
  // Every real answer. A guess that matches one of these is that place, never a typo for another.
  const KNOWN = new Set([...C.flatMap(c => [...countryNames(c), ...cityNames(c), ...(c.alt || [])]), ...X.flatMap(cityNames)].map(norm));

  function judge(input, q) {
    const g = norm(input);
    if (!g) return 'empty';
    const ok = q.accept.map(norm);
    if (ok.includes(g)) return 'right';
    if (q.skill === 'sat' && countryNames(BY_ID[q.place.of || q.place.id]).map(norm).includes(g)) return 'country';
    if (KNOWN.has(g)) return 'wrong';
    const near = ok.some(a => distance(g, a) <= (a.length <= 4 ? 0 : a.length <= 7 ? 1 : 2));
    return near ? 'typo' : 'wrong';
  }

  // ---------- questions ----------
  function acceptFor(p, skill) {
    if (skill === 'cap') return [...cityNames(p), ...(p.alt || [])];
    if (skill === 'sat') return cityNames(p);
    if (skill === 'flag') return (SAME_FLAG.find(g => g.includes(p.id)) || [p.id]).flatMap(id => countryNames(BY_ID[id]));
    return countryNames(p);
  }
  function question(p, skill) {
    const city = skill === 'cap' || skill === 'sat';
    return { key: p.id + ':' + skill, place: p, skill, city, answer: city ? p.cap : p.name, accept: acceptFor(p, skill) };
  }
  function choices(q, r, n = 4) {
    const p = q.place, label = x => (q.city ? x.cap : x.name);
    const barred = new Set(q.accept.map(norm));
    if (p.alt) p.alt.forEach(a => barred.add(norm(a)));
    const pool = (q.skill === 'sat' ? [...C, ...X] : C).filter(x => x.id !== p.id && !barred.has(norm(label(x))));
    const out = [];
    const take = list => { for (const x of shuffle(list, r)) if (out.length < n - 1 && !out.includes(label(x))) out.push(label(x)); };
    if (q.skill === 'flag') {
      const g = LOOKALIKES.filter(l => l.includes(p.id)).flat().map(id => BY_ID[id]).filter(x => pool.includes(x));
      take(shuffle(g, r).slice(0, 2));
    }
    take(pool.filter(x => x.region === p.region && Math.abs(x.tier - p.tier) <= 1));
    take(pool.filter(x => x.region === p.region));
    take(pool);
    return shuffle([q.answer, ...out], r);
  }
  function hints(q) {
    const letters = [...q.answer];
    const first = `Starts with ${letters[0]}, ${letters.filter(c => /\p{L}/u.test(c)).length} letters`;
    const half = letters.map((c, i) => (!/\p{L}/u.test(c) || i % 2 === 0 ? c : '·')).join('');
    return q.skill === 'cap' ? [first, half] : q.skill === 'sat' ? [`${q.place.region}. You can zoom out further now.`, first, half] : [q.place.region, first, half];
  }

  // ---------- which places are in play ----------
  function pool(s) {
    const okRegion = p => s.region === 'All' || p.region === s.region;
    const okTier = p => s.level === 'all' || (s.level === 'known' ? p.tier === 1 : p.tier === 3);
    const out = [];
    for (const p of C) if (okRegion(p) && okTier(p)) for (const k of Object.keys(SKILLS)) if (s.skills[k]) out.push(question(p, k));
    if (s.skills.sat && s.extra) for (const p of X) if (okRegion(p) && okTier(p)) out.push(question(p, 'sat'));
    return out;
  }

  // Difficulty climbs a tier at a time as rounds pass.
  function ladder(all, round, used, r) {
    const w = [[8, 1, 0], [4, 5, 1], [2, 5, 3], [1, 4, 5], [0, 2, 8]][Math.min(round, 5) - 1];
    let free = all.filter(q => !used.has(q.key));
    if (!free.length) { used.clear(); free = all; }
    const tiers = [1, 2, 3].map(t => free.filter(q => q.place.tier === t));
    const total = tiers.reduce((s, t, i) => s + (t.length ? w[i] : 0), 0);
    let q;
    if (!total) q = pick(free, r);
    else {
      let x = r() * total, i = 0;
      for (; i < 3; i++) { if (!tiers[i].length) continue; x -= w[i]; if (x < 0) break; }
      const from = tiers[Math.min(i, 2)].length ? tiers[Math.min(i, 2)] : free;
      const kinds = [...new Set(from.map(k => k.skill))], kind = pick(kinds, r);
      q = pick(from.filter(k => k.skill === kind), r);
    }
    used.add(q.key);
    return q;
  }

  // ---------- spaced repetition ----------
  const GAP = [0, 1, 3, 7, 16, 35];            // days until a card in box n is due again
  const CAPPED = 4;                            // box at which a card counts as learned
  function review(card, ok, day) {
    const c = card ? { ...card } : { b: 0, n: 0, r: 0 };
    c.n++; if (ok) c.r++;
    // Extra correct answers before a card is due are practice; they don't push it further out.
    if (ok) { if (!card || c.due <= day) c.b = Math.min(5, c.b + 1); } else c.b = Math.max(0, Math.min(c.b, 3) - 2);
    c.due = day + (ok ? GAP[c.b] : 0);
    c.last = ok ? 1 : 0;
    return c;
  }
  function trainingSet(all, cards, day, r, size = 20, newMax = 10) {
    const due = shuffle(all.filter(q => cards[q.key] && cards[q.key].due <= day), r).sort((a, b) => cards[a.key].b - cards[b.key].b);
    const fresh = shuffle(all.filter(q => !cards[q.key]), r).sort((a, b) => a.place.tier - b.place.tier);
    const later = shuffle(all.filter(q => cards[q.key] && cards[q.key].due > day), r).sort((a, b) => cards[a.key].due - cards[b.key].due);
    const first = due.slice(0, Math.max(size - Math.min(newMax, fresh.length), 0));
    const out = [...first, ...fresh.slice(0, size - first.length), ...later].slice(0, size);
    return shuffle(out, r);
  }
  const stubborn = cards => Object.keys(cards).filter(k => cards[k].last === 0).sort((a, b) => cards[a].r / cards[a].n - cards[b].r / cards[b].n);
  const fromKey = k => { const i = k.lastIndexOf(':'); const p = BY_ID[k.slice(0, i)]; return p && question(p, k.slice(i + 1)); };
  const mastery = (p, cards) => Object.keys(SKILLS).reduce((s, k) => s + Math.min((cards[p.id + ':' + k] || { b: 0 }).b, CAPPED), 0) / (4 * CAPPED);

  // ---------- daily bee ----------
  const localDay = d => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  function daily(dateKey) {
    const r = rng(hash('capital-bee ' + dateKey)), used = new Set();
    const plan = [['sat', 1], ['cap', 1], ['flag', 1], ['rev', 2], ['flag', 2], ['sat', 2], ['cap', 2], ['flag', 3], ['cap', 3], ['sat', 3]];
    return plan.map(([k, t]) => {
      const p = pick(C.filter(c => c.tier === t && !used.has(c.id)), r);
      used.add(p.id);
      return question(p, k);
    });
  }

  // ---------- buzzer round: five clues, hardest first ----------
  function clues(p) {
    const size = p.area > 1e6 ? 'more than a million km²' : p.area > 1e5 ? 'hundreds of thousands of km²' : p.area > 1e4 ? 'tens of thousands of km²' : 'less than 10,000 km²';
    const list = p.nb.slice(0, 5).join(', ');
    return [
      { view: 15, text: 'The city, close up.' },
      { text: `Its country covers ${size} and uses the ${p.cur}.` },
      { view: 11, text: 'The wider view.' },
      { text: p.nb.length ? `Its country borders ${list}${p.nb.length > 5 ? ' and more' : ''}.` : `Its country has no land borders. Region: ${p.region}.` },
      { flag: true, text: 'The national flag.' },
    ];
  }
  function lookalike(r, used) {
    const open = LOOKALIKES.filter(g => !used.has(g.join()));
    const g = pick(open.length ? open : LOOKALIKES, r);
    used.add(g.join());
    return { target: BY_ID[pick(g, r)], options: shuffle(g, r).map(id => BY_ID[id]) };
  }

  const RANKS = [[0, 'Egg'], [5, 'Larva'], [15, 'Pupa'], [30, 'Worker'], [50, 'Forager'], [70, 'Scout'], [90, 'Queen']];
  const rank = pct => RANKS.filter(([m]) => pct >= m).pop()[1];

  const api = { C, X, BY_ID, SKILLS, SAME_FLAG, LOOKALIKES, CAPPED, rng, hash, pick, shuffle, norm, distance, judge, question, choices, hints, pool, ladder, review, trainingSet, stubborn, fromKey, mastery, localDay, daily, clues, lookalike, rank };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof window === 'undefined' ? globalThis : window);
