// Issue 466 (Kyle 24 Dec): a person who picked pounds sees and types pounds on Train, except on a machine set to kg. The sheet stays in kg.
const { open, check, logSet, until } = require('../lib.js');
const LOADS = { 'Pendulum squat': '80', 'Leg press (feet low)': '100', 'Leg extension - back reclined': '60', 'Seated leg curl': '110', 'Hack squat': '61.23', 'Romanian deadlift': '90' };
const fill = (r, load) => { while (r.length < 46) r.push(''); r[7] = load; [10, 10, 9].forEach((n, k) => { r[8 + 2 * k] = String(n); r[9 + 2 * k] = '2'; r[29 + k] = load; }); };
const start = (w, now) => open({ now, hash: '#train', token: true, sheet: true, settings: { units: { w } }, mut: D => {
  D.mach = (D.mach || []).concat([['Pendulum squat', '1', '0', '2.5', '0'], ['Leg press (feet low)', '1', '0', '5', '', '', '', '', '', 'kg'], ['Leg extension - back reclined', '1', '0', '5'], ['Seated leg curl', '1', '0', '10', '', '', '', '', '', 'lb'], ['Romanian deadlift', '1', '0', '2.5', '20']]);
  D.log.forEach(r => { if (r[0] === '1') for (const k in LOADS) if ((r[2] || '').startsWith(k)) fill(r, LOADS[k]); }); } });
