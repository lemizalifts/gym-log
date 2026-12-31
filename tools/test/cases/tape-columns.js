// #366 (deep checks 21 Dec): saving tape readings must write the date to B and the 3 readings to D:F. It wrote
// [date, r1, r2, r3] to B:F, so reading 1 replaced the site name in C and reading 3 never reached F.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#progress', token: true, mode: 'hang' }); await h.page.waitForTimeout(600);
  const r = await h.ev(`(() => { const sheet = { tape: D.tape.map(v => (v || []).slice()) };
    openTape(); const row = document.querySelector("#tapesheet .tape"), tr = +row.dataset.tr, site = D.tape[tr - TAPE0][2];
    [...row.querySelectorAll("input")].forEach((el, k) => { el.value = ["40,5", "41", "=1+1"][k]; el.dispatchEvent(new Event("input", { bubbles: true })); });
    const data = saveTapeLocal(); queue.push({ data, t: 0 }); queueOnto(sheet); queue.pop();   // how the write lands in the sheet
    const s = sheet.tape[tr - TAPE0]; return { site, after: s.slice(1, 6), local: D.tape[tr - TAPE0].slice(1, 6) }; })()`);
  check('#366: the site name in column C is kept', r.after[1] === r.site, r);
  check('#366: the readings land in D:F as numbers (comma read as a decimal point, a formula is not written)', r.after[2] === '40.5' && r.after[3] === '41' && r.after[4] === '', r);
  check('#366: the phone copy matches the sheet', JSON.stringify(r.local) === JSON.stringify(r.after), r);
  const t = await h.ev(`(() => { const row0 = document.querySelector("#tapesheet .tape"), tr = +row0.dataset.tr;
    const v = D.tape[tr - TAPE0]; v[3] = "42"; v[4] = "43"; v[5] = "44"; openTape();
    const row = document.querySelector("#tapesheet .tape"); [...row.querySelectorAll("input")].forEach((el, k) => { el.value = ["42cm", "45", ""][k]; el.dispatchEvent(new Event("input", { bubbles: true })); });
    const data = saveTapeLocal(); return { d: data.map(x => x.values[0]), local: D.tape[tr - TAPE0].slice(3, 6) }; })()`);
  check('a typo keeps the saved reading; an emptied box clears it', JSON.stringify(t.local) === '["42","45",""]', t);
  const c = await h.ev(`(() => { const sent = []; const e0 = enqueue; enqueue = d => sent.push(...d); try {
    openTape(); const row = document.querySelector("#tapesheet .tape"); const el = row.querySelectorAll("input")[0]; el.value = "39"; el.dispatchEvent(new Event("input", { bubbles: true }));
    const other = [...document.querySelectorAll("#tapesheet [data-tapew] button")].find(b => !b.classList.contains("on")); other.click();
    return sent.map(x => x.range + "=" + JSON.stringify(x.values)); } finally { enqueue = e0; } })()`);
  check('switching the checkpoint week sends the typed readings to the sheet', c.some(x => /^Tape!D\d+:F\d+=\[\["39"/.test(x)), c);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
