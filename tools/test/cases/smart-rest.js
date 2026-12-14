const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  const r = await h.ev(`(() => { const rs = dayRows(week, day); return rs.map(x => [x.plain, restIsComp(x), restSec((prog[x.plain]||{}).rest)]); })()`);
  console.log(JSON.stringify(r));
  const f = (name, rir, base, ss) => h.ev(`(() => { const x = rows.find(y => y.plain === ${JSON.stringify(name)} && y.week === 1); x.s[0] = { reps: "8", rir: "${rir}" }; const o = smartRest(x, 0, ${base}, ${!!ss}); x.s[0] = { reps: "", rir: "" }; return o; })()`);
  const comp = r.find(a => a[1])[0], iso = r.find(a => !a[1])[0];
  let o = await f(comp, 0, 150); check('compound RIR 0, plan 150 -> 180', o.sec === 180 && /3 min/.test(o.why), o);
  o = await f(comp, 1, 240); check('compound RIR 1, plan 240 stays', o.sec === 240 && !o.why, o);
  o = await f(comp, 3, 150); check('compound RIR 3 stays plan', o.sec === 150, o);
  o = await f(iso, 2, 150); check('isolation RIR 2, plan 150 -> 120', o.sec === 120, o);
  o = await f(iso, 3, 60); check('isolation RIR 3, plan 60 -> 90', o.sec === 90, o);
  o = await f(iso, 0, 150); check('isolation RIR 0 stays plan', o.sec === 150, o);
  o = await f(comp, 0, 90, true); check('superset keeps plan', o.sec === 90, o);
  // UI: log a set on the first card and read the timer
  const ci = await h.ev('rows.indexOf(dayRows(week, day)[1])'); await h.ev('curEx = 1; render()'); await h.page.waitForTimeout(300);
  await h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="0"]') || c;
    const ld = c.querySelector('[data-a=load]'); if (ld) { ld.value = '100'; ld.dispatchEvent(new Event('input', { bubbles: true })); ld.dispatchEvent(new Event('change', { bubbles: true })); }
    const r = set.querySelector('[data-a=reps]'); r.value = '8'; r.dispatchEvent(new Event('input', { bubbles: true }));
    set.querySelector('.rir button[data-v="0"]').click(); set.querySelector('[data-a=save]').click(); }, ci);
  await h.page.waitForTimeout(300);
  const t = await h.page.locator('#tT').innerText(), tx = await h.page.locator('#tX').innerText();
  check('timer after hard compound set', /^(3:00|2:59)$/.test(t) && /hard set/.test(tx), [t, tx]);
  
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
