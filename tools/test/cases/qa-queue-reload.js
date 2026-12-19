// A set waiting in the write queue stays on screen when a refresh reads the sheet (writes held, reads working:
// layout lock, Google 429/5xx, or one refused write ahead of it). Also: a set the sheet already has is not changed.
const { open, check, logSet } = require('../lib.js');
// Reads answer from a copy of the sheet (snap); App settings reads answer with this app's layout, so nothing else queues.
const stub = (i, has) => `(() => { const snap = JSON.parse(JSON.stringify(D)); const L = snap.log; const r = rows[${i}].r - 5;
  if (!${has}) L[r] = L[r].map((v, k) => (k >= 7 && k <= 17) || k >= 29 ? "" : v);   // the sheet without the set: H-R and AD-AV empty
  window.__row = JSON.stringify(D.log[r]);
  getRanges = async rs => /App settings/.test(rs[0]) ? [[], [[String(LAYOUT_V)]]] : rs.length > 2 ? [snap.mach, L, snap.prog, snap.targets, snap.daily, snap.review, snap.lib, snap.tape, snap.rvHead] : [snap.review, snap.rvHead];
  ensureGrid = ensureMarksCol = ensureEnjoyCol = ensureLastSetCol = ensureEq5Cols = async () => {}; syncReview = async () => false;
  return 1; })()`;
const run = async has => {
  const h = await open({ now: '2026-12-14T09:00:00', token: true, hash: '#train', mode: 'offline' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(250);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])');
  await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(600);
  const q0 = await h.ev('queue.length');
  await h.ev(stub(i, has));
  await h.ev('refresh(true, false)'); await h.page.waitForTimeout(800);
  const q1 = await h.ev('queue.length'), n = await h.ev(`loggedSets(rows[${i}])`), cache = await h.ev(`(() => { const c = ls.get('gl.cache'); return c.log[rows[${i}].r - 5].slice(7, 12).join(','); })()`);
  const same = await h.ev(`JSON.stringify(D.log[rows[${i}].r - 5]) === window.__row`);
  await h.ev('refresh(true, false)'); await h.page.waitForTimeout(800);
  const q2 = await h.ev('queue.length');
  await h.browser.close();
  return { q0, q1, q2, n, cache, same };
};
(async () => {
  let o = await run(false);
  check('sheet without the set: the waiting set is still shown after a refresh', o.n === 1, o);
  check('sheet without the set: the phone copy keeps the waiting set', /^100,8,2/.test(o.cache), o.cache);
  check('sheet without the set: a second refresh does not queue the same write again', o.q1 === o.q2, o);
  o = await run(true);
  check('sheet already has the set: the row is unchanged after a refresh', o.same && o.n === 1, o);
  check('sheet already has the set: a second refresh does not queue the same write again', o.q1 === o.q2, o);
})();
