/* The card maker (cardmaker.js, Kyle's marks CS1-CS16 of 22 Dec): the pure rules, then one real session in the app against a
   fake sheet. Kyle's rules under test: the seed and card number fix rarity, misprint and art; one pack a day and no more a week
   than plan days; caps per 365 days; a card is a row in the sheet before anything else; an edit never changes a card; hidden. */
const { open, check, logSet } = require('../lib.js'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..'), SEED = path.join(__dirname, '..', 'seed.json');
global.window = {}; require(path.join(ROOT, 'cardmaker.js')); const R = window.GN_CM({ ls: {}, settings: {} }).rules;
const near = (a, b, t) => Math.abs(a - b) <= t, iso = (d, from = '2027-01-04') => new Date(Date.parse(from) + d * 864e5).toISOString().slice(0, 10);
const F = (o = {}) => Object.assign({ at: '2027-01-04T18:00:00.000Z', date: '2027-01-04', day: 'W1 D1', days: 3, block: 1, teen: false, type: 'power', mods: [], causes: [], grade: 10, text: { v: 1 } }, o);

/* odds */
const o3 = R.odds(3), o1 = R.odds(1), o6 = R.odds(6);
check('3 days a week: holo 7.7%, gold 1.3%, prism 0.2%, silver 10%, tone 20%, misprint 1.5%', near(o3.holo, 1 / 13, 1e-9) && o3.gold === 0.013 && o3.prism === 0.002 && o3.silver === 0.1 && o3.tone === 0.2 && o3.mis === 0.015, o3);
check('1 day a week is held at 11.5%, 6 days is 3.8%', near(o1.holo, 0.115, 0.001) && near(o6.holo, 0.0385, 0.0005), [o1.holo, o6.holo]);
check('tone and silver do not change with plan days', o1.silver === o6.silver && o1.tone === o6.tone);
const N = 60000, cnt = {}; let mis = 0; for (let i = 1; i <= N; i++) { const k = R.rarity('seed-a', i, 3, [], '2027-01-04'); cnt[k] = (cnt[k] || 0) + 1; if (R.misprint('seed-a', i, 3, k)) mis++; }
const pc = k => 100 * (cnt[k] || 0) / N;
check('60,000 pulls land on the odds', near(pc(1), 60.8, 0.8) && near(pc(2), 20, 0.7) && near(pc(3), 10, 0.5) && near(pc(4), 7.7, 0.45) && near(pc(5), 1.3, 0.2) && near(pc(6), 0.2, 0.1) && near(100 * mis / N, 1.5, 0.2), [1, 2, 3, 4, 5, 6].map(pc).concat(100 * mis / N).map(v => +v.toFixed(2)));

/* caps, last 365 days */
const at = (want, cards, date) => { for (let i = 1; ; i++) if (R.rarity('s', i, 3, [], date) === want) return R.rarity('s', i, 3, cards, date); }, many = (k, n, date) => Array.from({ length: n }, () => ({ date, rarity: k }));
check('the 16th holo in a year is silver, the 5th gold is holo, the 2nd prism is gold', at(4, many(4, 15, '2027-01-01'), '2027-02-01') === 3 && at(5, many(5, 4, '2027-01-01'), '2027-02-01') === 4 && at(6, many(6, 1, '2027-01-01'), '2027-02-01') === 5);
check('a drop goes on past a second full cap', at(6, [...many(6, 1, '2027-01-01'), ...many(5, 4, '2027-01-01'), ...many(4, 15, '2027-01-01')], '2027-02-01') === 3);
check('cards from 365 days ago do not count', at(4, many(4, 15, '2026-02-01'), '2027-02-01') === 4 && at(4, many(4, 15, '2026-02-02'), '2027-02-01') === 3);

/* a year of cards */
const year = (seed, days, mk = i => ({})) => { const cards = []; for (let w = 0; w < 52; w++) for (let k = 0; k < days; k++) { const c = R.make(F(Object.assign({ date: iso(w * 7 + k), day: 'W' + w + ' D' + k, days, type: Object.keys(R.ART)[(w + k) % 6] }, mk(w * days + k))), cards, seed); if (c) cards.push(c); } return cards; };
const y1 = year('abc', 3), y2 = year('abc', 3), y3 = year('abd', 3);
check('the same seed gives the same year, another seed another year', JSON.stringify(y1) === JSON.stringify(y2) && JSON.stringify(y1.map(c => c.rarity)) !== JSON.stringify(y3.map(c => c.rarity)) && y1.length === 156, y1.length);
const per = Array.from({ length: 300 }, (_, i) => year('u' + i, 3)), avg = f => per.reduce((a, y) => a + f(y), 0) / per.length;
check('300 users, 3 days a week: about 12 holos and 2 misprints a year, never over a cap', near(avg(y => y.filter(c => c.rarity === 4).length), 12, 1) && near(avg(y => y.filter(c => c.misprint).length), 2.3, 0.5) && per.every(y => y.filter(c => c.rarity === 4).length <= 15 && y.filter(c => c.rarity === 5).length <= 4 && y.filter(c => c.rarity === 6).length <= 1), [avg(y => y.filter(c => c.rarity === 4).length), avg(y => y.filter(c => c.misprint).length)]);
check('a misprint is always a base card, in 300 years of cards', per.every(y => y.every(c => !c.misprint || c.rarity === 1)) && per.some(y => y.some(c => c.misprint)));
check('a misprint has no wear on it, and wears still come on other cards', (() => { const c = year('w1', 3, () => ({ causes: ['chalk', 'bag', 'coffee', 'burn'] })).concat(...Array.from({ length: 40 }, (_, i) => year('w' + i, 3, () => ({ causes: ['chalk', 'bag', 'coffee', 'burn'] })))); return c.some(x => x.misprint) && c.some(x => x.wear) && !c.some(x => x.misprint && x.wear); })());
check('unseen art first: the first 9 Power cards are 9 different pictures', new Set(y1.filter(c => c.type === 'power').slice(0, 9).map(c => c.art)).size === 9);
check('every art of every type is reached in a year', new Set(y1.map(c => c.art)).size === Object.values(R.ART).join(' ').split(' ').length);
const pieces = JSON.parse(fs.readFileSync(path.join(ROOT, 'cards', 'pieces.json'), 'utf8'));
check('the maker and cards/ hold the same art', JSON.stringify(Object.values(R.ART).join(' ').split(' ').sort()) === JSON.stringify([...pieces.arts].sort()));
check('one misprint name for each accepted misprint', R.MIS.length === new Set(pieces.pieces.filter(p => p.kind === 'misprint').map(p => p.code)).size && new Set(R.MIS).size === R.MIS.length, R.MIS.length);

const dood = [...Array(200000).keys()].map(i => R.misprint('d', i + 1, 1, 1)).filter(m => m.startsWith('doodled')), dn = w => dood.filter(m => m === 'doodled-' + w).length / dood.length;
check('Doodled is always one of the three, each about a third, and a card asked again gives the same one', [...Array(20000).keys()].every(i => R.misprint('d', i + 1, 1, 1) === R.misprint('d', i + 1, 1, 1)) && dood.length > 300 && ['pirate', 'alien', 'pencil'].every(w => near(dn(w), 1 / 3, 0.09)) && near(dn('pirate') + dn('alien') + dn('pencil'), 1, 1e-9) && R.DOODLE.every(w => pieces.arts.every(a => pieces.doodles[a][w].length)), ['pirate', 'alien', 'pencil'].map(dn));

/* level: 1 to 6 from the scores of the session (Kyle, 25 Dec) */
const LV = window.GN_CM({ ls: {}, settings: {}, tierOf: v => ({ k: [20, 40, 60, 80, 95].filter(t => v >= t).length }) }).rules.level, bar = score => ({ score, bar: true }), oth = score => ({ score, bar: false });
check('level: the best barbell lift sets it, Beginner 1 to World Class 6', [5, 25, 45, 65, 85, 97].map(v => LV([bar(v), bar(3)])).join() === '1,2,3,4,5,6');
check('level: a World Class machine never beats the barbell, and with only machines the middle one counts, Advanced at most', LV([bar(45), oth(99)]) === 3 && LV([oth(99), oth(45), oth(10)]) === 3 && LV([oth(99), oth(98)]) === 4);
check('level: nothing with a score, no level', LV([]) === 0 && LV([{ bar: true }]) === 0);

/* packs */
const c1 = R.make(F(), [], 's');
check('one pack a day', R.make(F(), [c1], 's') === null);
const wk = [0, 1, 2].map(d => ({ n: d + 1, date: iso(d), rarity: 1, wear: '', art: '', edition: 1, flags: '' }));
check('no more packs in a week than plan days; a new week starts on Monday', R.make(F({ date: iso(6) }), wk, 's') === null && !!R.make(F({ date: iso(7) }), wk, 's'));
check('the number goes on from the highest card, also after a row is deleted', R.make(F({ date: iso(7) }), wk.slice(2), 's').n === 4);

check('one card for a plan day in a block, also on another date; the next block starts again', R.make(F({ date: iso(2) }), [c1], 's') === null && !!R.make(F({ date: iso(2), day: 'W1 D2' }), [c1], 's') && !!R.make(F({ date: iso(2), block: 2 }), [c1], 's'));

/* wear */
const wy = year('w', 3, () => ({ causes: ['chalk', 'early', 'knurl', 'rain', 'bag', 'owl', 'coffee', 'burn'] })), worn = wy.filter(c => c.wear);
check('a cause every session: 1 card in 5 at most, no wear twice within 10 cards, every wear seen', worn.length <= 32 && wy.every((c, i) => !c.wear || !wy.slice(Math.max(0, i - 9), i).some(p => p.wear === c.wear)) && new Set(worn.map(c => c.wear)).size === 8, worn.length);
check('Dusty: once in 180 days', year('w', 3, () => ({ causes: ['dusty'] })).filter(c => c.wear).length <= 3);
const g = causes => R.make(F({ causes }), [], 's');
check('wear lowers the grade by 1, a signed wear does not', g(['burn']).grade === 9 && !g(['burn']).signed && g(['chalk']).grade === 10 && g(['chalk']).signed && g([]).grade === 10);

/* type */
const norm = { heavy: 0.2, high: 0.2, long: 1, pace: 0.3, bw: 0 }, past = Array.from({ length: 12 }, (_, i) => ({ ...norm, heavy: 0.2 + (i % 2 ? 0.05 : -0.05), long: 1 + (i % 2 ? 0.1 : -0.1) }));
const ty = o => R.typeOf({ ...norm, ...o }, past);
check('type = the score furthest above own normal, else Iron', ty({}) === 'iron' && ty({ heavy: 0.8 }) === 'power' && ty({ high: 0.7 }) === 'pump' && ty({ long: 1.6 }) === 'grind' && ty({ pace: 0.45 }) === 'engine' && ty({ bw: 0.6 }) === 'body' && ty({ heavy: 0.4, bw: 0.9 }) === 'body');
check('under 3 sessions to compare with = Iron', R.typeOf({ ...norm, heavy: 1 }, past.slice(0, 2)) === 'iron');

/* honesty */
const h = (now, p, l = 'int') => R.honest(now, p, l);
check('honesty: a new lift is never judged, normal progress passes, 100 to 180 kg fails', h(300, [100, 100]) === 'new' && h(110, [90, 95, 100]) === 'ok' && h(180, [90, 95, 100]) === 'far');
check('honesty: a jump of 2.2 times is a kg and lb slip; small lifts and novices get room', h(220, [90, 95, 100]) === 'slip' && h(14, [8, 8, 8]) === 'ok' && h(145, [90, 95, 100], 'new') === 'ok' && h(48, [24, 24, 24], 'new') === 'ok');
const b = R.make(F({ base: 'check', causes: ['dusty'], mods: ['RP'] }), [], 's');
check('a flagged session gives a paper Iron card with no wear, misprint, modifier or grade', b.rarity === 1 && b.type === 'iron' && !b.wear && !b.misprint && !b.mods.length && b.grade === '' && b.flags === 'check', b);

/* overload */
const m4 = ['RP', 'DS', 'LP', 'SH'], ov = R.make(F({ mods: m4 }), [], 's');
check('Overload: 4 modifiers, once a block, never under 18', ov.flags === 'overload' && R.make(F({ mods: m4, date: iso(1), day: 'W1 D2' }), [ov], 's').flags === '' && R.make(F({ mods: m4, date: iso(1), block: 2 }), [ov], 's').flags === 'overload' && R.make(F({ mods: m4, teen: true }), [], 's').flags === '');
check('under 18 gets the same chance (CS10 B)', JSON.stringify(R.make(F({ teen: true }), [], 's')) === JSON.stringify(R.make(F(), [], 's')));
check('a card reads back from its row as it was', (r => JSON.stringify({ ...R.cardOf(r.map(v => String(v))), grade: +r[11] }) === JSON.stringify({ ...ov, type: ov.type }) || [R.cardOf(r.map(String)), ov])(R.rowOf(ov)) === true);
check('18 columns, as in the plan (A to R)', R.HEAD.length === 18 && R.rowOf(ov).length === 18);

/* ---------- in the app ---------- */
(async () => {
  const sheet = require('../fakesheet.js').make(JSON.parse(fs.readFileSync(SEED, 'utf8')));
  const start = async (now, opt = {}) => { const h = await open({ token: true, hash: '#train', now, google: sheet.handler, ...opt }); await h.page.clock.runFor(3000); await h.page.waitForTimeout(500); return h; };
  const J = async (h, s) => JSON.parse(await h.ev(`JSON.stringify(${s})`));
  // log every planned set of today's session over about 50 minutes, on the app's own clock
  const train = async h => { const rs = await J(h, 'dayRows(week, day).map(x => [rows.indexOf(x), x.sets, x.r])'), n = rs.reduce((a, r) => a + r[1], 0);
    for (const [i, sets] of rs) for (let k = 0; k < sets; k++) { await h.ev(`{ const x = rows[${i}]; x.load = x.load || "50"; x.s[${k}] = { ...x.s[${k}], reps: "8", rir: "2", load: x.load }; stampSession(true); writeLog(x, "sets"); }`); await h.page.clock.runFor(Math.round(50 * 60000 / n)); } return n; };
  // the clock is a fake one, but reads and writes take real time: each step waits until the page has been quiet for 150 ms (5 s at most), so a loaded machine gets the time it needs
  const quiet = async h => { if (!h.net) { const n = h.net = { open: new Set(), t: 0 }; h.page.on('request', r => { n.open.add(r); n.t = Date.now(); }); for (const e of ['requestfinished', 'requestfailed']) h.page.on(e, r => { n.open.delete(r); n.t = Date.now(); }); }
    const t = Date.now(); do await h.page.waitForTimeout(80); while (Date.now() - t < 5000 && (h.net.open.size || Date.now() - h.net.t < 150)); };
  const settle = async (h, ms) => { for (let i = 0; i < 6; i++) { await h.page.clock.runFor(ms / 6); await quiet(h); } };
  const now = '2026-12-22T17:00:00'; let h = await start(now), pl = await J(h, '[week, day, dayRows(week, day).map(x => [x.sets, loggedSets(x)]), planFor(today0())]');
  await h.ev('dayRows(week, day).forEach(x => { x.s = x.s.map(z => ({ ...z, reps: "", rir: "" })); x.at = ""; })');
  check('cardmaker.js is not loaded at start', !(await h.page.evaluate(() => !!window.GN_CM)), pl);
  await train(h); check('no Cards tab while the session is under way', !sheet.tabs.Cards);
  await h.ev('finishSess()'); await h.page.waitForTimeout(500);
  const w = await J(h, 'ls.get("gl.cardWait", [])'); check('Finish keeps the facts on the phone first', w.length === 1 && w[0].date === '2026-12-22' && !w[0].base && w[0].text.min >= 40 && w[0].grade === 10, w[0] && [w[0].type, w[0].mods, w[0].causes, w[0].grade, w[0].text]);
  await settle(h, 24000);
  const T = () => (sheet.tabs.Cards || { rows: [] }).rows, row = () => T()[1];
  check('the tab holds the headers, the seed and one card', T().length === 2 && T()[0][0] === 'Card' && /^[0-9a-f]{32}$/.test(T()[0][20]) && row()[0] === '1' && row()[2] === '2026-12-22', row());
  check('the wait list is empty', (await J(h, 'ls.get("gl.cardWait", [])')).length === 0);
  check('the app shows nothing about cards', !/\b(card pack|sealed|holo|misprint|binder|rarity)\b/i.test(await h.page.evaluate(() => document.body.innerText)));
  const first = JSON.stringify(row());
  await h.ev('{ const x = dayRows(week, day)[0]; x.s[0].reps = "20"; writeLog(x, "sets"); finishSess(); }'); await settle(h, 24000);
  check('an edit and a second Finish change nothing', T().length === 2 && JSON.stringify(row()) === first);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // no signal at Finish: the facts wait, the next open makes the card
  delete sheet.tabs.Cards; h = await start(now); await h.ev('dayRows(week, day).forEach(x => { x.s = x.s.map(z => ({ ...z, reps: "", rir: "" })); x.at = ""; })'); await train(h);
  sheet.mode = 'offline'; await h.ev('finishSess()'); await h.page.waitForTimeout(500); await settle(h, 24000);
  check('offline: no card, and the facts wait', !sheet.tabs.Cards && (await J(h, 'ls.get("gl.cardWait", [])')).length === 1);
  sheet.mode = 'elevator'; await h.ev('cardsRun("sync")'); await settle(h, 6000); sheet.mode = 'ok';   // the sheet has it, the phone never heard back
  await h.ev('cardsRun("sync")'); await settle(h, 6000); await h.ev('cardsRun("sync")'); await settle(h, 6000);
  check('a lost answer makes no second card', T().length === 2 && T()[1][0] === '1' && (await J(h, 'ls.get("gl.cardWait", [])')).length === 0, T().length);
  // the coach's view and practice never write
  await h.ev('ls.set("gl.cardWait", [{ date: "2026-12-23", sid: settings.sheetId, days: 3, base: "late", block: 1, text: {} }]); ls.set("gl.cview", { sid: "other", name: "A" }); cmApi.sync()'); await settle(h, 3000);
  check('coach view: the waiting card stays waiting', T().length === 2 && (await J(h, 'ls.get("gl.cardWait", [])')).length === 1); await h.ev('ls.del("gl.cview")');
  // someone's own tab with this name is left alone
  sheet.tabs.Cards = { r0: 1, rows: [['My cards', 'x']] }; await h.ev('cmApi.sync()'); await settle(h, 3000);
  check('a tab of their own named Cards is not touched', JSON.stringify(T()) === '[["My cards","x"]]'); await h.browser.close();

  // typed in after the session: nothing the same evening (Finish can be tapped too soon), a base card the next day
  const CLEAR = 'dayRows(week, day).forEach(x => { x.s = x.s.map(z => ({ ...z, reps: "", rir: "" })); x.at = ""; })', TYPE = 'dayRows(week, day).forEach(x => { x.load = "50"; x.s.slice(0, x.sets).forEach(z => { z.reps = "8"; z.rir = "2"; z.load = "50"; }); stampSession(true); x.at = nowStamp(); })';
  const W = async () => (await J(h, 'ls.get("gl.cardWait", [])')).length, M = () => J(h, 'Object.keys(ls.get("gl.cardFin", {}))');
  delete sheet.tabs.Cards; h = await start(now); await h.ev(CLEAR); await h.ev(TYPE + '; finishSess()'); await h.page.waitForTimeout(500); await settle(h, 24000);
  check('typed in at once: no card yet, the session stays marked', !sheet.tabs.Cards && await W() === 0 && (await M()).length === 1);
  await h.page.clock.runFor(25 * 60000); await h.ev('stampSession(false); finishSess()'); await settle(h, 24000);
  check('one edit 25 minutes later does not turn it into a timed session', !sheet.tabs.Cards && await W() === 0);
  await h.page.clock.runFor(14 * 3600000); await h.ev('cardsRun("sync")'); await settle(h, 6000);
  const L = row() || [], lt = JSON.parse(L[14] || '{}');
  check('the next day it is a paper base card with no sets, reps or weights', L[15] === 'late' && L[2] === '2026-12-22' && L[6] === 'paper' && L[4] === 'iron' && lt.sets === undefined && lt.lifts === undefined && lt.kg === undefined, L);
  await h.browser.close();

  // Finish tapped after 10 minutes, then the session goes on
  delete sheet.tabs.Cards; h = await start(now); await h.ev(CLEAR);
  await h.ev('{ const x = dayRows(week, day)[0]; x.load = "50"; x.s.slice(0, 3).forEach(z => { z.reps = "8"; z.rir = "2"; z.load = "50"; }); stampSession(true); writeLog(x, "sets"); }'); await h.page.clock.runFor(600000); await h.ev('stampSession(true); finishSess()'); await h.page.waitForTimeout(500); await settle(h, 24000);
  check('a Finish after 10 minutes locks nothing', !sheet.tabs.Cards); await train(h); await h.ev('finishSess()'); await settle(h, 24000);
  check('the real Finish makes the full card', row() && row()[15] === '' && JSON.parse(row()[14]).min >= 50, row() && row()[15]); await h.browser.close();

  // the last set is saved and the phone is locked, no Finish; and midnight: the card gets the day the session belongs to
  for (const [from, key, day, hours, what] of [['2026-12-22T23:30:00', '2|D2', '2026-12-22', 0, 'the same night'], ['2026-12-22T23:30:00', '2|D2', '2026-12-22', 9, 'the next morning'], ['2026-12-23T00:30:00', '2|D3', '2026-12-23', 0, 'a session of the new day, started after midnight']]) {
    delete sheet.tabs.Cards; h = await start(from); await h.ev(CLEAR); await train(h);
    check('no Finish: marked only: ' + what, await W() === 0 && (await M()).includes(key), await M()); if (hours) await h.page.clock.runFor(hours * 3600000);
    await h.ev('cardsRun("sync")'); await h.page.waitForTimeout(500); await settle(h, 6000);
    check('the next open makes the card, on the day the session belongs to: ' + what, row() && row()[2] === day && row()[15] === '', row() && [row()[2], row()[15]]); await h.browser.close(); }

  // a forgotten set, saved the next day: no card for it, and the real sessions of the week get theirs
  const FORGOT = '{ const x = dayRows(week, day).slice(-1)[0], k = x.sets - 1; x.s[k] = { ...x.s[k], reps: "8", rir: "2", load: x.load }; stampSession(true); writeLog(x, "sets"); }';
  const reopen = async known => { delete sheet.tabs.Cards; h = await start('2026-12-21T17:00:00'); await h.ev('week = 2; day = "D1"; ' + CLEAR); await train(h);
    await h.ev('{ const x = dayRows(week, day).slice(-1)[0]; x.s[x.sets - 1] = { ...x.s[x.sets - 1], reps: "", rir: "" }; writeLog(x, "sets"); }');
    if (known) { await h.ev('finishSess()'); await settle(h, 24000); for (let i = 0; i < 20 && T().length < 2; i++) await settle(h, 600); /* a loaded CI machine writes the row later */ } else await h.ev('ls.del("gl.cardFin"); ls.del("gl.sess")');   // not known: a session from before the update
    const was = Math.max(0, T().length - 1); await h.page.clock.runFor(24 * 3600000); await h.ev('week = 2; day = "D1"; ' + FORGOT + '; finishSess()'); await settle(h, 24000);
    for (const [d, days] of [['D2', 1], ['D3', 2]]) { await h.page.clock.runFor(days * 24 * 3600000); await h.ev('cardsRun("sync")'); await settle(h, 6000);
      await h.ev(`week = 2; day = "${d}"; ` + CLEAR); await train(h); await h.ev('finishSess()'); await settle(h, 24000); for (let i = 0; i < 20 && T().length < 2 + days + was - 1; i++) await settle(h, 600); }
    const all = T().slice(1).map(r => [r[2], r[3], r[15]].join(' ').trim()), errs = h.errs.slice(0, 3); await h.browser.close(); return { was, all, errs }; };
  const kn = await reopen(true), un = await reopen(false);
  check('a forgotten set the next day makes no second card, and the other two sessions of the week get theirs', kn.was === 1 && kn.all.join() === '2026-12-21 W2 D1,2026-12-23 W2 D2,2026-12-25 W2 D3' && !kn.errs.length, kn);
  check('a forgotten set in a session from before the update makes no card', un.was === 0 && un.all.join() === '2026-12-23 W2 D2,2026-12-25 W2 D3' && !un.errs.length, un);

  // a newer version went live during the workout: the done screen stays, the card waits for the next open
  delete sheet.tabs.Cards; h = await start(now); await h.ev(CLEAR); await train(h); await h.page.evaluate(() => { window.__same = 1; }); await h.page.route('**/cardmaker.js*', r => r.fulfill({ contentType: 'application/javascript', body: 'window.GN_CM_V = "99.0.0"; window.GN_CM = () => { throw new Error("must not run"); };' }));
  await h.ev('finishSess()'); await h.page.waitForTimeout(800);
  check('an update during the workout: no reload, the recap stays, the session stays marked', await h.page.evaluate(() => window.__same === 1 && document.getElementById('nutshell').classList.contains('on')) && (await M()).length === 1); await h.browser.close();

  // two phones write at the same time: both cards are kept
  delete sheet.tabs.Cards; h = await start(now); await h.ev('cmLoad()'); await h.page.waitForTimeout(300); await h.ev('ls.set("gl.cardWait", [{ date: "2026-12-20", sid: settings.sheetId, days: 3, base: "late", block: 1, text: {} }]); cmApi.sync()'); await settle(h, 3000);
  sheet.onAppend = () => { sheet.onAppend = null; T().push(['2', '', '2026-12-21', '', 'iron', 'IR64', 'paper']); };
  await h.ev('ls.set("gl.cardWait", [{ date: "2026-12-22", sid: settings.sheetId, days: 3, base: "late", block: 1, text: {} }]); cmApi.sync()'); await settle(h, 3000);
  check('a row another phone adds at the same moment is not written over', T().length === 4 && T().slice(1).map(r => r[2]).join() === '2026-12-20,2026-12-21,2026-12-22', T().slice(1).map(r => r.slice(0, 3)));
  // a tab of their own with an empty first cell
  sheet.tabs.Cards = { r0: 1, rows: [['', 'My baseball cards'], ['', '1952']] }; await h.ev('ls.set("gl.cardWait", [{ date: "2026-12-22", sid: settings.sheetId, days: 3, base: "late", block: 1, text: {} }]); cmApi.sync()'); await settle(h, 3000);
  check('a Cards tab of their own with an empty A1 is not touched', JSON.stringify(T()) === '[["","My baseball cards"],["","1952"]]');
  sheet.tabs.Cards = { r0: 1, rows: [['Card', 'Year', 'Value'], ['Charizard', '1999', '50']] }; await h.ev('ls.set("gl.cardWait", [{ date: "2026-12-22", sid: settings.sheetId, days: 3, base: "late", block: 1, text: {} }]); cmApi.sync()'); await settle(h, 3000);
  check('a tab of their own that starts with "Card" is not touched', JSON.stringify(T()) === '[["Card","Year","Value"],["Charizard","1999","50"]]');
  check('Delete my data takes the hidden tab too', await h.imp('SC24_TABS.includes("Cards")'));
  // the switch
  delete sheet.tabs.Cards; await h.ev('ls.del("gl.cardDay"); ls.del("gl.cardWait"); SW_ON = { cards: false }'); await h.ev(CLEAR); await train(h); await h.ev('finishSess()'); await h.page.waitForTimeout(300);
  check('"cards" in switches.json turns it off', (await J(h, 'ls.get("gl.cardWait", [])')).length === 0);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // the facts of a session against 12 past ones (every 3 days at 17:00, 47 minutes of sets, 8 reps at 50 kg)
  delete sheet.tabs.Cards; h = await start(now); await h.ev(`{ globalThis.__set = (load, reps, startH, mins) => { const n = new Date(2026, 11, 22, startH, 0).getTime();
      dayRows(week, day).forEach(x => { x.flag = ""; x.load = String(load); x.at = ""; x.s = x.s.map((z, k) => k < x.sets ? { ...z, reps: String(reps), rir: "2", load: String(load) } : { ...z, reps: "", rir: "" }); });
      ls.set("gl.sess", { [sessKey()]: { start: n, end: n + mins * 60000 } }); };
    globalThis.__past = (gap, n = 12) => { __set(50, 8, 17, 47); hrows = []; rows.filter(x => !(x.week === week && x.day === day)).forEach(x => x.s.forEach(z => z.reps = ""));
      for (let k = 1; k <= n; k++) { const d = addD(today0(), -gap - 3 * (k - 1)); dayRows(week, day).forEach(x => hrows.push({ ...x, s: x.s.map(z => ({ ...z })), arch: 1, week: -k, r: null, at: isoDay(d) + "T17:00" })); } }; }`);
  await h.ev('cmLoad()');
  const fx = async (a, pre = '__past(3)') => { await h.ev(pre); await h.ev(`__set(${a})`); return J(h, 'cmApi.facts(week, day)'); };
  const same = await fx('50, 8, 17, 47'); check('12 past sessions, one like them: Iron, no wear cause, 13th session', same.type === 'iron' && !same.causes.length && same.text.nth === 13 && !same.base, same && [same.type, same.causes, same.base]);
  check('the card keeps the hard sets and, for each lift, its hard sets and modifiers', same.text.hard === +await h.ev('dayRows(week, day).reduce((a, x) => a + (+hardLocal(x) || 0), 0)') && same.text.hard > 0 && same.text.lifts.reduce((a, l) => a + l.hard, 0) === same.text.hard && same.mods.every(m => same.text.lifts.some(l => l.mods.split(' ').includes(m))), same.text);
  await h.ev('settings.gyms = [{ id: "g1", name: "Test gym" }]; settings.gymMain = "g1"; settings.gymGeo = true'); const gy = async on => { await h.ev(`geoOn(${on})`); return (await fx('50, 8, 17, 47')).text.gym; }, on = await gy(true), offG = await gy(false);
  check('the gym name is on the card only when location is on, on this phone', on === 'Test gym' && offG === undefined, [on, offG]);
  const pb = await fx('55, 8, 17, 47'); check('a heavier day with the same reps is a best and Chalk hands', pb.causes.includes('chalk') && pb.text.pbs.length > 0 && !pb.base, pb && [pb.causes, pb.base]);
  const far = await fx('90, 8, 17, 47'); check('every lift 80% up in one day: base card, no weights in its text', far.base === 'check' && !far.text.lifts && !far.text.kg && far.text.min === 47, far);
  const slip = await fx('110, 8, 17, 47'); check('2.2 times is read as pounds: a normal card, that weight and its best left out', !slip.base && slip.text.lifts.every(l => l.load === null) && slip.text.kg === 0 && !slip.text.pbs.length && !slip.causes.includes('chalk'), slip && [slip.base, slip.causes, slip.text.kg]);
  const own = f => f.text.lifts.map(l => l.own), bars = f => own(f).filter(o => !o.reps), q = (f, a, z) => bars(f).length > 0 && bars(f).every(o => near(o.now / o.best, a / z, 0.004));
  check('each lift keeps this session and the best before it: the same day is 1 to 1, a heavier day is over it', q(same, 1, 1) && q(pb, 55, 50) && same.text.lifts.every(l => !l.deload), [own(same), own(pb)]);
  check('a lift read as pounds keeps no best', own(slip).every(o => o === null), own(slip));
  const newLift = await fx('50, 8, 17, 47', '__past(3, 0)'); check('the first time of a lift: no best before it', own(newLift).every(o => o.now > 0 && o.best === undefined), own(newLift));
  const long = await fx('50, 20, 17, 47'); check('only sets over 15 reps: the most reps at this weight, with reps in reserve', own(long).every(o => o.reps === 1 && o.now === 22 && o.best === 10), own(long));
  check('a heavier weight than ever, over 15 reps: no best to compare with', own(await fx('55, 20, 17, 47')).some(o => o.reps === 1 && o.best === undefined));
  const bwt = await fx('0, 12, 17, 47', '__past(3); globalThis.__bw = eqOf; eqOf = () => "bw"; hrows.forEach(x => { x.load = "0"; x.s.forEach(z => z.load = "0"); })'); await h.ev('eqOf = __bw'); check('bodyweight lifts compare reps', own(bwt).every(o => o.reps === 1 && o.now === 14 && o.best === 10), own(bwt));
  const as = await J(h, `(() => { __past(3); const x = dayRows(week, day)[0], p = x.plain, w = x.variant, h = hrows.filter(y => y.plain === p); x.variant = ""; x.plain = "Assisted pull-up"; h.forEach((y, i) => { y.variant = ""; y.plain = x.plain; y.s.forEach(z => z.load = i ? "30" : "15"); }); h[1].s[0].reps = "12"; x.s.forEach(z => { if (z.reps) z.load = "20"; });
    const f = cmApi.facts(week, day), l = f.text.lifts.find(l => /assist/i.test(l.key)); x.plain = p; x.variant = w; return l; })()`);
  check('an assisted lift compares only with days of the same or less help', as && as.own.reps === 1 && as.own.now === 10 && as.own.best === 10, as);
  check('n counts the earlier sessions: 12, 0 for a new lift, and it tells a harder weight than ever from a new lift', own(same).every(o => o.n === 12) && own(newLift).every(o => o.n === 0) && own(await fx('55, 20, 17, 47')).some(o => o.n === 12 && o.best === undefined), own(newLift));
  const wrong = await fx('50, 8, 17, 47', '__past(3); hrows.filter(x => x.week === -3).forEach(x => { x.load = "500"; x.s.forEach(z => z.load = "500"); })'); check('one old typing error is not the best before', q(wrong, 1, 1), own(wrong));
  const none = await fx('50, 0, 17, 47'); check('sets of 0 reps keep no best', own(none).every(o => o === null), own(none));
  const blank = await fx('50, 12, 17, 47', '__past(3)'), noLoad = await J(h, '(() => { const x = dayRows(week, day)[0]; x.load = ""; x.s.forEach(z => z.load = ""); return cmApi.facts(week, day).text.lifts[0].own; })()'); check('no load: no best', blank && noLoad === null, noLoad);
  const other = await J(h, '(() => { __set(50, 8, 17, 47); const x = dayRows(week, day)[0]; x.ex = "somersault"; const o = cmApi.facts(week, day).text.lifts[0].own; x.ex = ""; return o; })()'); check('a lift done another way that day is not compared with the standard lift', other && other.n === 0 && other.best === undefined, other);
  const reps = async (name, today, before) => J(h, `(() => { __past(3, 3); __set(0, 8, 17, 47); const x = dayRows(week, day)[0], p = x.plain, w = x.variant, eq = eqOf, h = hrows.filter(y => y.plain === p), put = (y, r) => { y.plain = ${JSON.stringify(name)}; y.variant = ""; y.load = "0"; y.s.forEach(z => { if (z.reps) { z.reps = String(r); z.rir = "0"; z.load = "0"; } }); };
    h.forEach((y, i) => put(y, ${JSON.stringify(before)}[i])); put(x, ${JSON.stringify(today)}); eqOf = () => "bw"; const o = cmApi.facts(week, day).text.lifts[0].own; eqOf = eq; x.plain = p; x.variant = w; return o; })()`);
  const typo = await reps('Push-up', 8, [8, 80, 8]), high = await reps('Push-up', 90, [120, 80, 80]), hold = await reps('Plank', '1:30', [120, 80, 80]);
  check('one old typing error in the reps is not the best before', typo && typo.now === 8 && typo.best === 8 && typo.n === 3, typo);
  check('over 100 push-ups and a long hold are real', high && high.now === 90 && high.best === 120 && hold && hold.now === 90 && hold.best === 120, [high, hold]);
  // hours to recover (Recovery Encyclopedia 1.5): the hard sets of each muscle, failure on a compound lift, a new lift with a loaded stretch
  const rest = (sets, rir, name = '', old = 3) => J(h, `(() => { __past(3, ${old}); __set(50, 8, 17, 47); const X = dayRows(week, day), x = X[0], p = x.plain, w = x.variant; ${name ? `x.plain = ${JSON.stringify(name)}; x.variant = "";` : ''}
    X.forEach(y => y.s.forEach((z, k) => { if (k < ${sets} && (k === 0 || y === x)) { z.reps = "8"; z.rir = "${rir}"; z.load = "50"; } else z.reps = z.rir = ""; })); ls.set("gl.fin", { [sessKey()]: 1 }); const r = [cmApi.facts(week, day).text.rest, libList().some(e => e.name === x.plain)]; ls.del("gl.fin"); x.plain = p; x.variant = w; return r; })()`);
  const r1 = await rest(1, 2), rf = await rest(1, 0), rn = await rest(1, 2, 'Romanian deadlift', 0), ro = same.text.rest, most = await J(h, `(() => { __set(50, 8, 17, 47); const n = {}; dayRows(week, day).forEach(x => { const e = libList().find(v => v.name === x.plain); if (e) Object.keys(PB_GROUPS).forEach(g => { if (pbGcred(e.cred, g) >= 1) n[g] = (n[g] || 0) + (+hardLocal(x) || 0); }); }); return Math.max(...Object.values(n)); })()`);
  check('one hard set of each lift: 48 h; a set to failure on a compound lift, or a new Romanian deadlift: 72 h; a full day follows its hard sets', r1[0] === 48 && rf[0] === 72 && rn[0] === 72 && ro === (most >= 8 ? 72 : 48), { r1, rf, rn, ro, most });
  await h.ev('settings.deloadW = [week]'); const dl = await fx('50, 8, 17, 47'); await h.ev('settings.deloadW = []'); check('a deload week is marked on each lift', dl.text.lifts.every(l => l.deload === 1), dl.text.lifts);
  // the strength score of the day (Kyle, 25 Dec)
  check('each adult card has a level, also with only new lifts, no score, or no weights', [newLift, same, far, bwt].every(f => f.text.level === 1), [newLift, same, far, bwt].map(f => f.text.level));
  check('no body weight in the sheet: no score', same.text.lifts.every(l => l.score === undefined && l.own)); await h.ev('D.targets = [["Start bodyweight", "80"]]');
  const lift = async (name, kg, reps, more = '') => J(h, `(() => { __past(3, 0); __set(${kg}, ${reps}, 17, 47); const x = dayRows(week, day)[0], p = x.plain, w = x.variant; x.plain = ${JSON.stringify(name)}; x.variant = ""; vrMemo = null; ${more}; const f = cmApi.facts(week, day), l = f.text.lifts[0];
    const st = liftInfo(name).st; const want = st ? scoreFor(st, sessE1(x, st, bwAt(dIndexOf(x))).e1, bwAt(dIndexOf(x))) : null; x.plain = p; x.variant = w; x.s.forEach(z => { delete z.v; }); vrMemo = null; return { score: l.score, sig: l.sig, want }; })()`.replace('liftInfo(name)', `liftInfo(${JSON.stringify(name)})`));
  const b40 = await lift('Barbell bench press', 40, 5), b100 = await lift('Barbell bench press', 100, 5), b200 = await lift('Barbell bench press', 200, 5), mch = await lift('Leg press', 200, 10);
  check('each lift keeps the score of this session, on the same table as Progress: a novice bench low, a world class bench high', near(b40.score, b40.want, 0.051) && near(b100.score, b100.want, 0.051) && b40.score < 20 && b100.score > b40.score + 20 && b200.score >= 95, [b40, b100, b200]);
  const lvOf = async (name, kg, n) => J(h, `(() => { __past(3, ${n}); const X = dayRows(week, day), x = X[0], p = x.plain, w = x.variant; hrows.filter(y => y.plain === p).forEach(y => { y.plain = ${JSON.stringify(name)}; y.variant = ""; y.load = "${kg}"; y.s.forEach(z => z.load = "${kg}"); }); __set(0, 5, 17, 47); X.slice(1).forEach(y => { y.load = ""; y.s.forEach(z => z.load = ""); }); x.plain = ${JSON.stringify(name)}; x.variant = ""; x.load = "${kg}"; x.s.forEach(z => { if (z.reps) z.load = "${kg}"; }); vrMemo = null;
    const v = cmApi.facts(week, day).text.level; x.plain = p; x.variant = w; vrMemo = null; return v; })()`);
  const lv = [await lvOf('Barbell bench press', 200, 5), await lvOf('Barbell bench press', 200, 0), await lvOf('Barbell bench press', 40, 5)];
  check('a World Class bench is level 6 after 3 sessions, 4 the first time, and a light bench is level 1', lv.join() === '6,4,1', lv);
  check('a machine lift is marked as rough, a barbell lift is not', b100.sig <= 0.1 && mch.sig >= 0.2 && mch.score > 0, [b100.sig, mch]);
  const light = await J(h, '(() => { __past(3); hrows.forEach(x => { x.plain = "Barbell bench press"; x.variant = ""; x.load = "140"; x.s.forEach(z => z.load = "140"); }); __set(60, 8, 17, 47); const x = dayRows(week, day)[0], p = x.plain; x.plain = "Barbell bench press"; vrMemo = null; const l = cmApi.facts(week, day).text.lifts[0]; x.plain = p; vrMemo = null; return l; })()'); check('a light day scores as a light day, also after heavy weeks', light.own.best > 170 && light.score < 40, light);
  const pau = await lift('Barbell bench press', 100, 5, 'x.s[0].v = "paused"'); check('a lift with one paused set still has one score, the best of the two', pau.score >= b100.score - 0.1, [pau, b100]);
  const b48 = await lift('Barbell bench press', 40, 5, 'x.s[0].reps = "48"'), b20 = await lift('Barbell bench press', 40, 20); check('one set typed 48 for 8 does not make the score, and only sets of more than 15 reps give none', near(b48.score, b40.score, 0.051) && b20.score === undefined, [b48, b40, b20]);
  const pull = await J(h, '(() => { __past(3); hrows.forEach(x => { x.plain = "Pull-up"; x.variant = ""; x.load = "10"; x.s.forEach(z => z.load = "10"); }); __set(10, 8, 17, 47); const x = dayRows(week, day)[0], p = x.plain, w = x.variant, o = []; x.plain = "Pull-up"; x.variant = ""; for (const kg of ["10", "100", "12.5"]) { x.load = kg; x.s[0].load = kg; vrMemo = null; const l = cmApi.facts(week, day).text.lifts[0]; o.push([l.score, l.own]); } x.plain = p; x.variant = w; vrMemo = null; return o; })()');
  check('a pull-up typed 100 for 10 after many weeks has no score; the right one and a real step up have one', pull[0][0] > 0 && pull[1][0] == null && pull[2][0] >= pull[0][0], pull);
  const help = await J(h, '(() => { __past(3); hrows.forEach((y, i) => { y.plain = "Assisted pull-up"; y.variant = ""; const kg = i < 9 ? "" : "30"; y.load = kg; y.s.forEach(z => z.load = kg); }); __set(30, 8, 17, 47); const x = dayRows(week, day)[0], p = x.plain, w = x.variant, o = []; x.plain = "Assisted pull-up"; x.variant = ""; for (const kg of ["30", "3"]) { x.load = kg; x.s.forEach(z => z.load = kg); vrMemo = null; const l = cmApi.facts(week, day).text.lifts[0]; o.push(l.score ?? null); } x.plain = p; x.variant = w; vrMemo = null; return o; })()');
  check('an assisted pull-up typed 3 for 30 has no score, also when an old session has no load', help[0] > 0 && help[1] === null, help);
  check('a weight read as pounds has no score', slip.text.lifts.every(l => l.score === undefined));
  const heavy = await fx('55, 4, 17, 47'); check('fours where eights are normal: Power', heavy.type === 'power', heavy.type);
  check('started at 06:00 against a normal 17:00: Early bird', (await fx('50, 8, 6, 47')).causes.includes('early')); check('started at 20:00: Night owl', (await fx('50, 8, 20, 47')).causes.includes('owl'));
  check('12 days off: Dusty', (await fx('50, 8, 17, 47', '__past(12)')).causes.includes('dusty')); check('9 days off: not Dusty', !(await fx('50, 8, 17, 47', '__past(9)')).causes.includes('dusty'));
  check('2 past sessions: no lift is judged', !(await fx('90, 8, 17, 47', '__past(3, 2)')).base);
  await h.ev('__past(3)'); await h.ev('__set(50, 8, 17, 47); { const x = dayRows(week, day)[0]; x.s[x.sets - 1].reps = ""; ls.set("gl.fin", { [sessKey()]: 1 }); }'); const cut = await J(h, 'cmApi.facts(week, day).grade');
  check('a set left out lowers the grade; a lift stopped for pain does not', cut < 10 && await J(h, '(dayRows(week, day)[0].flag = "P5", cmApi.facts(week, day).grade)') === 10, cut);
  await h.ev('settings.dob = "2011-05-01"; dayRows(week, day)[0].flag = ""'); const tn = await J(h, 'cmApi.facts(week, day)'); const ad = await J(h, '(settings.dob = "1995-05-01", cmApi.facts(week, day))'); check('under 18: the same level as an adult with the same session (Kyle, 25 Dec), no strength score and no streak in the row', tn.teen && !ad.teen && tn.text.level >= 1 && tn.text.level === ad.text.level && tn.text.streak === undefined && ad.text.lifts.some(l => l.score > 0) && tn.text.lifts.every(l => l.score === undefined && l.sig === undefined) && tn.type, tn && [tn.teen, tn.text.level, tn.text.streak]);
  // review findings: extra work never raises the grade, mild pain is not a stop, a bodyweight best counts, a long log stays quick
  await h.ev('settings.dob = "1995-05-01"; __set(50, 8, 17, 47); { const x = dayRows(week, day)[0]; x.s[x.sets - 1].reps = ""; ls.set("gl.fin", { [sessKey()]: 1 }); }'); const g0 = await J(h, 'cmApi.facts(week, day).grade');
  check('an added lift does not change the grade, pain 1 of 10 does not either', await J(h, '(dayRows(week, day)[0].flag = "P1", cmApi.facts(week, day).grade)') === g0 && await J(h, '(rows.push({ ...dayRows(week, day)[1], added: true, r: 9999 }), cmApi.facts(week, day).grade)') === g0, g0); await h.ev('rows.pop(); dayRows(week, day)[0].flag = ""');
  await h.ev('__past(3, 300); __set(50, 8, 17, 47)'); const ms = +await h.ev('(() => { const a = performance.now(); cmApi.facts(week, day); return performance.now() - a; })()'); const t = Date.now(); await h.ev('void cmApi.facts(week, day)'); const wall = Date.now() - t;
  check('300 past sessions: the facts take under 500 ms', wall < 500, wall);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
