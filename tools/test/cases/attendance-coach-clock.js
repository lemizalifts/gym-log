/* PR 401, verifier faults 22 Dec. (1) Coach view: the rows on screen are the lifter's, the settings are the coach's, so the coach's own
   attendance record must not change, also on the way back while the own sheet loads or cannot load. (2) A clock change inside a block
   must not move the days of the record. (3) A fast double tap on the plan card is one tap. */
const { open, check, lines } = require("../lib.js"), F = require("../fakesheet.js"), wait = ms => new Promise(r => setTimeout(r, ms));
const seed = () => JSON.parse(JSON.stringify(require("../seed.json")));
const until = (h, js) => h.page.waitForFunction(`typeof isoDay === "function" && (${js})`, null, { timeout: 20000 }).catch(() => {});   // a loaded machine needs more than a fixed wait; the check after it still judges
const done = (D, weeks) => { for (const v of D.log.filter(r => weeks.includes(+r[0]) && /^D[1-6]$/.test(r[1]))) { while (v.length < 32) v.push(""); v[7] = "50"; v[8] = "10"; v[9] = "2"; } return D; };
const setStart = (D, s) => { D.targets.find(v => /Week 1 start/.test(v[0]))[1] = s; return D; };
const coach = async () => {
  const S = F.make(done(seed(), [1])), L = F.make(setStart(done(seed(), [1, 2, 3, 4]), "2026-10-05")), net = { up: true };
  const rec = { d0: "2026-09-14", s: "101010.".repeat(13), t: "--".repeat(91) };
  const h = await open({ now: "2026-12-30T09:00:00", token: true, settings: { att: rec }, google: (rt, u) => !net.up ? rt.abort() : /lifter/.test(u.pathname) ? L.handler(rt, u) : S.handler(rt, u) });
  await until(h, `settings.att?.s.includes("111111")`); await wait(2500); const own = await h.ev("JSON.stringify(settings.att)");
  await h.ev('ls.set("gl.cview", { id: "lifter", name: "A", who: "Alex", at: 1 }); cvReload()'); await until(h, `isoDay(start) === "2026-10-05"`); await wait(800);
  return { h, net, own, att: () => h.ev("JSON.stringify(settings.att)") };
};
const viewAndBack = async () => {
  const { h, own, att } = await coach();
  check("coach view: the lifter's block is open and the coach's own record is unchanged", await h.ev("isoDay(start)") === "2026-10-05" && await att() === own, (await att()).slice(0, 170));
  check("coach view: no attendance line on Today from the coach's record", await h.ev(`document.querySelectorAll("#view .attn").length`) === 0);
  await h.ev(`location.hash = "#progress/review"`); await until(h, `document.querySelector('[data-ri="5"]')`); await wait(1500);
  const n = await h.ev(`[5, 15, 16].map(k => document.querySelectorAll('[data-ri="' + k + '"]').length).join()`);
  check("coach view: the review shows the lifter's sessions, not the coach's plan times or patterns", n === "1,0,0", n);
  await h.ev(`(() => { const p = cvExit(); render(); return p; })()`); await until(h, `isoDay(start) === "2026-12-14"`); await wait(2500);   // a redraw before the own sheet is back
  check("back on the own sheet: the record is unchanged", await h.ev("isoDay(start)") === "2026-12-14" && await att() === own, (await att()).slice(0, 170));
  check("no page errors (coach view)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
};
const backOffline = async () => {
  const { h, net, own, att } = await coach(); net.up = false; await h.ev("cvExit()"); await wait(1200);
  check("back with no signal: the own block shows again and the record is unchanged", await h.ev("isoDay(start)") === "2026-12-14" && await att() === own, { start: await h.ev("isoDay(start)"), att: (await att()).slice(0, 170) });
  await h.browser.close();
};
const clock = async (tz, start, now) => {
  const h = await open({ now, tz, token: true, mut: D => { done(setStart(D, start), [1, 2, 3, 4, 5]); } }); await wait(500);
  const r = await h.ev(`({ s: settings.att.s, days: Math.round((today0() - start) / dayMs), sun: attDays().filter(x => x.wd === 6).length })`);
  check(`${tz}: the clocks change in the block, each session stays on its own day`, r.s === "111111.".repeat(5) + "00" && r.days === 37 && !r.sun, r); await h.browser.close();
};
const doubleTap = async () => {
  const h = await open({ hash: "#progress/review", now: "2026-12-27T10:00:00", token: true, mut: D => done(D, [1, 2]) }); await wait(900);
  await lines(h); await h.ev(`[1, 2].forEach(() => document.querySelector('[data-act="attcope"]').click())`); await wait(200);
  check("a fast double tap keeps the coping line on", await h.ev("JSON.stringify(settings.attCope)") === '{"1":1}'); await wait(500);
  await h.page.click('[data-act="attcope"]'); await wait(200);
  check("a later tap turns it off", await h.ev("JSON.stringify(settings.attCope)") === "{}"); await wait(500);
  // a slow phone: the first tap's own save and redraw take longer than the double-tap time
  await h.ev(`(() => { const set = Storage.prototype.setItem; let slow = 1; Storage.prototype.setItem = function (...a) { if (slow) { slow = 0; const t = Date.now(); while (Date.now() - t < 600); } return set.apply(this, a); };
    [1, 2].forEach(() => document.querySelector('[data-act="attcope"]').click()); Storage.prototype.setItem = set; })()`); await wait(200);
  check("a fast double tap on a slow phone keeps the coping line on", await h.ev("JSON.stringify(settings.attCope)") === '{"1":1}'); await h.browser.close();
};
(async () => { await Promise.all([viewAndBack(), backOffline(), doubleTap(), clock("Europe/London", "2026-10-05", "2026-11-11T09:00:00")]);
  await Promise.all([clock("America/New_York", "2026-10-05", "2026-11-11T09:00:00"), clock("Australia/Sydney", "2027-03-01", "2027-04-07T09:00:00")]); })();
