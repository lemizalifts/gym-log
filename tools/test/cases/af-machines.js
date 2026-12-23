// The feature packs on a lift with several machines: every number they show or use is from the machine on the card, never from another one.
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
const L = 'Converging chest press machine', J = JSON.stringify;
const sheet = done => { const D = JSON.parse(J(require('../seed.json')));   // done = [week, machine, load, reps, "last" text]
  D.log.filter(l => l[1] === 'D4' && l[2].startsWith(L)).forEach(l => { while (l.length < 48) l.push(''); l[2] = l[26] = L; l[6] = l[7] = l[45] = ''; for (let k = 8; k < 18; k++) l[k] = '';
    const v = done.find(v => String(v[0]) === l[0]); if (!v) return; l[45] = v[1]; l[7] = v[2] ? String(v[2]) : ''; l[6] = v[4] || ''; (v[2] ? v[3] : []).forEach((r, k) => { l[8 + 2 * k] = String(r); l[9 + 2 * k] = '1'; }); });
  D.mach = D.mach.filter(m => !m[0].startsWith(L)); for (const n of ['', ' @ Press A', ' @ Press B', ' @ Press C']) D.mach.push([L + n, '1', '', '2.5', '0', '', '', '', 'each', 'kg', 'plate', '', '']);
  return F.make(D); };
const start = async (done, w, settings = {}) => { const h = await open({ now: new Date(Date.UTC(2026, 11, 17 + 7 * (w - 1), 9)).toISOString().slice(0, 19), hash: '#train', token: true, google: sheet(done).handler,
    settings: { gyms: [{ id: 'g1', name: 'Home Gym', pts: [], has: {}, swaps: {} }, { id: 'g2', name: 'Trip Gym', pts: [], has: {}, swaps: {} }], gymMain: 'g1', ...settings } });
  await h.page.waitForTimeout(2500); h.go = () => h.ev(`(() => { week = ${w}; day = "D4"; const x = dayRows(week, day).find(x => x.plain === ${J(L)}); curEx = slideIx(dayRows(week, day), x); render(); return rows.indexOf(x); })()`); h.i = await h.go(); await h.page.waitForTimeout(700);
  h.pick = async v => { await h.ev(`(() => { const x = rows[${h.i}]; x._vdef = null; pickSave(x, ${J(v)}); x.vr = ${J(v)}; render(); })()`); await h.page.waitForTimeout(400); }; h.box = () => h.ev(`document.querySelector('.card[data-i="${h.i}"] [data-a=load]').value`); return h; };
