/* T25 Back button during save: the person taps "Use this plan" (Plan › Import) and, while it saves, taps Back to Today.
   The save must finish (plan on the phone and in the writes), and the app must not pull the person back to Plan a moment
   later while they are on another page. */
const { open, check } = require('../lib.js');
const { OWN_PLAN } = require('../friends.js');
(async () => {
  const h = await open({ hash: '#today', token: true });
  await h.ev(`(() => { window.__w = 0; const real = api; api = async (m, p, b) => { if (m === "GET") return real(m, p, b); await new Promise(r => setTimeout(r, 1500)); window.__w++; return {}; }; loadAll = async () => {}; imp = { plan: ${JSON.stringify(OWN_PLAN)}, msg: "", file: "plan.csv" }; location.hash = "#plan/import"; })()`);
  await h.page.waitForTimeout(600);
  const btn = await h.page.$('[data-act="impuse"]'); check('Plan › Import shows "Use this plan"', !!btn);
  if (btn) {
    await btn.click(); await h.page.waitForTimeout(200);
    await h.page.goBack(); await h.page.waitForTimeout(300);
    const mid = await h.page.evaluate(() => location.hash);
    await h.page.waitForTimeout(4000);
    const r = JSON.parse(await h.ev('JSON.stringify({ hash: location.hash, days: settings.planDays, w: window.__w })'));
    check('Back during the plan save: the save still finishes', r.w > 0 && r.days === OWN_PLAN.weeks[0].sessions.length, r);
    check('Back during the plan save: the app does not pull the person back to Plan', r.hash === mid && !/^#plan/.test(r.hash), { mid, end: r.hash });
  }
  check('no page error', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();
  { // history import from a file: Back to Today while the sets save
    const h2 = await open({ hash: '#me', token: true });
    await h2.ev(`(() => { window.__n = 0; api = async (m, p, b) => { await new Promise(r => setTimeout(r, 700)); if (m === "GET" && /fields=sheets/.test(p)) return { sheets: [] }; if (m === "GET") return { valueRanges: [{ values: [] }] }; if (/:append/.test(p)) window.__n += b.values.length; return {}; };
      const f = new File(["Date,Exercise,Weight,Reps\\n2026-11-02,Bench Press,80,8\\n2026-11-02,Bench Press,80,7\\n"], "log.csv", { type: "text/csv" }); window.__p = importHistory(f); })()`);
    await h2.page.waitForTimeout(300); await h2.page.evaluate(() => { location.hash = '#today'; }); await h2.page.waitForTimeout(300);
    const mid = await h2.page.evaluate(() => location.hash);
    await h2.ev('window.__p'); await h2.page.waitForTimeout(500);
    const r = JSON.parse(await h2.ev('JSON.stringify({ hash: location.hash, n: window.__n, msg: histMsg })'));
    check('Back during a history import: the sets still save', r.n === 2, r);
    check('Back during a history import: the person stays where they went', r.hash === mid && mid === '#today', { mid, r });
    check('history import: no page error', !h2.errs.length, h2.errs.slice(0, 2));
    await h2.browser.close();
  }
})();
