// Security policy as shipped (no test eval hook): every main page and sheet loads with no blocked script, style, image or request.
const { open, check } = require('../lib.js');
(async () => {
  for (const desk of [false, true]) {
    const h = await open({ csp: true, token: true, hash: '#today', now: '2026-12-21T19:00:00' });
    if (desk) await h.page.setViewportSize({ width: 1400, height: 900 });
    await h.page.evaluate(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    for (const r of ['#today', '#train', '#progress', '#progress/strength', '#progress/pl', '#progress/body', '#progress/review', '#plan', '#plan/program', '#plan/machines', '#plan/cardio', '#plan/build', '#me']) {
      await h.page.evaluate(r => { location.hash = r; }, r); await h.page.waitForTimeout(350);
    }
    const v = await h.page.evaluate(() => window.__csp), hasCsp = await h.page.evaluate(() => !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'));
    check(`${desk ? 'desktop' : 'phone'}: the page ships a security policy`, hasCsp);
    check(`${desk ? 'desktop' : 'phone'}: nothing is blocked on any main page`, v.length === 0, v.slice(0, 5));
    check(`${desk ? 'desktop' : 'phone'}: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
