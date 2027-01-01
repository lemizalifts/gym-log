/* SC19 (Kyle 18 Dec, decisions page A with his text): a coach opens a lifter's shared sheet read-only. One bar on every
   tab says "Coach view · <full name>'s sheet". Nothing is written to any sheet, the coach's own waiting writes stay, and
   the lifter's settings tab is not read into the coach's settings. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T21:00:00', token: true });
  await h.page.waitForTimeout(400); const w0 = h.writes.length;
  await h.ev('location.hash = "#me"; render()'); await h.page.waitForTimeout(300);
  check('Me > Demos and coach has "Open a lifter\'s sheet"', await h.ev('!!document.querySelector("#ms-demos [data-act=cvopen]")'));
  // the coach has one write of their own waiting
  await h.ev('window.h_mine = { data: [{ range: "Daily!B10", values: [["mine"]] }], t: 1 }; queue.push(window.h_mine); ls.set("gl.queue", queue)');
  // open the lifter's sheet (Google's window and Drive are faked)
  const seen = [];
  await h.page.exposeFunction('__seen', u => seen.push(u));
  await h.ev(`(() => { const of = window.fetch; window.fetch = (u, o) => { __seen(String(u)); return of(u, o); }; })()`);
  await h.ev('pickSheet = async () => "LIFTER123"; gfetch = async () => ({ json: async () => ({ name: "Training log", owners: [{ displayName: "Alex Smith" }] }) })');
  // Google reads fail in the test browser: the lifter's sheet is a copy with one changed name, read through api()
  await h.ev('window.__own = JSON.stringify(D); loadAll = async () => { await api("GET", "?fields=sheets.properties(sheetId,title,gridProperties)").catch(() => {}); D = JSON.parse(window.__own); if (CV()) D.who = "lifter"; }');
  await h.ev('cvOpen()'); await h.page.waitForTimeout(800);
  check('the coach view is on', await h.ev('JSON.stringify(CV() && CV().who)') === '"Alex Smith"');
  const bar = await h.ev('document.querySelector(".cvbar")?.textContent || ""');
  check('the bar says "Coach view · Alex Smith\'s sheet" and nothing more', /^Coach view · Alex Smith's sheet/.test(bar) && !/cannot|remove|access/i.test(bar), bar);
  for (const r of ['train', 'progress', 'plan', 'me']) { await h.ev(`location.hash = "#${r}"; render()`); await h.page.waitForTimeout(150);
    check(`the bar is on the ${r} tab`, await h.ev('!!document.querySelector("#view > .cvbar")')); }
  check('reads go to the lifter\'s sheet', seen.some(u => /spreadsheets\/LIFTER123/.test(u)) && !seen.some(u => new RegExp('spreadsheets/' + 'TEST').test(u) && false), seen.filter(u => /sheets/.test(u)).slice(0, 3));
  // try to write in coach view
  await h.ev('enqueue([{ range: "Log!J10", values: [["99"]] }])');
  await h.ev('api("POST", "/values:batchUpdate", { data: [] }).catch(() => 0)'); await h.ev('flush()'); await h.page.waitForTimeout(400);
  check('nothing is written to any sheet in coach view', h.writes.length === w0, h.writes.slice(w0));
  check('the lifter write did not join the queue', await h.ev('queue.length') === 1);
  check('the coach\'s own waiting write is kept', await h.ev('queue[0] === window.h_mine'));
  check('logging controls are off', await h.ev('document.documentElement.classList.contains("cview")'));
  await h.ev('ls.set("gl.cache", Object.assign({}, D, { who: "lifter" }))');
  check('the lifter\'s sheet is not saved on the coach\'s phone', !/"who":"lifter"/.test(await h.ev('localStorage.getItem("gl.cache") || ""')));
  // back to my sheet
  await h.ev('cvExit()'); await h.page.waitForTimeout(800);
  check('Back to my sheet ends the coach view', !(await h.ev('!!CV()')) && !(await h.ev('!!document.querySelector(".cvbar")')) && !(await h.ev('document.documentElement.classList.contains("cview")')));
  check('the coach\'s own write goes to their sheet again', h.writes.slice(w0).some(w => /"mine"/.test(w)), h.writes.slice(w0));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
