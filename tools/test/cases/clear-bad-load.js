const { open, check } = require('../lib.js');
// #720: Clear wrote the load box as typed ("-20", "1e9", "abc") to Log H; Save cleans it (qa-r2-loads.js). Every write of a
// row now sends a load that is a number from 0 up or empty; else the load the sheet already has. The box keeps what was typed.
const NOW = '2026-12-14T18:00:00', W = ms => new Promise(z => setTimeout(z, ms));
const inCard = (h, i, f, arg) => h.page.evaluate(async ([i, f, arg]) => { const c = () => document.querySelector('.card[data-i="' + i + '"]'), fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true })), w = ms => new Promise(z => setTimeout(z, ms)); return eval(f)(arg); }, [i, f, arg]);
const typeLoad = (h, i, v) => inCard(h, i, `v => { const ld = c().querySelector('[data-a=load]'); ld.value = v; fire(ld, 'input'); fire(ld, 'change'); return 1; }`, v);
const save = (h, i, k, load) => inCard(h, i, `async ([k, load]) => { const ld = c().querySelector('[data-a=load]'); ld.value = load; fire(ld, 'input'); fire(ld, 'change');
  const s = c().querySelectorAll('.set')[k], r = s.querySelector('[data-a=reps]'); r.value = '8'; fire(r, 'input'); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector('[data-a=save]').click(); await w(300);
  const y = c().querySelector('[data-a=oddyes]'); if (y) { y.click(); await w(300); } return 1; }`, [k, load]);
// a fast double tap first (it must not confirm), then the real confirm tap
const clear = (h, i, k) => inCard(h, i, `async k => { const b = () => c().querySelectorAll('.set')[k].querySelector('[data-a=save]'); b().click(); await w(120); b().click(); await w(600); const q = () => [...c().querySelectorAll('.oddask button')].find(e => /^Remove set/.test(e.textContent)); (q() || b()).click(); await w(600); return 1; }`, k);   // a good load in the box asks first (Kyle 28 Dec)
const start = async o => { const h = await open({ now: NOW, hash: '#train', token: true, sheet: true, ...o }); await W(900);
  const i = await h.page.evaluate(() => [...document.querySelectorAll('.card[data-i]')].map(c => +c.dataset.i).find(i => document.querySelector('.card[data-i="' + i + '"] input[data-a=load]:not([type=hidden])')));
  return { h, i, r: await h.ev(`rows[${i}].r`) }; };