const at = (h, n) => h.ev(`rows.findIndex(x => x.week === week && x.day === day && x.plain === ${JSON.stringify(n)})`);
const see = (h, i) => h.page.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`), t = q => (c.querySelector(q) || {}).textContent || ''; return { box: c.querySelector('[data-a=load]').value, coach: t('.cv'), why: t('.why'), last: t('.last'), warm: t('[data-wu]'), plates: t('.plates'), label: t('.lbx').slice(0, 7), all: c.textContent.replace(/For \d+ (kg|lb) on each arm|\d+ (kg|lb) per arm/g, '') }; }, i);
const tap = (h, i, a) => h.page.evaluate(([i, a]) => document.querySelector(`.card[data-i="${i}"] ${a}`).click(), [i, a]);
const readRow = (h, i) => h.ev(`rows[${i}].r`).then(r => [h.sheet.read(`Log!H${r}`), h.sheet.read(`Log!AD${r}:AH${r}`)]).then(v => JSON.stringify(v).match(/[\d.]+/g) || []);
// waits until the sheet holds the load of n sets (a slow machine sends the save later)
const inSheet = async (h, i, n = 1) => { let s = []; for (let t = 0; t < 100 && s.length <= n; t++) { s = await readRow(h, i); if (s.length <= n) await h.page.waitForTimeout(100); } return s; };
const sent = async h => { await until(h, 'queue.length === 0'); await h.page.waitForTimeout(200); };
(async () => {
  const D1 = '2026-12-21T09:00:00', D3 = '2026-12-23T09:00:00', KG = /\d ?kg\b|Load kg/;
  let h = await start('lb', D1); await h.page.waitForTimeout(900);
  const sq = await at(h, 'Pendulum squat'), lp = await at(h, 'Leg press (feet low)'), lx = await at(h, 'Leg extension - back reclined'), lc = await at(h, 'Seated leg curl');
  let v = await see(h, sq);
  check('a kg log reads in pounds: last time, coach, warm-up, plates, box', /176 lb/.test(v.last) && /^180 lb/.test(v.coach) && /\+5 lb/.test(v.why) && v.box === '180' && /140 lb/.test(v.warm) && /4545/.test(v.plates) && !KG.test(v.all), { ...v, all: '' });
  check('no shown load is a converted fraction such as 176.4', !/\d\.\d+ ?lb/.test(v.all), (v.all.match(/\d+\.\d+ ?lb/g) || []));
  v = await see(h, lp); check('a machine set to kg stays in kg', /^100 kg/.test(v.coach) && v.box === '100' && /Load kg/.test(v.label) && /100 kg/.test(v.last), v.coach);
  v = await see(h, lc); check('a machine set to lb is read as before', /^110 lb/.test(v.coach) && v.box === '110', v.coach);
  // the sheet: a typed pound value is kept in kg, and a second save after a new start moves nothing
  await logSet(h, sq, 0, 8, 1, '185'); await sent(h); let s = await inSheet(h, sq);
  check('185 lb goes to the sheet as 83.91 kg', s[0] === '83.91' && s[1] === '83.91', s);
  await h.page.reload(); await h.page.waitForTimeout(1200); v = await see(h, sq);
  check('the card opened again shows 185', v.box === '185', v.box);
  for (const k of [1, 2]) { await logSet(h, sq, k, 7, 1); await sent(h); }
  s = await inSheet(h, sq, 3); check('three saves, one weight: no drift', s.slice(0, 4).every(x => x === '83.91'), s);
  check('the closed line and the glance text are in pounds', await h.ev(`fmtL("Pendulum squat", 83.91)`) === '185 lb' && await h.ev(`(trLines(), [...document.querySelectorAll('.tll')].map(e => e.textContent).join('|'))`).then(t => /185\s(lb\s)?×\s8, 7, 7/.test(t)));
  await logSet(h, lp, 0, 10, 1, '105'); await sent(h); s = await inSheet(h, lp); check('a machine set to kg saves what is typed', s[0] === '105', s);
  // an old kg set that nobody changes keeps its exact number
  await h.ev(`(x => { x.load = "60"; x.s[0] = { reps: "9", rir: "1", load: "60", split: "", part: "", side: "", v: "" }; render(); return 1; })(rows[${lx}])`); await h.page.waitForTimeout(300);
  v = await see(h, lx); await logSet(h, lx, 1, 9, 1); await sent(h); s = await inSheet(h, lx, 2);
  check('a set saved in kg before reads 132 and stays 60 kg after the next save', v.box === '132' && s[0] === '60' && s[2] === '60', [v.box, s]);
  const go = await h.page.evaluate(i => ['ld+', 'ld+', 'ld-'].map(b => { const c = document.querySelector(`.card[data-i="${i}"]`); c.querySelector(`[data-a="${b}"]`).click(); return c.querySelector('[data-a=load]').value; }), lx);   // in one go: a redraw after the save puts the box back to the last set
  check('+ and - land on pound steps, also from an old kg load', go.join() === '140,150,140', go);
  check('a load with a unit word is read', await h.ev(`(e => (e.value = "137.5 lbs", boxKg("Pendulum squat", e)))(document.createElement("input"))`) === '62.37');
  check('words stay words, so the check after it refuses them', await h.ev(`(e => (e.value = "abc", boxKg("Pendulum squat", e)))(document.createElement("input"))`) === 'abc');
  const all = await h.ev(`(() => { for (let p = 1; p <= 600; p++) if (lbNum(lbKg(p)) !== p || lbNum(lbKg(p + .5)) !== p + .5 || lbKg(lbNum(lbKg(p))) !== lbKg(p)) return p; return 0; })()`);
  check('every pound value from 1 to 600 comes back as typed', all === 0, all);
  // first time on a stack: the question
  const rc = await at(h, 'Reverse cable fly'); await logSet(h, rc, 0, 12, 1, '10'); await sent(h); await tap(h, rc, '[data-a=munit][data-v=pin]'); await sent(h); await h.page.waitForTimeout(300);
  v = await see(h, rc); check('a stack that turns out to show pins keeps the pin number typed before', v.box === '10' && (await inSheet(h, rc))[0] === '10', [v.box, await inSheet(h, rc)]);
  const cr = await at(h, 'Standing calf raise'); await logSet(h, cr, 0, 12, 1, '90'); await sent(h); await tap(h, cr, '[data-a=munit][data-v=lb]'); await sent(h); await h.page.waitForTimeout(300);
  v = await see(h, cr); check('the answer "lb" changes no saved number', v.box === '90' && (await inSheet(h, cr))[0] === '40.82' && await h.ev(`machOf("Standing calf raise").unit`) === '', [v.box, await inSheet(h, cr)]);
  // found in the review
  const db = r => h.ev(`(() => { const n = "Incline DB curl (45 deg)", a = rows.find(x => x.week === 1 && x.plain === n), x = rows.find(x => x.week === 2 && x.plain === n), c = { ...x }, was = [a.load, a.s];
    a.load = "2.27"; a.s = [0, 1, 2].map(() => ({ reps: "${r}", rir: "0", load: "2.27", split: "", part: "", side: "", v: "" })); const o = coach(c); [a.load, a.s] = was; return o.load; })()`), l3 = await db(3), l0 = await db(0);
  check('5 lb is the lightest dumbbell: the coach never asks for 0 lb', l3 === 2.27 && l0 === 2.27, [l3, l0]);
  await h.ev(`(saveMach("Pendulum squat", { 3: plateStep("Pendulum squat", lbKg(1.25)) }), rows[${sq}]._setup = "load", render(), 1)`); await h.page.waitForTimeout(200);
  const pl = await h.page.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`); return [c.querySelector('[data-a=minp].on')?.textContent, /move by 2.5 lb/.test(c.textContent)]; }, sq);
  await tap(h, sq, '[data-a="ld+"]'); check('1.25 lb plates: a pair moves the load by 2.5 lb', pl[0] === '1.25 lb' && pl[1] && (await see(h, sq)).box === '187.5', [pl, (await see(h, sq)).box]);
  check('small steps go on from their own loads', await h.ev(`(() => { const x = { ...rows[${sq}], plain: "Zz curl", vr: "" }; saveMach("Zz curl", { 3: lbKg(1.25) }); return [lbNum(stepFor(x, 40)), lbNum(lbReal(x, lbKg(91.25)))].join(); })()`) === '1.25,91.25');
  await h.ev(`(D.lib[libRowOf("Reverse cable fly")] || []).length`).then(() => h.ev(`(() => { const i = libRowOf("Pendulum squat"), v = D.lib[i]; while (v.length < 21) v.push(""); v[20] = "TA"; const x = rows[${sq}]; x.load = "45"; x.s = x.s.map((z, k) => k ? { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" } : { ...z, reps: "8", rir: "1", load: "45", split: "20/20/5" }); render(); return 1; })()`)); await h.page.waitForTimeout(200);
  await logSet(h, sq, 1, 8, 1); await sent(h); const ta = await h.ev(`JSON.stringify([rows[${sq}].s[1].load, rows[${sq}].s[1].split])`);
  check('torque arm: a second save with no box changed keeps the total and each side', ta === '["45","20/20/5"]', ta);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await start('lb', D3); await h.page.waitForTimeout(900); v = await see(h, await at(h, 'Romanian deadlift'));
  check('a barbell is the 45 lb bar with pound plates', /^205 lb/.test(v.coach) && /4535/.test(v.plates) && !/short/.test(v.plates) && !KG.test(v.all), { ...v, all: '' });
  v = await see(h, await at(h, 'Hack squat')); check('135 lb saved before is 135 again', v.box === '135' && /135 lb/.test(v.last) && /same load/.test(v.why), v.coach); await h.browser.close();

  for (const w of ['kg', 'st']) { h = await start(w, D1); await h.page.waitForTimeout(900); v = await see(h, sq);
    check(`${w}: Train stays in kg`, /^82\.5 kg/.test(v.coach) && v.box === '82.5' && /80 kg/.test(v.last) && v.warm.includes('42.5 × 5') && !/\d ?lb/.test(v.all.replace(/=.*?unit/, '')), v.coach);
    await logSet(h, sq, 0, 8, 1, '85'); await sent(h); s = await inSheet(h, sq); check(`${w}: 85 is saved as 85`, s[0] === '85', s); await h.browser.close(); }
})();
