(function () {
  const K = Core, $ = s => document.querySelector(s), app = $('#app');

  // ---------- small helpers ----------
  function h(tag, props, ...kids) {
    const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div');
    if (cls.length) e.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === false) continue;
      if (k.startsWith('on')) e[k.toLowerCase()] = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
    return e;
  }
  const btn = (text, onClick, cls = 'btn') => h('button.' + cls, { type: 'button', onClick, text });
  const flagSrc = p => `flags/${(p.of || p.id).toLowerCase()}.svg`;
  const np = p => ((p.of || p.id) === 'NP' ? '.np' : '');
  const neat = (...kids) => h('div.neat', null, h('div.stage', null, ...kids));
  const title = p => (p.cap === p.name ? p.name : `${p.cap}, ${p.name}`);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  let toastT;
  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); }

  // ---------- saved progress ----------
  const FRESH = {
    cards: {}, badges: {}, daily: {}, best: { bee: 0, round: 0, blitz: 0, buzz: 0, twins: 0, streak: 0 }, sat: 0, sound: true, voice: false,
    set: { skills: { cap: true, rev: true, flag: true, sat: true }, extra: true, region: 'All', level: 'all', input: 'type' },
  };
  let S;
  try {
    const old = JSON.parse(localStorage.getItem('capital-bee') || '{}');
    S = { ...FRESH, ...old, best: { ...FRESH.best, ...old.best }, set: { ...FRESH.set, ...old.set, skills: { ...FRESH.set.skills, ...(old.set || {}).skills } } };
  } catch { S = structuredClone(FRESH); }
  const save = () => { try { localStorage.setItem('capital-bee', JSON.stringify(S)); } catch { /* private window: play on without saving */ } };
  const today = () => K.localDay(new Date());
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const capped = () => K.C.filter(c => K.mastery(c, S.cards) >= 1).length;
  const hivePct = () => K.C.reduce((s, c) => s + K.mastery(c, S.cards), 0) / K.C.length * 100;
  function dailyRun() { let n = 0; const d = new Date(); if (!S.daily[dateKey(d)]) d.setDate(d.getDate() - 1); while (S.daily[dateKey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }

  const BADGES = [
    ['first', 'First flight', 'Finish any game'],
    ['streak10', 'Beeline', 'Get 10 right in a row'],
    ['streak25', 'Unswattable', 'Get 25 right in a row'],
    ['round5', 'Championship rounds', 'Reach round 5 of the bee'],
    ['perfect', 'Perfect ten', 'Go 10 for 10 on a daily bee'],
    ['week', 'Worker bee', 'Play the daily bee 7 days running'],
    ['blitz20', 'Wingbeat', 'Score 20 in a blitz'],
    ['sat50', 'Eye in the sky', 'Name 50 cities from orbit'],
    ['twins', 'Told apart', 'Finish a perfect look-alikes round'],
    ['buzz30', 'Quick on the buzzer', 'Score 30 in buzzer clues'],
    ['cap25', 'Honey maker', 'Cap 25 countries in your hive'],
    ['region', 'Whole frame', 'Cap every country in one region'],
  ];
  function award(id) { if (S.badges[id]) return; S.badges[id] = dateKey(); save(); toast(`Badge earned: ${BADGES.find(b => b[0] === id)[1]}`); }

  let streak = 0;
  function record(q, ok) {
    S.cards[q.key] = K.review(S.cards[q.key], ok, today());
    streak = ok ? streak + 1 : 0;
    if (streak > S.best.streak) S.best.streak = streak;
    if (ok && q.skill === 'sat' && ++S.sat >= 50) award('sat50');
    if (streak >= 10) award('streak10');
    if (streak >= 25) award('streak25');
    if (capped() >= 25) award('cap25');
    if (ok && K.C.filter(c => c.region === q.place.region).every(c => K.mastery(c, S.cards) >= 1)) award('region');
    save();
    Sound.play(ok ? 'right' : 'wrong', streak);
  }

  // ---------- screens ----------
  let game = 0, cleanup = [], keys = null;
  function screen(...kids) {
    cleanup.forEach(f => f()); cleanup = []; keys = null; game++;
    Sound.hush();
    app.replaceChildren(...kids);
    scrollTo(0, 0);
    return game;
  }
  function sat(opts) { const v = new SatView(opts); cleanup.push(() => v.destroy()); return v; }
  document.addEventListener('keydown', e => { if (keys && !$('#card').open && !e.ctrlKey && !e.metaKey && !e.altKey) keys(e); });

  function home() {
    const key = dateKey(), done = S.daily[key], first = K.daily(key)[0];
    const set = S.set, due = K.pool(set).filter(q => S.cards[q.key] && S.cards[q.key].due <= today()).length;
    const run = dailyRun(), bad = K.stubborn(S.cards).length;
    const mode = (name, text, stat, go) => h('button.mode', { type: 'button', onClick: go }, h('b', { text: name }), h('span', { text }), h('i', { text: stat }));
    const stageEl = neat();
    screen(
      h('section.hero', null, stageEl, h('div', null,
        h('h1', { text: done ? 'That’s today’s bee.' : 'Where on Earth is this?' }),
        h('p.soft', { text: done ? `You got ${done.filter(Boolean).length} of 10. A new set arrives at midnight.` : 'It’s the first question of today’s bee: ten places, one try, the same set for everyone.' }),
        h('div.row', null, done ? btn('See your result', () => dailyResult(key)) : btn('Play today’s bee', playDaily, 'btn.gold'), run > 1 && h('b', { text: `${run} days running` })))),
      h('section.modes', { 'aria-label': 'Games' },
        mode('The Bee', 'Rounds get harder. Three misses and you’re out.', S.best.bee ? `Best ${S.best.bee}` : '', () => ready() && playBee()),
        mode('Training', 'Brings cards back just before you’d forget them.', due ? `${due} due` : '', () => ready() && playTraining()),
        mode('Buzzer clues', 'Five clues, hard to easy. Buzz early for more points.', S.best.buzz ? `Best ${S.best.buzz}` : '', playBuzz),
        mode('Blitz', '60 seconds. Right answers add time, misses cost it.', S.best.blitz ? `Best ${S.best.blitz}` : '', () => ready() && playBlitz()),
        mode('Look-alikes', 'Flags that get mixed up, side by side.', S.best.twins ? `Best ${S.best.twins}/12` : '', playTwins),
        mode('Duel', 'Two players, one keyboard. First to 7.', '', () => ready() && playDuel()),
        bad > 0 && mode('Stubborn cards', 'Only the ones you missed last time.', String(bad), playStubborn)),
      setup());
    if (first.skill === 'sat') { const v = sat({ at: first.place.at, zoom: 13, controls: false, onFail: () => { v.wait.textContent = 'You’re offline, so satellite questions will turn into capital questions.'; } }); stageEl.firstChild.append(v.el); }
  }
  function ready() { if (K.pool(S.set).length >= 4) return true; toast('Pick at least one subject with a few places in it.'); return false; }
  function setup() {
    const set = S.set, count = h('p.soft');
    const refresh = () => { count.textContent = `${K.pool(set).length} cards in play. Applies to The Bee, Training, Blitz and Duel.`; save(); };
    const check = (label, get, put) => { const i = h('input', { type: 'checkbox', checked: get(), onChange: () => { put(i.checked); refresh(); } }); return h('label', null, i, label); };
    const sel = (label, key, opts) => { const s = h('select', { onChange: () => { set[key] = s.value; refresh(); } }, opts.map(([v, t]) => h('option', { value: v, text: t, selected: set[key] === v }))); return h('label', null, label, s); };
    refresh();
    return h('section.setup', null, h('h2', { text: 'What to drill' }),
      h('div.row', null, Object.entries(K.SKILLS).map(([k, v]) => check(v.label, () => set.skills[k], on => { set.skills[k] = on; })), check('Famous non-capital cities (satellite)', () => set.extra, on => { set.extra = on; })),
      h('div.row', null,
        sel('Region', 'region', ['All', ...new Set(K.C.map(c => c.region))].map(r => [r, r === 'All' ? 'Whole world' : r])),
        sel('Places', 'level', [['all', 'Everything'], ['known', 'Best known'], ['hard', 'Hardest only']]),
        sel('Answer by', 'input', [['type', 'Typing'], ['choice', 'Multiple choice']])),
      count);
  }

  // ---------- one question on screen ----------
  function prompt(q, { onSwap, voice = true } = {}) {
    const p = q.place;
    if (q.skill === 'sat') {
      const v = sat({ at: p.at, zoom: 13, min: 12, onFail: () => onSwap && setTimeout(onSwap, 900) });
      return { el: neat(v.el), view: v };
    }
    if (q.skill === 'flag') return { el: neat(h('img.bigflag' + np(p), { src: flagSrc(p), alt: 'Mystery flag' })) };
    if (voice) Sound.say(q.skill === 'cap' ? `What is the capital of ${p.name}?` : `${p.cap} is the capital of which country?`);
    return { el: neat(h('div.word', { text: q.skill === 'cap' ? p.name : p.cap })) };
  }
  function optionButtons(q, onPick, list = K.choices(q, Math.random)) {
    const bs = list.map((t, i) => h('button.opt', { type: 'button', 'data-t': t, onClick: () => onPick(t) }, h('kbd', { text: i + 1 }), t));
    const mark = t => bs.forEach(b => { b.disabled = true; if (b.dataset.t === q.answer) b.classList.add('right'); else if (b.dataset.t === t) b.classList.add('wrong'); });
    return { el: h('div.opts', null, bs), bs, mark };
  }
  function reveal(q, ok, extra, onNext, nextLabel = 'Next') {
    const p = q.place, c = K.BY_ID[p.of || p.id];
    const v = sat({ at: p.at, zoom: q.skill === 'sat' ? 12 : 13, min: 3 });
    const stage = neat(v.el, h('img.inset' + np(p), { src: flagSrc(p), alt: `Flag of ${c.name}` }));
    const same = q.skill === 'flag' && K.SAME_FLAG.find(g => g.includes(p.id));
    const facts = p.of ? `The capital is ${c.cap}.` : [p.note, same && `${same.map(i => K.BY_ID[i].name).join(' or ')} both count here.`].filter(Boolean).join(' ');
    const next = btn(nextLabel, onNext);
    const el = h('div', null, stage, h('div.verdict', null, h('div', null,
      h('p.tag.' + (ok ? 'good' : 'bad'), { text: extra }), h('h2', { text: title(p) }), facts && h('p', { text: facts })), next));
    return { el, next };
  }

  // Plays a run of questions, one at a time. `m` supplies the questions and reacts to answers.
  function run(m) {
    const id = screen();
    const log = [];
    let asked = 0;
    const bar = h('div.bar'), body = h('div');
    app.append(bar, body);
    const live = () => id === game;
    function step(q) {
      if (!live()) return;
      q = q || m.next(asked, log);
      if (!q) return finish();
      cleanup.forEach(f => f()); cleanup = [];
      bar.replaceChildren(h('div.row', null, m.status(asked, log)), btn('End game', () => (log.length ? finish() : home()), 'link'));
      let over = false, used = 0, tick, left = m.seconds ? m.seconds(asked) : 0;
      const swap = () => {
        if (over || !live()) return;
        over = true; clearInterval(tick);
        toast('No satellite connection, so here’s a capital instead.');
        step(q.place.of ? K.question(K.pick(K.C, Math.random), 'cap') : K.question(q.place, 'cap'));
      };
      const { el, view } = prompt(q, { onSwap: swap });
      const clock = left > 0 && h('div.clock', null, h('div'));
      const under = h('div.row.under'), hintText = h('p.hint', { 'aria-live': 'polite' });
      const zone = h('div');
      const done = (ok, said, why) => {
        if (over || !live()) return;
        over = true; clearInterval(tick);
        record(q, ok);
        log.push({ q, ok, used, said });
        asked++;
        if (m.after) m.after(ok, q, used);
        cleanup.forEach(f => f()); cleanup = [];
        const last = m.isOver && m.isOver(log);
        const r = reveal(q, ok, ok ? (why === 'typo' ? 'Right, give or take a letter' : 'Correct') : why === 'time' ? 'Out of time' : said ? `Not ${said}` : 'The answer', () => (last ? finish() : step()), last ? 'See results' : 'Next');
        bar.replaceChildren(h('div.row', null, m.status(asked - 1, log)), btn('End game', finish, 'link'));
        body.replaceChildren(r.el);
        keys = null; r.next.focus({ preventScroll: true });
      };
      if (S.set.input === 'choice' && !m.typed) {
        const o = optionButtons(q, t => done(K.judge(t, q) === 'right', t));
        zone.append(o.el);
        keys = e => { const b = o.bs[+e.key - 1]; if (b) b.click(); };
      } else {
        const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', autocorrect: 'off', 'aria-label': K.SKILLS[q.skill].ask, placeholder: q.city ? 'Type the city' : 'Type the country' });
        zone.append(h('form.answer', { onSubmit: e => {
          e.preventDefault();
          const said = input.value.trim(), v = K.judge(said, q);
          if (v === 'empty') return;
          if (v === 'country') { hintText.textContent = 'That’s the right country. Now name the city.'; input.select(); return; }
          done(v === 'right' || v === 'typo', said, v);
        } }, input, h('button.btn', { type: 'submit', text: 'Answer' })));
        setTimeout(() => live() && !over && input.focus({ preventScroll: true }));
      }
      const tips = K.hints(q);
      const hintBtn = btn('Hint', () => {
        hintText.textContent = tips[used++];
        if (view) view.allow(8);
        if (used >= tips.length) hintBtn.disabled = true;
        const i = zone.querySelector('input'); if (i) i.focus({ preventScroll: true });
      }, 'link');
      under.append(hintText, h('div.row', null, hintBtn, btn('I don’t know', () => done(false, ''), 'link')));
      body.replaceChildren(...[clock, el, h('div.ask', null, h('h2', { text: K.SKILLS[q.skill].ask })), zone, under].filter(Boolean));
      if (clock) {
        const full = left;
        tick = setInterval(() => {
          if (!live()) return clearInterval(tick);
          if (document.hidden || $('#card').open) return;
          left -= 0.1;
          clock.firstChild.style.transform = `scaleX(${Math.max(left / full, 0)})`;
          clock.classList.toggle('low', left < 5);
          if (left < 5 && Math.abs(left - Math.round(left)) < 0.05) Sound.play('tick');
          if (left <= 0) done(false, '', 'time');
        }, 100);
        cleanup.push(() => clearInterval(tick));
      }
    }
    function finish() { if (live()) { award('first'); m.finish(log); } }
    step();
  }

  // ---------- results ----------
  const squares = marks => marks.map(ok => (ok ? '🟨' : '⬛')).join('');
  function results({ title, line, marks, again, best, share }) {
    const missed = (marks || []).filter(l => !l.ok);
    screen(h('section.result', null,
      h('div', null, h('h1', { text: title }), h('p', { style: 'margin-top:12px;font-size:1.15rem', text: line })),
      best && h('p', null, h('b', { text: 'New personal best.' })),
      share && h('p.squares', { text: share, 'aria-label': 'Result squares' }),
      h('div.row', null, again && btn('Play again', again, 'btn.gold'), share && btn('Copy result', () => copy(share)), btn('Home', home, 'btn.line')),
      missed.length > 0 && h('div', null, h('h2', { style: 'margin-bottom:10px', text: 'Look these over' }), missList(missed.map(l => l.q)))));
    if (best) Sound.play('win');
  }
  const missList = qs => h('ul.misses', null, [...new Map(qs.map(q => [q.key, q])).values()].map(q => h('li', null, h('button', { type: 'button', onClick: () => study(q.place) },
    h('img', { src: flagSrc(q.place), alt: '' }), h('b', { text: title(q.place) }), h('span', { text: K.SKILLS[q.skill].label })))));
  async function copy(marks) {
    const text = `Capital Bee ${dateKey()}\n${marks}${location.protocol === 'https:' ? '\n' + location.origin + location.pathname : ''}`;
    try { await navigator.clipboard.writeText(text); toast('Copied. Go brag.'); } catch { toast('Your browser blocked copying. Select the squares instead.'); }
  }
  const beat = (key, n) => { const b = n > S.best[key]; if (b) { S.best[key] = n; save(); } return b; };

  // ---------- games ----------
  function playBee() {
    const all = K.pool(S.set), used = new Set();
    let score = 0;
    const round = n => Math.floor(n / 5) + 1;
    const out = log => log.filter(l => !l.ok).length;
    run({
      next: n => K.ladder(all, round(n), used, Math.random),
      seconds: n => Math.max(30 - 3 * (round(n) - 1), 15),
      after: (ok, q, hints) => { if (ok) score += Math.max(100 * q.place.tier - 40 * hints, 20) + Math.min(streak - 1, 10) * 10; },
      isOver: log => out(log) >= 3,
      status: (n, log) => [h('b', { text: `Round ${round(n)}` }), h('span.lives', { role: 'img', 'aria-label': `${3 - out(log)} of 3 lives left` }, [0, 1, 2].map(i => h('i' + (i >= 3 - out(log) ? '.gone' : '')))), h('span', { text: `${score} points` }), streak > 2 && h('b', { text: `${streak} in a row` })],
      finish: log => {
        const r = round(Math.max(log.length - 1, 0));
        if (r >= 5) award('round5');
        S.best.round = Math.max(S.best.round, r);
        results({ title: `${out(log) >= 3 ? 'Out' : 'Finished'} in round ${r}`, line: `${score} points, ${log.length - out(log)} of ${log.length} right.`, marks: log, again: playBee, best: beat('bee', score) });
      },
    });
  }
  function drill(queue, title, again) {
    const seen = new Set(), total = queue.length;
    run({
      next: (n, log) => {
        const last = log[log.length - 1];
        // A miss comes back once, a few cards later.
        if (last && !last.ok && !seen.has(last.q.key)) { seen.add(last.q.key); queue.splice(Math.min(3, queue.length), 0, last.q); }
        return queue.shift();
      },
      status: (n, log) => [h('b', { text: title }), h('span', { text: `${log.filter(l => l.ok).length} right` }), h('span', { text: `${queue.length} to go after this` })],
      finish: log => { const ok = log.filter(l => l.ok).length; results({ title: ok === log.length ? 'Clean sweep' : `${ok} of ${log.length} right`, line: `Your hive is ${hivePct().toFixed(1)}% full. ${plural(total, 'card')} drilled, with misses repeated.`, marks: log, again }); },
    });
  }
  const playTraining = () => drill(K.trainingSet(K.pool(S.set), S.cards, today(), Math.random), 'Training', playTraining);
  const playStubborn = () => { const q = K.stubborn(S.cards).map(K.fromKey).filter(Boolean).slice(0, 20); if (q.length) drill(q, 'Stubborn cards', playStubborn); else { home(); toast('Nothing stubborn left.'); } };

  function playDaily() {
    const key = dateKey(), set = K.daily(key);
    if (S.daily[key]) return dailyResult(key);
    run({
      typed: true,
      next: n => set[n],
      isOver: log => log.length >= 10,
      status: n => [h('b', { text: 'Today’s bee' }), h('span', { text: `Question ${Math.min(n + 1, 10)} of 10` })],
      finish: log => {
        const marks = set.map((_, i) => !!(log[i] && log[i].ok));
        S.daily[key] = marks; save();
        if (marks.every(Boolean)) award('perfect');
        if (dailyRun() >= 7) award('week');
        dailyResult(key, log);
      },
    });
  }
  function dailyResult(key, log) {
    const marks = S.daily[key], n = marks.filter(Boolean).length;
    results({ title: `${n} of 10`, line: n === 10 ? 'Perfect. Nobody can beat that today.' : n >= 7 ? 'A strong bee. A new set arrives at midnight.' : 'A new set arrives at midnight.', share: squares(marks), marks: log || K.daily(key).map((q, i) => ({ q, ok: marks[i] })) });
  }

  function playBlitz() {
    const all = K.pool(S.set), used = new Set(), log = [];
    const id = screen(), bar = h('div.bar'), clock = h('div.clock', null, h('div')), body = h('div');
    let left = 60, score = 0, lock = false, last = 0;
    app.append(bar, clock, body);
    const paint = () => bar.replaceChildren(h('div.row', null, h('b', { text: `${Math.ceil(Math.max(left, 0))} s` }), h('span', { text: `${score} right` }), streak > 2 && h('b', { text: `${streak} in a row` })), btn('End game', end, 'link'));
    const timer = setInterval(() => {
      if (id !== game) return clearInterval(timer);
      if (document.hidden) return;
      left -= 0.1; clock.firstChild.style.transform = `scaleX(${Math.max(Math.min(left / 60, 1), 0)})`; clock.classList.toggle('low', left < 10);
      if (Math.ceil(left) !== last) { last = Math.ceil(left); paint(); }
      if (left <= 0) end();
    }, 100);
    function end() {
      if (id !== game) return;
      clearInterval(timer); award('first'); if (score >= 20) award('blitz20');
      results({ title: `${score} in the blitz`, line: `${log.length} answered.`, marks: log, again: playBlitz, best: beat('blitz', score) });
    }
    function step(q = K.ladder(all, 1 + Math.floor(log.length / 8), used, Math.random)) {
      if (id !== game) return;
      cleanup.forEach(f => f()); cleanup = [];
      lock = false;
      const pr = prompt(q, { voice: false, onSwap: () => !lock && step(K.question(K.pick(K.C, Math.random), 'cap')) });
      const o = optionButtons(q, t => {
        if (lock) return;
        lock = true;
        const ok = K.judge(t, q) === 'right';
        o.mark(t); record(q, ok); log.push({ q, ok });
        if (ok) { score++; left += 2; } else left -= 3;
        paint(); setTimeout(() => step(), ok ? 350 : 1300);
      });
      keys = e => { const b = o.bs[+e.key - 1]; if (b) b.click(); };
      body.replaceChildren(pr.el, h('div.ask', null, h('h2', { text: K.SKILLS[q.skill].ask })), o.el);
    }
    paint(); step();
  }

  function playTwins() {
    const used = new Set(), log = [], id = screen(), bar = h('div.bar'), body = h('div');
    app.append(bar, body);
    const paint = () => bar.replaceChildren(h('div.row', null, h('b', { text: 'Look-alikes' }), h('span', { text: `${Math.min(log.length + 1, 12)} of 12` }), h('span', { text: `${log.filter(l => l.ok).length} right` })), btn('End game', end, 'link'));
    function end() {
      if (id !== game) return;
      if (!log.length) return home();
      const n = log.filter(l => l.ok).length;
      award('first'); if (n === 12) award('twins');
      results({ title: `${n} of ${log.length} told apart`, line: n === log.length ? 'No flag is fooling you.' : 'Open a card below to see what gives it away.', marks: log, again: playTwins, best: beat('twins', n) });
    }
    function step() {
      if (id !== game) return;
      if (log.length >= 12) return end();
      paint();
      const { target, options } = K.lookalike(Math.random, used), q = K.question(target, 'flag');
      let lock = false;
      const note = h('div.row.under');
      const bs = options.map((c, i) => h('button.opt' + np(c), { type: 'button', 'aria-label': `Flag ${i + 1}`, onClick: () => {
        if (lock) return;
        lock = true;
        const ok = c === target;
        record(q, ok); log.push({ q, ok }); paint();
        bs.forEach((b, j) => { b.disabled = true; b.classList.toggle('right', options[j] === target); if (j === i && !ok) b.classList.add('wrong'); });
        const next = btn(log.length >= 12 ? 'See results' : 'Next', step);
        note.append(h('p', { text: `In order: ${options.map(o => o.name).join(', ')}.` }), next);
        keys = null; next.focus({ preventScroll: true });
      } }, h('img', { src: flagSrc(c), alt: '' })));
      keys = e => { const b = bs[+e.key - 1]; if (b) b.click(); };
      body.replaceChildren(h('div.ask', null, h('h1', { text: `Which one is ${target.name}?` })), h('div.opts.flags', null, bs), note);
    }
    step();
  }

  function playBuzz() {
    const set = K.shuffle(K.C.filter(c => c.tier === 1), Math.random).slice(0, 4).concat(K.shuffle(K.C.filter(c => c.tier > 1), Math.random).slice(0, 4));
    const log = [], id = screen(), bar = h('div.bar'), body = h('div');
    let score = 0;
    app.append(bar, body);
    const paint = () => bar.replaceChildren(h('div.row', null, h('b', { text: 'Buzzer clues' }), h('span', { text: `Place ${Math.min(log.length + 1, 8)} of 8` }), h('span', { text: `${score} points` })), btn('End game', end, 'link'));
    function end() {
      if (id !== game) return;
      if (!log.length) return home();
      award('first'); if (score >= 30) award('buzz30');
      results({ title: `${score} points`, line: 'Out of a possible 40.', marks: log, again: playBuzz, best: beat('buzz', score) });
    }
    function step() {
      if (id !== game) return;
      const p = set[log.length];
      if (!p) return end();
      cleanup.forEach(f => f()); cleanup = [];
      paint();
      const q = K.question(p, 'sat'), clues = K.clues(p);
      if (p.alt) q.accept.push(...p.alt);
      let at = 0, wait = 8, paused = false, over = false;
      const v = sat({ at: p.at, zoom: 15, controls: false }), stage = neat(v.el), list = h('ol.clues'), foot = h('div'), clock = h('div.clock', null, h('div'));
      const show = () => {
        const c = clues[at];
        if (c.view) v.zoomTo(c.view);
        if (c.flag) stage.firstChild.append(h('img.inset' + np(p), { src: flagSrc(p), alt: 'The country’s flag' }));
        list.append(h('li', null, h('b', { text: plural(5 - at, 'point') }), h('span', { text: c.text })));
      };
      const finish = (ok, said) => {
        over = true; clearInterval(t);
        if (ok) score += 5 - at;
        record(q, ok); log.push({ q, ok }); paint();
        cleanup.forEach(f => f()); cleanup = [];
        const r = reveal(q, ok, ok ? `Correct for ${plural(5 - at, 'point')}` : said ? `Not ${said}` : 'The answer', step, log.length >= 8 ? 'See results' : 'Next place');
        body.replaceChildren(r.el); keys = null; r.next.focus({ preventScroll: true });
      };
      const buzzer = () => {
        const b = btn(at < 4 ? 'Buzz in (space)' : 'Buzz in: last clue (space)', () => {
          paused = true; Sound.play('buzz');
          const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'Name the capital', 'aria-label': 'Name the capital' });
          const note = h('p.hint');
          keys = null;
          foot.replaceChildren(h('form.answer', { onSubmit: e => {
            e.preventDefault();
            const said = input.value.trim(), j = K.judge(said, q);
            if (j === 'empty') return;
            if (j === 'country') { note.textContent = 'Right country. Now name its capital.'; input.select(); return; }
            if (j === 'right' || j === 'typo') return finish(true);
            Sound.play('wrong');
            if (at >= 4) return finish(false, said);
            toast(`Not ${said}. Next clue.`);
            at++; show(); wait = 8; paused = false; buzzer();
          } }, input, h('button.btn', { type: 'submit', text: 'Answer' })), note);
          input.focus({ preventScroll: true });
        }, 'btn.gold');
        foot.replaceChildren(h('div.row', null, b, btn(at < 4 ? 'Next clue' : 'I don’t know', () => { if (at < 4) { at++; show(); wait = 8; buzzer(); } else finish(false); }, 'link')));
        keys = e => { if (e.key === ' ' && !e.target.closest('button,input')) { e.preventDefault(); b.click(); } };
        b.focus({ preventScroll: true });
      };
      const t = setInterval(() => {
        if (id !== game) return clearInterval(t);
        if (paused || over || document.hidden) return;
        wait -= 0.1; clock.firstChild.style.transform = `scaleX(${Math.max(wait / 8, 0)})`;
        if (wait <= 0) { if (at < 4) { at++; show(); wait = 8; buzzer(); } else wait = 0; }
      }, 100);
      show(); buzzer();
      body.replaceChildren(clock, stage, list, foot);
    }
    step();
  }

  function playDuel() {
    const all = K.pool(S.set), used = new Set(), score = [0, 0], names = ['Player 1', 'Player 2'];
    const id = screen(), bar = h('div.bar'), body = h('div');
    let n = 0;
    app.append(bar, body);
    const paint = () => bar.replaceChildren(h('div.row', null, names.map((x, i) => h('b', { text: `${x}: ${score[i]}` }))), btn('End game', home, 'link'));
    function step(q = K.ladder(all, 1 + Math.floor(n / 4), used, Math.random)) {
      if (id !== game) return;
      cleanup.forEach(f => f()); cleanup = [];
      const win = score.findIndex(s => s >= 7);
      if (win >= 0) { award('first'); Sound.play('win'); return results({ title: `${names[win]} wins`, line: `${score[win]} to ${score[1 - win]}.`, again: playDuel }); }
      n++; paint();
      let turn = -1, tried = [], count, over = false;
      const pr = prompt(q, { onSwap: () => { if (!over) { over = true; clearTimeout(count); n--; step(K.question(K.pick(K.C, Math.random), 'cap')); } } });
      const ask = h('h2', { text: K.SKILLS[q.skill].ask }), zone = h('div'), o = optionButtons(q, choose);
      const buzz = i => {
        if (over || turn >= 0 || tried.includes(i)) return;
        turn = i; Sound.play('buzz');
        ask.textContent = `${names[i]}, five seconds`;
        zone.replaceChildren(o.el);
        keys = e => { const b = o.bs[+e.key - 1]; if (b && !b.disabled) b.click(); };
        count = setTimeout(() => choose(null), 5000);
        cleanup.push(() => clearTimeout(count));
      };
      const buzzers = () => {
        turn = -1;
        const bs = [0, 1].map(i => h('button', { type: 'button', disabled: tried.includes(i), onClick: () => buzz(i) }, `${names[i]} (${i ? 'L' : 'A'})`));
        zone.replaceChildren(h('div.duel', null, bs), h('div.row.under', null, h('span'), btn('Skip this one', () => close(null), 'link')));
        keys = e => { const k = e.key.toLowerCase(); if (k === 'a') buzz(0); if (k === 'l') buzz(1); };
      };
      function choose(t) {
        if (over || turn < 0) return;
        clearTimeout(count);
        const ok = t !== null && K.judge(t, q) === 'right';
        Sound.play(ok ? 'right' : 'wrong', 3);
        if (ok) { score[turn]++; paint(); return close(t); }
        tried.push(turn);
        if (tried.length > 1) return close(t);
        // The other player gets a shot at the remaining answers.
        o.bs.forEach(b => { if (b.dataset.t === t) { b.disabled = true; b.classList.add('wrong'); } });
        ask.textContent = `${names[turn]} missed. ${names[1 - turn]}, buzz to steal`;
        buzzers();
      }
      function close(t) {
        over = true; clearTimeout(count); o.mark(t); zone.replaceChildren(o.el);
        ask.textContent = title(q.place);
        const next = btn('Next', () => step());
        zone.append(h('div.row.under', null, h('span'), next)); keys = null; next.focus({ preventScroll: true });
      }
      body.replaceChildren(pr.el, h('div.ask', null, ask), zone);
      buzzers();
    }
    step();
  }

  // ---------- the hive ----------
  function hive() {
    const comb = h('div.comb'), pct = hivePct(), n = capped();
    screen(h('div.hivehead', null, h('div', null, h('h1', { text: 'Your hive' }),
      h('p', { style: 'margin-top:10px;max-width:60ch', text: 'Each country fills with honey as you learn its capital, flag and satellite view. Fill one and it’s capped with its flag.' })),
      h('p', null, h('b', { text: `${n} of ${K.C.length} capped, ${pct.toFixed(1)}% full. Rank: ${K.rank(pct)}` }))), comb);
    const order = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
    const layout = () => {
      const W = comb.clientWidth, w = W < 500 ? 52 : 66, H = w * 1.12, cols = Math.max(Math.floor((W - w / 2) / w), 3);
      let y = 0; const kids = [];
      for (const r of order) {
        const list = K.C.filter(c => c.region === r);
        kids.push(h('h2', { style: `position:absolute;left:0;top:${y}px`, text: `${r}, ${list.filter(c => K.mastery(c, S.cards) >= 1).length} of ${list.length}` }));
        y += 38;
        list.forEach((c, i) => {
          const row = Math.floor(i / cols), col = i % cols, m = K.mastery(c, S.cards);
          kids.push(h('button.cell', { type: 'button', title: c.name, 'aria-label': `${c.name}, ${Math.round(m * 100)}% learned`, onClick: () => study(c), style: `width:${w - 4}px;height:${H - 4}px;left:${col * w + (row % 2 ? w / 2 : 0)}px;top:${y + row * H * 0.76}px` },
            m >= 1 ? h('img', { src: flagSrc(c), alt: '' }) : [h('div.fill', { style: `height:${m * 100}%` }), h('span', { text: c.id })]));
        });
        y += Math.ceil(list.length / cols) * H * 0.76 + H * 0.24 + 26;
      }
      comb.style.height = y + 'px'; comb.replaceChildren(...kids);
    };
    layout();
    let width = comb.clientWidth;
    const ro = new ResizeObserver(() => { if (comb.clientWidth !== width) { width = comb.clientWidth; layout(); } });
    ro.observe(comb); cleanup.push(() => ro.disconnect());
  }
  function badges() {
    screen(h('h1', { text: `${Object.keys(S.badges).length} of ${BADGES.length} badges` }),
      h('ul.badges', null, BADGES.map(([id, name, how]) => h('li' + (S.badges[id] ? '.won' : ''), null, h('span.hexmark', { 'aria-hidden': 'true' }), h('div', null, h('b', { text: name }), h('span.soft', { text: S.badges[id] ? `${how}. Earned ${S.badges[id]}` : how }))))),
      h('p', null, `Longest streak: ${S.best.streak}. Cities named from orbit: ${S.sat}.`));
  }
  function study(p) {
    const d = $('#card'), c = K.BY_ID[p.of || p.id];
    const v = new SatView({ at: p.at, zoom: 13, min: 3 });
    const skills = p.of ? ['sat'] : Object.keys(K.SKILLS);
    d.replaceChildren(h('div.stage', null, v.el, h('img.inset' + np(p), { src: flagSrc(p), alt: `Flag of ${c.name}` })),
      h('div.body', null, h('div', null, h('h2', { text: title(p) }), h('p.soft', { text: p.region })),
        p.note && h('p', { text: p.note }),
        !p.of && h('p', { text: p.nb.length ? `Borders ${p.nb.join(', ')}.` : 'No land borders.' }),
        h('p.soft', { text: skills.map(k => { const s = S.cards[p.id + ':' + k]; return `${K.SKILLS[k].label}: ${s ? `${s.r} of ${s.n} right` : 'not tried'}`; }).join('. ') + '.' }),
        h('div.row', null, btn('Close', () => d.close()), btn('Say it', () => { const on = Sound.voice; Sound.voice = true; Sound.say(title(p)); Sound.voice = on; }, 'btn.line'))));
    d.onclose = () => { v.destroy(); d.replaceChildren(); };
    d.onclick = e => { if (e.target === d) d.close(); };
    d.showModal();
  }

  // ---------- header ----------
  const toggles = () => {
    Sound.on = S.sound; Sound.voice = S.voice;
    const s = $('#nav-sound'), v = $('#nav-voice');
    s.textContent = `Sound ${S.sound ? 'on' : 'off'}`; s.setAttribute('aria-pressed', S.sound);
    v.textContent = `Pronouncer ${S.voice ? 'on' : 'off'}`; v.setAttribute('aria-pressed', S.voice);
  };
  $('#brand').onclick = home; $('#nav-hive').onclick = hive; $('#nav-badges').onclick = badges;
  $('#nav-sound').onclick = () => { S.sound = !S.sound; save(); toggles(); };
  $('#nav-voice').onclick = () => { S.voice = !S.voice; if (!S.voice) Sound.hush(); save(); toggles(); };
  toggles();
  home();
})();
