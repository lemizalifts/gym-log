// A load changed with + or - (or typed) while the last set still saves stays in the box when the answer comes, and the next set gets it.
const { open, check } = require('../lib.js');
const W = { 'Seated cable row': 60, 'Romanian deadlift': 100 };
const mut = D => { D.log.forEach(r => { const w = +r[0], p = Object.keys(W).find(k => String(r[2]).replace(/ (\(SS-|\[).*$/, '') === k); if (!(w >= 5 && w <= 6) || !p) return;
  while (r.length < 47) r.push(''); const L = String(W[p]), n = Math.min(3, +r[4] || 3); r[7] = L; for (let k = 0; k < n; k++) { r[8 + 2 * k] = '8'; r[9 + 2 * k] = '1'; r[29 + k] = L; } }); };
const slow = page => page.route('**/values:batchUpdate**', async r => { await new Promise(f => setTimeout(f, 1500)); r.fallback(); });
(async () => {
  for (const units of ['kg', 'lb']) {
    const h = await open({ now: '2027-01-28T10:00:00', hash: '#train', mut, settings: { units: { w: units } }, route: slow }), p = h.page; await p.waitForTimeout(1200);
    const i = await h.ev(`(() => { week = 7; day = 'D4'; const x = dayRows(7, day).find(y => y.plain === 'Seated cable row'); curEx = slideIx(dayRows(7, day), x); render(); return rows.indexOf(x); })()`);
    const card = `.card[data-i="${i}"]`, box = () => p.inputValue(`${card} [data-a=load]`), plus = a => p.evaluate(([c, a]) => document.querySelector(`${c} [data-a="${a}"]`).click(), [card, a]);
    const log = (k, reps) => p.evaluate(([c, k, reps]) => { const s = document.querySelectorAll(`${c} .set`)[k]; s.querySelectorAll('[data-a=reps]').forEach(b => { b.value = reps; b.dispatchEvent(new Event('input', { bubbles: true })); }); s.querySelector('.rir button[data-v="1"]').click(); s.querySelector('[data-a=save]').click(); }, [card, k, String(reps)]);
    const loads = () => h.ev(`rows[${i}].s.map(z => z.load)`), start = await box();
    await log(0, 9); await p.waitForTimeout(300); await plus('ld+'); const up = await box(); check(`${units}: + changes the load while set 1 saves`, +up > +start, [start, up]);
    await p.waitForTimeout(2200); check(`${units}: the changed load is still there when the save ends`, await box() === up, [up, await box()]);
    await h.ev('render()'); check(`${units}: and after the page is drawn again`, await box() === up, [up, await box()]);
    await h.ev('digest(); render()'); check(`${units}: and after the sheet is read again`, await box() === up, [up, await box()]);
    const other = await h.ev(`(() => { const r = D.log[rows[${i}].r - 5], was = r[29]; r[29] = "40"; digest(); render(); const v = rows[${i}]._ld; r[29] = was; digest(); render(); return [v ?? null, rows[${i}].load]; })()`); check(`${units}: a set corrected on another phone wins over the changed load`, other[0] === null, other); await plus('ld+'); if (await box() !== up) await plus('ld-');
    await log(1, 8); await p.waitForTimeout(2200); const l = await loads(); check(`${units}: set 2 is saved with the changed load, set 1 keeps its own`, +l[1] > +l[0] && await box() === up, [l, await box()]);
    await plus('ld-'); await plus('ld-'); await p.waitForTimeout(100); const down = await box(); await log(2, 8); await p.waitForTimeout(2200); check(`${units}: with no change after the save, the box shows the load of the last set`, +down < +up && await box() === down, [down, await box()]);
    // a lighter load that the person accepts later wins over an earlier +
    await plus('ld+'); const w = units === 'lb' ? 40 : 45; await h.ev(`(() => { const x = rows[${i}]; x._bump = { up: false, pain: true, w: ${w}, msg: "Lower the load" }; render(); })()`); await plus('bump'); const low = await box(); await h.ev('render()');
    check(`${units}: + and then "Use" of a lower load: the lower load stays`, +low < +down && await box() === low, [down, low, await box()]);
    await plus('ld+'); await h.ev(`(() => { const x = rows[${i}]; const b = document.createElement("button"); b.dataset.a = "r3"; b.dataset.v = "0"; document.querySelector('${card}').append(b); b.click(); })()`); check(`${units}: + and then the lighter rule for today: the + does not win`, await box() === down, [down, await box()]);
    const fresh = await h.ev(`(() => { const x = rows.find(y => y.week === 7 && !loggedSets(y) && y.r !== rows[${i}].r); x.load = "62.5"; ldMark(x); ls.del("gl.loaddraft"); digest(); const y = rows.find(z => z.r === x.r); return [y.load, y._ld ?? null]; })()`); check(`${units}: with no set logged nothing is carried over (a new block starts empty)`, fresh[0] !== "62.5" && fresh[1] === null, fresh);
    check(`${units}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }
})();