const R = [10, 9, 8], TOP = [6, 6, 6];
(async () => {
  let h = await start([[1, 'Press A', 80, R], [2, '', 0, 0, '80 kg x 10, 9, 8']], 2);
  const glance = async () => { await h.ev(`sessApi.glanceOpen(${h.i})`); await h.page.waitForTimeout(400); const t = await h.ev('document.querySelector(".sline").innerText'); await h.ev('document.querySelector("[data-sess=gshut]").click()'); return t; };
  await h.pick('Press A'); const gA = await glance(); await h.pick('Press C'); const gC = await glance();
  check('glance view: the load of the machine on the card', /80 kg/.test(gA), gA);
  check('glance view: no load on a machine never used', /Your load/.test(gC) && !/80/.test(gC), gC);
  const px = await h.ev(`(() => { const rs = dayRows(week, day), o = rs.at(rs.indexOf(rows[${h.i}]) - 1), s = o.s.map(z => z.reps); o.s.forEach((z, k) => { if (k < o.sets) z.reps = "8"; }); sessApi.rest(o, 0, 90); o.s.forEach((z, k) => { z.reps = s[k]; }); return document.querySelector("#tNx")?.textContent || ""; })()`);
  check('rest timer: the next lift has no load from another machine', /^Next: /.test(px) && !/80/.test(px), px);
  await h.browser.close();

  h = await start([[1, 'Press A', 100, TOP], [2, 'Press A', 100, TOP], [3, '']], 3, { boff: { [L]: 1 }, styles: ['power'] });
  const bo = async (v, w) => { await h.pick(v); return h.ev(`(() => { const x = rows[${h.i}]; Object.assign(x.s[0], { reps: "6", rir: "1", load: "${w}" }); const b = sessApi.backoff(x); Object.assign(x.s[0], { reps: "", rir: "", load: "" }); return [b.down, b.n]; })()`); };
  const bC = await bo('Press C', 60), bA = await bo('Press A', 60);
  check('back-off sets: a first set on a new machine is not "under your last sessions"', bC[0] === 0, bC);
  check('back-off sets: the same set on the usual machine is, with one set less', bA[0] >= 35 && bA[1] === bC[1] - 1, [bA, bC]);
  await h.browser.close();

  h = await start([], 2);
  const find = async () => { await h.ev(`document.querySelector('.card[data-i="${h.i}"] [data-pt=ww]').click()`); await h.page.waitForTimeout(400); const t = await h.ev('document.querySelector("#ptsheet .sub").textContent'); await h.page.fill('#ptwwW', '60'); await h.page.fill('#ptwwR', '8');
    await h.ev('document.querySelector("[data-pt=wwgo]").click()'); const w = await h.ev('document.querySelector("[data-pt=wwuse]").dataset.w'); await h.ev('document.querySelector("[data-pt=wwuse]").click()'); await h.page.waitForTimeout(400); return [t, w]; };
  await h.pick('Press B'); const [t, wB] = await find();
  check('weight finder: it reads the target of the card that opened it', t.includes(`Target: ${await h.ev(`rows[${h.i}].reps`)} reps at RIR ${await h.ev(`rows[${h.i}].rir`)}`), t);
  check('weight finder: the weight is in the load box of that machine', await h.box() === wB && /Your working weight is/.test(await h.ev(`document.querySelector('.card[data-i="${h.i}"] .coach').textContent`)), [await h.box(), wB]);
  await h.pick('Press C'); check('weight finder: another machine stays empty', await h.box() === '', await h.box());
  await h.pick(''); check('weight finder: the first machine stays empty', await h.box() === '', await h.box());
  await h.ev('ls.set("gl.machpick", {}); setGymToday(gyms().find(g => g.id === "g2"), isoDay(today0())); render()'); await h.page.waitForTimeout(400); h.i = await h.go(); await h.page.waitForTimeout(400);
  const wT = (await find())[1]; check('weight finder: it works in another gym', await h.box() === wT && await h.ev(`rows[${h.i}].vr`) === 'Trip Gym', [await h.box(), wT, await h.ev(`rows[${h.i}].vr`)]);
  await h.browser.close();

  h = await start([[1, 'Press A', 40, R], [2, 'Press A', 40, R], [3, 'Press B', 100, R], [4, 'Press A', 40, R], [5, '']], 5);
  await h.ev('exLoad()'); await h.page.waitForTimeout(500);
  await h.pick('Press C'); const oC = await h.ev(`exApi.odd(rows[${h.i}], 90, " kg")`); await h.pick('Press A'); const oA = await h.ev(`exApi.odd(rows[${h.i}], 90, " kg")`);
  check('odd number check: 90 kg on a new machine is not asked about', oC === null, oC);
  check('odd number check: 90 kg on the usual machine still is', oA && /about 40 kg/.test(oA.msg), oA);
  const list = await h.ev(`exApi.oddRows().filter(o => o.y.plain === ${J(L)}).length`); check('Odd numbers on Me: the other machine\'s sets are not listed', list === 0, list);
  await h.ev(`rows.find(y => y.plain === ${J(L)} && y.week === 4 && y.day === "D4").s[0].load = "400"`); const one = await h.ev(`exApi.oddRows().filter(o => o.y.plain === ${J(L)}).map(o => o.o.w)`);
  check('Odd numbers on Me: a real typo on one machine is listed', J(one) === '[400]', one);
  check('no page errors', !h.errs.length, h.errs); await h.browser.close();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
