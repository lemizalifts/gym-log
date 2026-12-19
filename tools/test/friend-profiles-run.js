// Friends' phones (Kyle 18 Dec 23:29: "are these changes also making it to my friends page correctly"). Every other test runs
// as the owner's phone (sheetMode "linked"). This one runs the friend profiles of tools/test/friends.js: each goes through the
// real onboarding, the Excel friend gets a 3-day plan through the app's own plan import. Every page, phone and PC, light and dark.
const { open, check } = require('./lib.js'), { PROFILES, ROUTES, onboard, importPlan } = require('./friends.js');
// Split over 3 files in cases/ (friend-profiles-1/2/3.js), so this 212 s run is not the floor of the whole suite.
// FP_PART = which part (0-2) to run; not set = every profile.
const PARTS = [['owner', 'new-friend'], ['friend-3wk', 'friend-excel'], ['friend-no-block', 'friend-signed-out']];
const part = process.env.FP_PART, want = part == null ? null : PARTS[+part], mine = p => !want || want.includes(p.name);
if (part === '0') check('every friend profile is in one of the 3 test parts', PROFILES.every(p => PARTS.flat().includes(p.name)), PROFILES.map(p => p.name));
const look = h => h.page.evaluate(() => { const v = document.getElementById('view'), t = v ? v.innerText : '';
  return { len: t.length, bad: (t.match(/[^\n]{0,25}(undefined|NaN|\[object|Infinity)[^\n]{0,25}/g) || []).slice(0, 3),
    blankDays: [...document.querySelectorAll('.top .days button')].filter(b => !b.textContent.trim()).length,
    emptyDays: [...document.querySelectorAll('.pgday')].filter(e => /(^|\D)0 exercises/.test(e.textContent)).length }; });
(async () => {
  for (const p of PROFILES.filter(mine)) {
    for (const theme of ['light', 'dark']) {
      const h = await open(Object.assign({}, p.opt, { settings: Object.assign({ theme }, p.opt.settings || {}) }));
      if (p.opt.ls) await onboard(h); if (p.plan) await importPlan(h);
      const friend = p.name !== 'owner', bad = [];
      for (const [w, ht, vp] of [[390, 844, 'phone'], [1440, 900, 'pc']]) { await h.page.setViewportSize({ width: w, height: ht }); await h.page.waitForTimeout(250);
        for (const r of ROUTES) { await h.page.evaluate(x => { location.hash = '#' + x; }, r); await h.page.waitForTimeout(200);
          // a slow CI runner may still be drawing after 200 ms: wait up to 3 s for text before the check (a blank page still fails)
          await h.page.waitForFunction(() => (document.getElementById('view')?.innerText || '').trim().length >= 40, null, { timeout: 3000 }).catch(() => {});
          const x = await look(h); if (x.len < 40 || x.bad.length || x.blankDays || x.emptyDays) bad.push(Object.assign({ vp, r }, x)); } }
      check(`${p.name} (${theme}): every page draws with no blank text, blank day buttons or empty days`, !bad.length, bad.slice(0, 3));
      check(`${p.name} (${theme}): no page errors`, !h.errs.length, h.errs.slice(0, 3));
      if (theme === 'dark') { await h.browser.close(); continue; }
      if (friend) {
        const s = await h.ev(`({ admin: isAdmin(), mode: settings.sheetMode, src: settings.source, ff: ME_SECS.some(x => x[0] === "friends"), onb: !!ls.get("gl.onboarded") })`);
        check(`${p.name}: a friend's phone is not the owner's (no admin, no Friends' feedback)`, s.mode === 'own' && !s.admin && !s.ff, s);
        check(`${p.name}: onboarding finished and set the wearable to None`, s.onb && s.src === 'None', s);
        await h.page.evaluate(() => { location.hash = '#today'; }); await h.page.waitForTimeout(300);
        const t = await h.page.evaluate(() => ({ priv: !!document.querySelector('.privline'), hrv: /\bHRV\b/.test(document.getElementById('view').innerText) }));
        check(`${p.name}: no "privacy page changed" line for someone who joined after the change`, !t.priv, t);
        check(`${p.name}: no wearable-only fields (HRV) on Today`, !t.hrv, t);
        await h.page.evaluate(() => { location.hash = '#me'; }); await h.page.waitForTimeout(300);
        const me = await h.page.evaluate(() => { const s = document.querySelector('[data-ms="coachlog"]'); return s ? s.innerText.slice(0, 60) : ''; });
        check(`${p.name}: Coach changes do not show as "new" to someone who just joined`, !/\d+ new/.test(me), me);
      }
      if (p.plan) { await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(300);
        const d = await h.page.evaluate(() => [...document.querySelectorAll('.top .days button')].map(b => b.textContent));
        check(`${p.name}: a 3-day plan shows 3 day buttons on Train`, d.length === 3 && d.every(Boolean), d);
        check(`${p.name}: the imported names are the friend's own`, await h.ev('rows.some(x => x.plain === "Bench press") && !rows.some(x => x.plain === "Pendulum squat")')); }
      await h.browser.close();
    }
  }
  // the owner's 6-day plan keeps its 6 days
  const h = await open({ now: '2027-01-06T09:00:00', hash: '#train' });
  check('owner: 6 day buttons on Train', (await h.page.evaluate(() => document.querySelectorAll('.top .days button').length)) === 6);
  await h.browser.close();
})();
// A friend's sheet copy is small, so it is read before the app starts. On a PC the first draw then ran before the block
// start was known: a page error, and Today opened on the last day of the block (Sun 30 May, week 24) instead of today.
(async () => {
  for (const p of PROFILES.filter(p => ['owner', 'friend-3wk'].includes(p.name) && mine(p))) {
    const h = await open(Object.assign({}, p.opt, { vp: [1440, 900], ls: {} })); await h.page.waitForTimeout(600);
    const t = await h.page.evaluate(() => document.getElementById('top').innerText);
    check(`${p.name} on a PC from the start: Today opens on today's date with no page error`, /Wed 6 Jan/.test(t) && !/30 May/.test(t) && !h.errs.length, { top: t.slice(0, 60), errs: h.errs.slice(0, 2) });
    await h.browser.close();
  }
})();
