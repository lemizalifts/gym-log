// perf 22 Dec (F1, F3): pctFor and tagsOf keep their answers in a memo. On a seed with 2 years of history the memo gives the
// same answers as no memo, and an edited machine, a rules change, a logged set, an edited set and a settings save are seen at once.
// The badge check runs after the saved set shows and still awards the same badges.
const { open, check } = require('../lib.js');
const START = '2026-11-16', iso = d => d.toISOString().slice(0, 10);
const mut = D => {   // 11 earlier blocks x 9 weeks + this block weeks 1-5 (same shape as the perf run in toolkit-run-21-dec/perf.md)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, base = {}, tmpl = D.log.map(r => r.slice());
  const fill = (v, load, n) => { while (v.length < 47) v.push(''); v[7] = String(load); for (let k = 0; k < n && k < 5; k++) { v[8 + 2 * k] = String(6 + Math.floor(rnd() * 6)); v[9 + 2 * k] = String(Math.floor(rnd() * 3)); v[29 + k] = String(load); } };
  const logged = (bi, maxW) => tmpl.map(r => { const v = r.slice(), w = +v[0]; if (w >= 1 && w <= maxW && v[26]) { const b = base[v[26]] || (base[v[26]] = 20 + Math.round(rnd() * 100)); fill(v, Math.round((b * (1 + .03 * bi) + w) * 2) / 2, +v[3] || 3); } return v; });
  D.targets.find(r => String(r[0]).startsWith('Week 1 start'))[1] = START;
  const st = new Date(START + 'T00:00:00Z'); D.hist = [];
  for (let n = 1; n <= 11; n++) D.hist.push({ n, start: iso(new Date(st.getTime() - (12 - n) * 63 * 864e5)), log: logged(n, 9).filter(v => v.length >= 47 && v.slice(8, 18).some(c => c !== '')) });
  D.log = logged(12, 5);
};
const blocks = {}; for (let n = 1; n <= 11; n++) blocks[n] = { start: iso(new Date(new Date(START + 'T00:00:00Z').getTime() - (12 - n) * 63 * 864e5)) };
// the same numbers with the memos switched off (tagsRaw, and pctFor with its memo emptied before each call)
const FP = `JSON.stringify({ ov: (strength("best") || {}).overall, now: (strength("now") || {}).overall, recs: records().map(o => o.kind + o.y.plain).join(), bad: badges().filter(b => b[2]).map(b => b[1]).join("|"), tg: vrows().map(y => tagsOf(mk(y)).join()).join(";"), pct: [1, 2.5, 5, 8.25, 12, 20, 40].flatMap(r => Object.keys(E1R().fam).concat("none").map(f => pctFor(r, f))).join() })`;
const raw = s => `(() => { const t = tagsOf, k = tagsKept, p = pctFor, m = machOf; tagsOf = tagsKept = tagsRaw; machOf = machRead; pctFor = (R, f) => { pctMemo.clear(); return p(R, f); }; try { return ${s}; } finally { tagsOf = t; tagsKept = k; pctFor = p; machOf = m; } })()`;
const same = async (h, why) => { const a = await h.ev(FP), b = await h.ev(raw(FP)); check(why, a === b && JSON.parse(a).tg.length > 1000, a === b ? JSON.parse(a).recs.length : [a.slice(0, 200), b.slice(0, 200)]); };
(async () => {
  const h = await open({ hash: '#today', now: '2026-12-21T09:00:00', mut, settings: { blocks, lastBlock: { n: 11, tops: {} } } });
  await h.page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerText.length > 50, null, { timeout: 30000 });
  await h.page.waitForFunction(() => window.__ev('ls.get("gl.badgeVer", 0) === BADGE_VER'), null, { timeout: 60000 });
  check('long history loaded', +(await h.ev('hrows.length')) > 4000, await h.ev('hrows.length'));
  await same(h, 'memo = no memo on the long seed: strength best/now, records, badges, tagsOf of every row, pctFor');

  // tagsOf: a machine edit in the same task is seen (saveMach clears), and so is an edit followed by digest()
  const n = await h.ev('mk(rows.find(x => catOf(x.plain)))');
  const t1 = JSON.parse(await h.ev(`(() => { const n = ${JSON.stringify(n)}, a = tagsOf(n).join(); saveMach(n, { 10: "cable,uni" }); const b = tagsOf(n).join(); saveMach(n, { 10: "" }); return JSON.stringify([a, b, tagsOf(n).join()]); })()`));
  check('saveMach: new tags seen at once, and the old ones after they are removed', t1[1] === 'cable,uni' && t1[2] === t1[0] && t1[0] !== 'cable,uni', t1);
  const t2 = JSON.parse(await h.ev(`(() => { const n = ${JSON.stringify(n)}, a = tagsOf(n).join(); D.mach[machRow(n)][10] = "smith"; digest(); return JSON.stringify([a, tagsOf(n).join()]); })()`));
  check('digest() after a machine change: new tags seen', t2[1] === 'smith', t2);
  await h.ev(`D.mach[machRow(${JSON.stringify(n)})][10] = "band"`);   // no clear call: the next task must still see it
  check('a change made in an earlier task is seen (the memo lasts one task)', await h.ev(`tagsOf(${JSON.stringify(n)}).join()`) === 'band');
  await h.ev(`saveMach(${JSON.stringify(n)}, { 10: "" })`);
  check('a caller that changes the returned array does not change the memo', await h.ev(`(() => { const n = ${JSON.stringify(n)}; tagsOf(n).push("zz"); return !tagsOf(n).includes("zz"); })()`));

  // pctFor: new rules are seen at once
  const p = JSON.parse(await h.ev('(() => { const a = pctFor(8, "bench"), keep = window.GN_RULES; window.GN_RULES = Object.assign({}, keep, { e1: Object.assign({}, keep.e1, { fam: Object.assign({}, keep.e1.fam, { bench: [0.6, 0.6] }) }) }); const b = pctFor(8, "bench"), c = pctFor(8, "bench"); window.GN_RULES = keep; return JSON.stringify([a, b, c, pctFor(8, "bench")]); })()'));
  check('pctFor: a new rules object gives the new value, the old rules the old one', p[1] !== p[0] && p[1] === p[2] && p[3] === p[0], p);

  // a logged set: the badge check runs after the set shows and awards a badge earned again (one taken off the seen list)
  const gone = await h.ev('(() => { const s = ls.get("gl.badgesSeen", []), b = s.find(n => n === "First session") || s[s.length - 1]; ls.set("gl.badgesSeen", s.filter(n => n !== b)); ls.set("gl.badgesNew", []); return b; })()');
  await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(1500);
  const lg = await h.page.evaluate(() => new Promise(done => {
    const r = [...document.querySelectorAll('.card[data-i] [data-a=reps]')].find(x => !x.value); if (!r) return done({ err: 'no empty set' });
    const set = r.closest('[data-k]'), c = r.closest('.card'), fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
    const ld = c.querySelector('[data-a=load]'); if (ld && !ld.value) { ld.value = '60'; fire(ld, 'input'); fire(ld, 'change'); }
    r.value = '8'; fire(r, 'input'); set.querySelector('.rir button[data-v="2"]').click();
    set.querySelector('[data-a=save]').click();
    requestAnimationFrame(() => { const seenAtFrame = window.__ev('ls.get("gl.badgesSeen", []).length');   // the frame that shows the saved set
      setTimeout(() => done({ seenAtFrame, saved: set.querySelector('[data-a=reps]').value }), 6000); });
  }));
  const seen = JSON.parse(await h.ev('JSON.stringify(ls.get("gl.badgesSeen", []))')), nw = JSON.parse(await h.ev('JSON.stringify(ls.get("gl.badgesNew", []))'));
  check('log a set: the set is saved, the badge check had not run when the next frame drew', lg.saved === '8' && seen.length > lg.seenAtFrame, lg);
  check('log a set: the badge check ran after it and awarded the badge again', seen.includes(gone) && nw.includes(gone), { gone, nw });
  await same(h, 'after a logged set: memo = no memo');

  // an edited set and a settings save
  await h.ev('(async () => { const x = rows.filter(x => loggedSets(x)).pop(); x.s[0].reps = String(+x.s[0].reps + 3); await writeLog(x, "sets"); })()');
  await h.page.waitForTimeout(3000);
  await same(h, 'after an edited set: memo = no memo');
  await h.ev('(() => { settings.gender = settings.gender === "female" ? "male" : "female"; saveSettings(); digest(); })()');
  await h.page.waitForTimeout(3000);
  await same(h, 'after a settings save: memo = no memo');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
