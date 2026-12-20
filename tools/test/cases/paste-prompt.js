/* Kyle's note 19 Dec 14:26: Paste stats has "Copy the prompt". The prompt asks a watch app's coach for the numbers as
   "Label: value" lines, and an answer in that form fills the right fields. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today', now: '2026-12-19T10:00:00' })   // a training day: a rest day has no training paste card;
  await h.page.evaluate(() => { let c = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => (c = t, Promise.resolve()), readText: () => Promise.resolve(c) } }); });
  await h.page.waitForTimeout(500);
  for (const sec of ['morning', 'training']) {
    await h.ev(`(pasteOpen = true, pasteSec = "${sec}", pasteRows = null, render())`); await h.page.waitForTimeout(400);
    const has = await h.page.$('[data-act=pasteprompt]'); check(sec + ': the paste card has Copy the prompt', !!has);
    await h.page.evaluate(() => document.querySelector('[data-act=pasteprompt]').click()); await h.page.waitForTimeout(300);
    const q = await h.page.evaluate(() => navigator.clipboard.readText()), btn = await h.page.$eval('[data-act=pasteprompt]', b => b.textContent);
    check(sec + ': the prompt is on the clipboard and the button says Copied', q.length > 50 && btn === 'Copied', [btn, q.slice(0, 80)]);
    // an answer in the asked form: every label must be read
    const ans = q.split('\n').filter(l => /:$/.test(l)).map((l, k) => l + ' ' + (/Bedtime|Wake/.test(l) ? '01:15' : /sleep|bed|Awake/i.test(l) ? '7:22' : 10 + k)).join('\n');
    const n = await h.ev(`(() => { const t = ${JSON.stringify(ans)}; const r = pasteParse(t); return [r.length, r.filter(x => x.col).length, r.filter(x => !x.col).map(x => x.label)]; })()`);
    check(sec + ': every line of an answer finds its field', n[0] > 5 && n[0] === n[1], n);
  }
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
