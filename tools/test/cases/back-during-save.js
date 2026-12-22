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
})();
