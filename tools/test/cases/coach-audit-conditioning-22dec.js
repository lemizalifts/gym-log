// Coach audit 22 Dec, Conditioning and Hybrid (thread "Audit coach: cardio and training types"): the coach's calls for Conditioning, Hybrid and
// cardio, run on many simulated users and checked against the Training Types Encyclopedia (TT) and the Conditioning
// Encyclopedia (CE). Each check names the rule it holds the app to.
const { open, check } = require('../lib.js');
const NOW = '2026-12-21T09:00:00';   // a Monday
const GRIND = { ttGrind: { set: 1, days: 3, mins: 30, eq: [], pull: '0', start: '2026-11-09' } };
const opt = (m, st, x = {}) => Object.assign({ now: NOW, hash: '#train', token: true, settings: Object.assign({ styles: ['pump', m], trMode: m }, st) }, x);
const wait = h => h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
const bench = (d, k, score, sc = 'std') => [d, 'Conditioning', 15, 'hard', '', '', '07:00', '', '', '', JSON.stringify({ fmt: k === 'row2k' ? 'ft' : 'amrap', bench: k, sc, score, src: 'app' })];
(async () => {
  // ---------- Conditioning: 2 kits x 3 pull-up levels x 2 jump settings x 16 weeks x 3 sessions = 576 simulated sessions ----------
  let h = await open(opt('grind', GRIND)); await wait(h);
  const G = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi, g = settings.ttGrind, heavy = [], cap = [], first = {};
    const mon = new Date(2026, 11, 21);
    for (const eq of [[], ["db"], ["bb"], ["mach"], ["db", "bb", "mach"]]) for (const pull of ["0", "1-4", "5+"]) for (const nj of [false, true]) for (let w = 1; w <= 16; w++) {
      Object.assign(g, { eq, pull, nojump: nj, lv: {}, ev: w - 1, mv: {}, start: isoDay(new Date(mon.getTime() - (w - 1) * 7 * dayMs)) });
      for (let n = 0; n < 3; n++) { const s = T.session(w, n);
        // TT 3.6 rule 7: heavy or skill moves (deadlift, pull-ups, Olympic lifts) go in EMOM or intervals, never in rounds for time
        if (["lad", "chip", "ft", "amrap"].includes(s.fmt) && s.st.some(x => ["pull", "kip", "dl", "pc", "dbp"].includes(x.id))) heavy.push([eq.join("+") || "none", pull, w, s.fmt, s.st.map(x => x.id).join("+")]);
        // TT 3.6 rule 2: a new movement gets 50 reps or fewer in total in each of its first 2 sessions
        if (s.fmt === "int") s.st.forEach(x => { const m = T.MV[x.id]; if (m[1] !== "r") return; const up = /up to (\\d+) reps/.exec(x.a); if (!up || +up[1] * s.sets > 50) cap.push([w, x.id, x.a, s.sets]); });
      } }
    // TT 3.6 rule 1: Foundations, half the planned rounds in session 1
    Object.assign(g, { eq: [], pull: "0", nojump: false, lv: {}, ev: 0, mv: {}, start: "2026-12-21" });
    const b = T.baseSession(1, 0, {}), s1 = T.session(1, 0);
    first.int = [b.fmt, b.sets, s1.sets];
    return { heavy: heavy.slice(0, 6), heavyN: heavy.length, cap: cap.slice(0, 6), capN: cap.length, first }; })())`));
  check('TT 3.6 rule 7: no strict pull-ups, deadlifts, cleans or overhead presses in an AMRAP, For time ladder or chipper (576 simulated sessions)', G.heavyN === 0, G.heavy);
  check('TT 3.6 rule 2: interval stations show a rep cap, 50 reps or fewer in total for a new movement', G.capN === 0, G.cap);
  check('TT 3.6 rule 1: the first Foundations session has half the planned rounds', G.first.int[0] === 'int' && G.first.int[2] === Math.max(1, Math.round(G.first.int[1] / 2)), G.first);
  await h.browser.close();

  // ---------- Benchmarks: real change about 13% (TT 3.5 after the 22 Dec audit; Engel 2019, PMID 31073290) ----------
  const benchCase = async (rows) => { const b = await open(opt('grind', GRIND, { hash: '#progress/tt', mut: D => { D.cardio = rows; } })); await wait(b);
    await b.page.waitForTimeout(300); const t = await b.ev(`$("view").innerText`); await b.browser.close(); return t; };
  let t = await benchCase([bench('2026-11-02', 'burp3', 45), bench('2026-11-12', 'burp3', 50), bench('2026-12-18', 'burp3', 56)]);
  check('3-min burpees: a 12% change shows as the same as the baseline, not a gain', /3-min burpees[\s\S]*the same as your baseline/.test(t) && !/12% better/.test(t), (t.match(/3-min burpees.*\n?.*/) || [''])[0]);
  t = await benchCase([bench('2026-11-02', 'burp3', 90), bench('2026-11-12', 'burp3', 100), bench('2026-12-18', 'burp3', 113)]);
  check('3-min burpees: exactly 13% shows as a gain (TT 3.5: "13% or more")', /13% better than your baseline/.test(t), (t.match(/3-min burpees.*\n?.*/) || [''])[0]);
  t = await benchCase([bench('2026-11-02', 'burp3', 45), bench('2026-11-12', 'burp3', 50), bench('2026-12-18', 'burp3', 57)]);
  check('3-min burpees: a 14% change shows as a gain', /14% better than your baseline/.test(t), (t.match(/3-min burpees.*\n?.*/) || [''])[0]);
  // 12-min AMRAP: a round is 40 reps (10 + 10 + 10 + the fourth station); the % is on reps, not on "rounds x 100 + reps"
  t = await benchCase([bench('2026-11-02', 'amrap12', 480), bench('2026-11-12', 'amrap12', 500), bench('2026-12-18', 'amrap12', 535)]);
  check('12-min AMRAP: 5 rounds to 5 rounds + 35 reps (+18% in reps) shows as a gain', /18% better than your baseline/.test(t), (t.match(/12-min AMRAP.*\n?.*/) || [''])[0]);
  t = await benchCase([bench('2026-11-02', 'amrap12', 520), bench('2026-11-12', 'amrap12', 530), bench('2026-12-18', 'amrap12', 600)]);
  check('12-min AMRAP: 5 rounds + 30 reps to 6 rounds (+4% in reps) shows as the same', /12-min AMRAP[\s\S]*the same as your baseline/.test(t) && !/% better/.test(t), (t.match(/12-min AMRAP.*\n?.*/) || [''])[0]);

  // ---------- Hybrid: 5 race distances, taper volume, 110% cap, 60+ ceiling, heavy legs before the race ----------
  const IRON = d => ({ ttIron: { set: 1, prio: 'lift', days: 7, longDay: 5, run30: 'yes', longest: 300, start: '2026-12-14', prev: { km: 5, s: 1500, d: '2026-12-15' }, race: { dist: d, d: '' } } });
  h = await open(opt('iron', IRON('mar'))); await wait(h);
  const H = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi, ir = settings.ttIron, out = { taper: [], legs: {} };
    const keep = rows.splice(0);   // no planned lifting rows: no heavy-leg days, so the long run has its day
    const tot = (nl) => T.weekPlan().reduce((a, d) => a + d.runs.filter(r => !nl || r.kind !== "Long").reduce((b, r) => b + r.min, 0), 0), at = n => isoDay(new Date(today0().getTime() + n * dayMs));
    // CE 15.12 / TT 2.6: run volume in a taper week is about the table's % of the peak week (intensity and run count kept)
    for (const [dist, peakIn, taperIn] of [["mar", 35, 10], ["mar", 35, 17], ["half", 25, 10], ["hyrox", 25, 10]]) {
      ir.race = { dist, d: at(peakIn) }; const pk = tot(), pkN = tot(1), cdP = T.countdown().phase; ir.race = { dist, d: at(taperIn) }; const cd = T.countdown(), tp = tot(), tpN = tot(1);
      const pct = +String(cd.row[3]).split("-").pop() / 100; out.taper.push([dist, cdP, cd.phase, pk, tp, Math.round(tp / pk * 100), Math.round(pct * 100), Math.round(tpN / pkN * 100)]); }
    // TT 2.3 R3 + 2.W: the setup "longest run" stands for the first 2 weeks; one short logged run does not replace it
    ir.race = null; ir.longest = 60; ir.start = "2026-12-14"; D.cardio = [["2026-12-20", "Run", 20, "easy", "", "", "07:00", "", "", "", '{"k":"Easy"}']];
    out.cap = Math.max(...T.weekPlan().flatMap(d => d.runs.filter(r => !r.done).map(r => r.min)));
    // TT 2.W OA 60+: weekly planning ceiling 15% (not 20%) of the best of the last 4 weeks
    D.cardio = [1, 2, 3, 4].map(k => [at(-7 * k + 2), "Run", 40, "easy", "", "", "07:00", "", "", "", '{"k":"Long"}']); ir.longest = 40;
    settings.age = 64; out.ceil60 = tot(); delete settings.age; out.ceil = tot();
    D.cardio = D.cardio.map(r => { r = r.slice(); r[2] = 41; return r; }); ir.longest = 41; settings.age = 64;   // 41 x 1.15 = 47.15: every run stays a whole number of minutes
    out.whole = T.weekPlan().flatMap(d => d.runs.map(r => r.min)); delete settings.age;
    // TT 2.6 W3 + 2.W: no heavy legs in the last 72 h; last lower session 4+ (5 km), 5+ (10 km, Hyrox-style), 6+ (half), 7 (marathon) days out
    for (const d of ["5k", "10k", "half", "mar", "hyrox"]) out.legs[d] = [1, 2, 3, 4, 5, 6, 7, 8].map(n => T.raceLegs ? (T.raceLegs(d, n) ? 1 : 0) : -1).join("");
    rows.push(...keep); return out; })())`));
  H.taper.forEach(([dist, pPh, tPh, pk, tp, got, want, other]) => check(`TT 2.6 taper, ${dist} ${tPh} week: run minutes about ${want}% of the peak week, the long run and the other runs`, pPh === 'Peak' && tPh === 'Taper' && got <= want + 8 && other <= want + 10, { peak: pk, taper: tp, got, other }));
  check('TT 2.3 R3: setup longest run 60 min, one 20-min run logged: runs may still go to 66 min (not 22)', H.cap > 30 && H.cap <= 66, H.cap);
  check('TT 2.3 R4 + 2.W 60+: weekly run plan at most 120% (115% at 60+) of the best of the last 4 weeks (40 min; +2 km, about 14 min, under 10 km a week), long and quality runs included', H.ceil60 <= 46 && H.ceil > 46 && H.ceil <= 54, [H.ceil60, H.ceil]);
  check('TT 2.W 60+: the weekly ceiling keeps every run a whole number of minutes (41-min best week)', H.whole.length && H.whole.every(Number.isInteger) && H.whole.reduce((a, m) => a + m, 0) <= 47, H.whole);
  const want = { '5k': '00011111', '10k': '00001111', half: '00000111', mar: '00000011', hyrox: '00001111' };
  Object.keys(want).forEach(d => check(`TT 2.6: heavy legs ${d}, days 1-8 before the race = ${want[d]}`, H.legs[d] === want[d], H.legs[d]));
  await h.browser.close();

  // ---------- Cardio leg-day line: a Hard Conditioning session with "Legs worked hard" yesterday (TT 4.4, CE 23.4) ----------
  h = await open(opt('pump', {}, { mut: D => { D.cardio = [['2026-12-20', 'Conditioning', 30, 'hard', '', '', '18:00', '', '', 'hard', '{"fmt":"int","wm":20}']]; } }));
  check('CE 23.4 + TT 4.4: yesterday\'s Hard Conditioning session with "Legs worked hard" shows the leg-day line', await h.ev(`!!cardioLegHit()`));
  await h.browser.close();
})();
