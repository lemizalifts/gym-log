/* Train voice note on a date with no Daily row (before the plan starts or after the block ends): a note that names no
   exercise closed the page and was lost, with no message (first check on PR 530, 24 Dec). Now the text stays and one line
   says why. A part that names an exercise is still saved, once. */
const { open, check } = require('../lib.js');
(async () => {
  const count = (h, w) => h.ev(`JSON.stringify([D.daily, D.log]).split("${w}").length - 1`);
  const state = p => p.evaluate(() => ({ on: document.getElementById('voice').classList.contains('on'), text: document.getElementById('vtext').value, line: document.getElementById('vprev').innerText }));
  const say = async (h, t) => { await h.ev('openVoice()'); await h.page.waitForTimeout(300); await h.page.fill('#vtext', t); await h.page.click('#voice [data-act=voicesave]'); await h.page.waitForTimeout(400); };
  for (const [name, now] of [['after the block', '2028-06-01T09:00:00'], ['before the plan', '2025-06-01T09:00:00']]) {
    const h = await open({ hash: '#train', token: true, now }), p = h.page; await p.waitForTimeout(500);
    check(`${name}: today has no Daily row`, await h.ev('(i => i < 0 || i >= D.daily.length)(dailyIndexFor(today0()))'));
    await say(h, 'slept badly zzqq'); let s = await state(p);
    check(`${name}: the page stays open, the text is kept, one line says why`, s.on && s.text === 'slept badly zzqq' && /not saved, because your plan has no day for today/.test(s.line), s);
    const lift = await h.ev('dayRows(week, day)[0].plain');
    await say(h, `${lift} seat on four yyww. slept badly zzqq`); await p.evaluate(() => document.querySelector('#voice [data-act=voicesave]').click()); await p.waitForTimeout(300); s = await state(p);   // a second Save
    check(`${name}: the exercise part is saved once, only the day part stays`, await count(h, 'yyww') === 1 && s.on && s.text === 'slept badly zzqq', [await count(h, 'yyww'), s]);
    check(`${name}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  const h = await open({ hash: '#train', token: true }); await h.page.waitForTimeout(500); await say(h, 'slept badly zzqq'); const s = await state(h.page);
  check('a day in the plan: the note is saved and the page closes', await count(h, 'zzqq') === 1 && !s.on && s.text === '', s); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
