/* a strength set counts 0.15 of a hard set per rep, at most 0.5 (sheet formula, Log col W), and a past session with reps but no weight asks for it. */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-15T17:00:00', hash: '#train', token: true, ls: { 'gl.migWstr2': {} } });
  await h.page.waitForTimeout(600);
  const f5 = await h.ev('HARDW(5)');
  check('hard-set formula: STR set = 0.15 per rep, max 0.5, by set position', [['I', 1], ['K', 2], ['M', 3], ['O', 4], ['Q', 5]].every(([c, k]) => f5.includes(`IFERROR(INDEX(SPLIT($AU5&",,,,,",",",TRUE,FALSE),1,${k})="str",FALSE)*MIN(0.5,0.15*N($${c}5))`)) && /N\(\$R5\)<=3/.test(f5), f5);
  const tpl = JSON.stringify(require('../../../template.json'));
  check('new sheets get the same formula', tpl.includes(JSON.stringify(f5).slice(1, -1)) && tpl.includes(JSON.stringify(await h.ev('HARDW(700)')).slice(1, -1)));
  await h.ev('migHardW()'); await h.page.waitForTimeout(500); await h.ev('migHardW()'); await h.page.waitForTimeout(300);
  const w = h.writes.map(x => JSON.stringify(x)).filter(x => x.includes('Log!W5:W700'));
  check('the sheet gets the formula once', w.length === 1 && w[0].includes('$AU700'), w.length);
  check('no errors (formula)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  const mut = D => { const a = D.log.find(r => r[0] === '0'), b = D.log.find(r => r[0] === '1' && r[1] === 'D1'); if (!a) throw new Error('seed has no intro row');
    b[26] = a[26] || a[2]; b[2] = b[26]; while (a.length < 47) a.push(''); a[7] = ''; a[8] = '9'; a[9] = '2'; a[10] = '11'; a[11] = '0'; for (let k = 29; k < 34; k++) a[k] = ''; };
  h = await open({ now: '2026-12-14T17:50:00', hash: '#train', token: true, mut });
  await h.ev('week = 1; day = "D1"; curEx = 0; render()'); await h.page.waitForTimeout(300);
  const i = await h.ev('rows.indexOf(dayRows(1, "D1")[0])');
  const t = await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .pvfix`)?.innerText || '', i);
  check('reps with no weight: the card says so and asks', /9, 11 reps/.test(t) && /no weight/.test(t), t);
  await h.page.evaluate(i => { const e = document.querySelector(`.card[data-i="${i}"] [data-pvload]`); e.value = '68'; e.dispatchEvent(new Event('change', { bubbles: true })); }, i);
  await h.page.waitForTimeout(500);
  const t2 = await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .last`)?.innerText || '', i);
  check('after the answer the card shows last time with the weight', /68/.test(t2) && /9, 11/.test(t2) && await h.page.evaluate(() => !document.querySelector('.pvfix')), t2);
  check('the weight goes to the old row (H and per-set loads)', h.writes.some(x => /Log!H\d+/.test(x) && /Log!AD\d+:AH\d+/.test(x) && /68/.test(x)), h.writes.slice(-1)[0]?.slice(0, 200));
  check('no errors (no weight)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