const H = (h, r) => String(((h.sheet.read(`Log!H${r}:H${r}`) || [])[0] || [])[0] ?? '');
const AD = (h, r) => ((h.sheet.read(`Log!AD${r}:AH${r}`) || [])[0] || []).map(String);
(async () => {
  let r0;
  for (const [bad, want] of [['-20', '60'], ['1e9', '60'], ['abc', '60'], ['62,5', '62.5'], ['', '']]) {
    const { h, i, r } = await start(); r0 = r;
    await save(h, i, 0, '60'); await W(1200);
    check(`"${bad}": set 1 saved as 60 kg`, H(h, r) === '60', H(h, r));
    await typeLoad(h, i, bad); await clear(h, i, 0); await W(800);
    const set = await h.ev(`rows[${i}].s[0].reps`);
    check(`Clear with "${bad}" in the box: the set is cleared and Log H is "${want}"`, set === '' && H(h, r) === want, { set, H: H(h, r) });
    check(`Clear with "${bad}": no junk load in any write`, !h.writes.some(w => /"(-20|1e9|abc|62,5)"/.test(w)), h.writes.filter(w => /-20|1e9|abc|62,5/.test(w)).map(w => w.slice(0, 200)));
    check(`"${bad}": no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  { // two sets: a junk box, then set 2 is cleared: H and set 1 keep 60
    const { h, i, r } = await start(); await save(h, i, 0, '60'); await W(1200); await save(h, i, 1, '60'); await W(1200);
    await typeLoad(h, i, 'abc'); await clear(h, i, 1); await W(800);
    check('clearing set 2 with "abc" in the box keeps 60 in H and in set 1', H(h, r) === '60' && AD(h, r)[0] === '60' && !AD(h, r).includes('abc'), [H(h, r), AD(h, r)]);
    // another write of the row (partial reps on a saved set) with junk in the box
    const part = await inCard(h, i, `async () => { const p = c().querySelectorAll('.set')[0].querySelector('[data-a=part]'); if (!p) return 0; p.click(); await w(800); return 1; }`);
    if (part) check('a partials tap with "abc" in the box keeps 60 in H', H(h, r) === '60', H(h, r));
    await h.browser.close();
  }
  { // no signal: the waiting write follows the same rule, and reaches the sheet with 60
    const { h, i, r } = await start(); await save(h, i, 0, '60'); await W(1200);
    h.state.mode = 'offline'; await typeLoad(h, i, '-20'); await clear(h, i, 0); await W(800);
    const q = await h.ev('JSON.stringify(queue)');
    check('no signal: the waiting write has no "-20"', !/"-20"/.test(q) && /Log!H/.test(q), q.slice(0, 300));
    h.state.mode = 'ok'; await h.ev('flush()'); await W(1500);
    check('no signal: after it is sent Log H is 60', H(h, r) === '60' && (await h.ev('queue.length')) === 0, [H(h, r), await h.ev('queue.length')]);
    await h.browser.close();
  }
  { // pounds: a good load is written as kg, as now
    const { h, i, r } = await start({ settings: { units: { w: 'lb' } } }); await save(h, i, 0, '135'); await W(1200);
    const lb = H(h, r); check('lb: 135 lb is written as kg', Math.abs(+lb - 61.23) < 0.02, lb);
    await typeLoad(h, i, 'abc'); await clear(h, i, 0); await W(800);
    check('lb: Clear with "abc" keeps the kg load in H', H(h, r) === lb, [H(h, r), lb]); await h.browser.close();
  }
  // set 2 is typed while set 1 is still being saved: the card is drawn again, and must keep the typed text (a first repair put 60 back)
  for (const [unit, typed, want] of [['lb', '135 lb', '135'], ['', '-20', '']]) { const { h, i, r } = await start(); if (unit) { await h.ev(`(saveMach(mk(rows[${i}]), { 9: "lb" }), render(), 1)`); await W(1200); }
    await h.page.route(/googleapis\.com/, async q => { await W(900); q.fallback(); });
    await save(h, i, 0, '60'); await typeLoad(h, i, typed); await W(6000);
    check(`"${typed}" typed during a slow save: Log H and the phone have a good load`, want ? true : H(h, r) === '60' && (await h.ev(`D.log[${r} - 5][7]`)) === '60', H(h, r));
    const box = () => inCard(h, i, `() => c().querySelector('[data-a=load]').value`), b1 = await box(); await save(h, i, 1, b1); await W(6000);
    check(`"${typed}" typed during a slow save stays in the box`, b1 === typed, b1);
    check(`"${typed}": set 2 is ${want ? 'saved as ' + want : 'refused'}, set 1 keeps 60`, AD(h, r)[0] === '60' && (AD(h, r)[1] || '') === want, AD(h, r)); await h.browser.close(); }
  { // a set logged on an lb machine, junk in the box, then a swap to a kg lift: the load is converted, not the junk
    const { h, i, r } = await start();
    const o = await h.ev(`(async () => { const x = rows[${i}]; x.s = x.s.map((z, k) => ({ ...z, reps: k ? '' : '8', rir: k ? '' : '2', load: k ? '' : '135' })); x.load = '135'; x.vr = 'Zed'; saveMach(mk(x), { 9: 'lb' }); cacheLog(x); x.load = 'abc';
      const to = rows.find(y => y.plain !== x.plain && unitOf(mk(y)) === 'kg').plain; await setPlain(x, to, 'swap: ' + to); return [unitOf(mk(x)), x.load, D.log[x.r - 5][7]].join(); })()`); await W(700);
    check('swap from an lb machine with "abc" in the box: 135 lb is 61 kg on the phone and in the sheet', o === 'kg,61,61' && H(h, r) === '61' && AD(h, r)[0] === '61', [o, H(h, r), AD(h, r)]); await h.browser.close();
  }
  { // the box for an old session with no load reads a number as the load box does, and the phone keeps it
    const { h, i, r } = await start();
    for (const [v, want] of [['22.125', '22.125'], ['62,5', '62.5'], ['1,000', '1000']]) { const o = await h.ev(`(() => { const y = rows[${i}], v = D.log[y.r - 5]; y.load = ''; y.s = y.s.map((z, k) => ({ ...z, reps: k ? '' : '8', rir: k ? '' : '2', load: '' })); v[7] = '';
        const el = document.createElement('input'); el.dataset.pvload = ${i}; el.value = '${v}'; document.body.append(el); el.dispatchEvent(new Event('change', { bubbles: true })); el.remove(); return [v[7], v[29]].join(); })()`); await W(700);
      check(`past load "${v}": the phone and the sheet have ${want}`, o === want + ',' + want && H(h, r) === want && AD(h, r)[0] === want, [o, H(h, r), AD(h, r)]); } await h.browser.close();
  }
  { // a row that already holds a bad load in the sheet still opens and is not written by itself
    const { h } = await start({ mut: D => { const v = D.log[r0 - 5]; while (v.length < 8) v.push(''); v[7] = 'abc'; } }); await W(1500);
    check('a row with "abc" in H opens and is not written by itself', !h.writes.some(w => new RegExp(`Log!H${r0}[:"]`).test(w)) && H(h, r0) === 'abc' && !h.errs.length, [H(h, r0), h.errs.slice(0, 2)]);
    await h.browser.close();
  }
})();
