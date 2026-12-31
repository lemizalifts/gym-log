// Hunt 22 Dec (Kyle's break-the-app playbooks) on Conditioning, Hybrid and Calisthenics (tt.js): each check failed on 1.274.0.
// Conditioning: a start date ahead of the phone clock, a lock screen, a clock set back, a reload, a long pause, bad results.
// Hybrid: past race dates, absurd paces, sentences and bad times, an old race, a negative longest run.
// Calisthenics: "8,8,8" in the reps box, negative added kg, a huge test result.
const { open, check } = require('../lib.js');
const NOW = '2026-12-21T09:00:00', T0 = Date.parse(NOW);
const GRIND = { set: 1, days: 3, mins: 30, eq: ['db'], pull: '1-4', start: '2026-09-07' };
const IRON = { set: 1, prio: 'lift', days: 5, longDay: 5, run30: 'yes', race: { dist: '10k', d: '2027-02-01', goal: 0 }, prev: { km: 5, s: 1500, d: '2026-12-15' }, start: '2026-12-14' };
const BODY = { set: 1, skills: ['pull', 'hs'], eq: ['bar'], st: { pull: { i: 4, since: '2026-12-01', start: '2026-12-01', own: 3, tnext: '2027-01-30' }, hs: { i: 1, since: '2026-12-10', start: '2026-12-10', own: 0, tnext: '2027-01-30' } }, lg: {} };
const go = (m, st, x = {}) => open(Object.assign({ now: NOW, hash: '#train', token: true, settings: { styles: ['pump', m], trMode: m, ['tt' + { grind: 'Grind', iron: 'Iron', body: 'Body' }[m]]: st } }, x));
const wait = h => h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
const click = (h, sel) => h.page.evaluate(s => document.querySelector(s)?.click(), sel);   // a missing button or field is skipped, so one failed check does not stop the rest
const setv = (h, id, v) => h.page.evaluate(([id, v]) => { const e = document.getElementById(id) || document.querySelector(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
const lastMsg = h => h.ev(`[...document.querySelectorAll(".qmsg,.toast,#qmsg,[role=status]")].map(e => e.textContent).join(" | ")`);
const tx = (h, sel) => h.ev(`(document.querySelector(${JSON.stringify(sel)}) || {}).textContent || ""`);
// a save: wait for its Cardio write, 8 s at most (a fixed wait looked too early on a slow machine); the check after it decides
const saved = async (h, n) => { for (let i = 0; i < 160 && !/Cardio!A\d/.test(h.writes.slice(n).join(' ')); i++) await h.page.waitForTimeout(50); };
const amrap = cap => `ttApi.timerOpen({ fmt: "amrap", cap: ${cap}, st: [{ id: "sq", n: "Air squat", a: "10", amt: 10 }] }, { warm: false, cool: false })`;
(async () => {
  // ---------- Conditioning ----------
  // B1: the start date (saved on another device with its clock ahead) is after today: week 1, no crash
  let h = await go('grind', Object.assign({}, GRIND, { start: '2027-03-01' })); await wait(h);
  check('B1 Conditioning with a start date ahead of the phone clock: no page error', !h.errs.length, h.errs.slice(0, 1));
  check('B1 ... the screen shows the session in Foundations week 1, not "Loading…"', /Foundations, week 1 of/.test(await h.ev('$("view").innerText')), (await h.ev('$("view").innerText')).slice(0, 120));
  await h.browser.close();

  h = await go('grind', GRIND); await wait(h); const p = h.page;
  await p.evaluate(() => { window.__vib = 0; navigator.vibrate = () => { window.__vib++; return true; }; });
  // B2 + B3: a phone locked for 10 minutes in a 40/20 interval session: one cue on return, and only work seconds count as work
  await h.ev('ttApi.timerOpen({ fmt: "int", work: 40, rest: 20, rounds: 5, sets: 4, setRest: 60, st: [{ id: "sq", n: "Air squat", a: "" }] }, { warm: false, cool: false })');
  await p.clock.runFor(10500); const v0 = await p.evaluate(() => window.__vib);
  await p.clock.setSystemTime(new Date(T0 + 10500 + 600000)); await p.clock.runFor(250);
  const v1 = await p.evaluate(() => window.__vib);
  check('B2 back from a 10-minute lock: at most one beep and buzz, not one for every part passed', v1 - v0 <= 1, v1 - v0);
  // segments: 10 s ready, then 4 sets of (40 work, 20 rest) x 5 - last rest + 60 s set rest; work seconds in the first 610.75 s
  const want = (() => { let t = 10, w = 0; const end = 610.75; for (let s = 0; s < 4; s++) for (let r = 0; r < 5; r++) { w += Math.max(0, Math.min(t + 40, end) - Math.max(t, 0)) * (t < end ? 1 : 0); t += 40; t += r < 4 ? 20 : s < 3 ? 60 : 0; } return w; })();
  await click(h, '[data-tt=tend]'); let n0 = h.writes.length; await click(h, '[data-tt=gsave]'); await saved(h, n0);
  const wm = +((h.writes.slice(n0).join(' ').match(/wm\\?":(\d+)/) || [])[1]);
  check('B3 the saved work minutes count only the work parts passed while locked', Math.abs(wm - Math.round(want / 60)) <= 1, { wm, want: Math.round(want / 60) });
  // B4: the clock goes back an hour during an AMRAP: the timer does not add an hour
  await h.ev(amrap(600)); await p.clock.runFor(20000);
  await p.clock.setSystemTime(new Date((await h.ev('Date.now()')) - 3600000)); await p.clock.runFor(500);
  const big = await tx(h, '#tttimer [data-big]');
  check('B4 the clock set back 1 hour: the AMRAP still shows under 10 minutes left', /^\d:\d\d$/.test(big) && +big.split(':')[0] < 10, big);
  await click(h, '[data-tt=pause]'); await p.clock.fastForward(175 * 60000); await p.clock.runFor(5 * 60000); await click(h, '[data-tt=pause]'); await p.clock.runFor(2000);
  // B6 + B7: a 3-hour pause is not training time; bad AMRAP results are refused
  await click(h, '[data-tt=tend]'); await p.waitForTimeout(100);
  for (const [rr, rx] of [['-5', '0'], ['3', '150'], ['lots', '0']]) {
    await setv(h, 'tt-rr', rr); await setv(h, 'tt-rx', rx); n0 = h.writes.length; await click(h, '[data-tt=gsave]'); await p.waitForTimeout(500);
    check(`B7 AMRAP result ${rr} rounds + ${rx} reps is not saved, and the form stays`, h.writes.length === n0 && await h.ev('!!$("tt-rr")'), h.writes.slice(n0).join(' ').slice(0, 160));
  }
  await setv(h, 'tt-rr', '3'); await setv(h, 'tt-rx', '12'); n0 = h.writes.length; await click(h, '[data-tt=gsave]'); await saved(h, n0);
  const am = h.writes.slice(n0).join(' ');
  check('B7 3 rounds + 12 reps is saved as typed', /rounds\\?":3/.test(am) && /reps\\?":12/.test(am), am.slice(0, 300));
  const mins = +((am.match(/Conditioning\\?",(\d+)/) || [])[1]);
  check('B6 a 3-hour pause is not counted: the row has the minutes the timer ran (1), not 180', mins >= 1 && mins <= 2, mins);
  // B8: benchmark time 0:01 for 2 km is refused
  await h.ev('ttApi.timerOpen({ fmt: "ft", cap: 1800, id: "bench:row2k", st: [{ id: "row", n: "Row", a: "one go", amt: "" }] }, { bench: "row2k", warm: false, cool: false })');
  await p.clock.runFor(12000); await click(h, '[data-tt=tend]'); await setv(h, 'tt-bt', '0:01'); n0 = h.writes.length; await click(h, '[data-tt=gsave]'); await p.waitForTimeout(500);
  check('B8 a 2 km benchmark of 0:01 is not saved', h.writes.length === n0, h.writes.slice(n0).join(' ').slice(0, 160));
  await click(h, '[data-tt=gdrop]');
  // B9: Log a class: "1:30" is 90 minutes; "-3" rounds is refused
  await click(h, '[data-tt=gclass]'); await setv(h, 'tt-cm', '1:30'); await setv(h, 'tt-cr', '-3'); n0 = h.writes.length; await click(h, '[data-tt=csave]'); await p.waitForTimeout(600);
  check('B9 a class with -3 rounds is not saved', h.writes.length === n0, h.writes.slice(n0).join(' ').slice(0, 200));
  await setv(h, 'tt-cr', ''); n0 = h.writes.length; await click(h, '[data-tt=csave]'); await saved(h, n0);
  check('B9 a class of "1:30" is saved as 90 minutes, not 130', /Conditioning\\?",90,/.test(h.writes.slice(n0).join(' ')), h.writes.slice(n0).join(' ').slice(0, 200));
  check('Conditioning: no page errors', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();

  // B5 + B10: the app closes mid-timer; reopened, the timer goes on with the time away counted; a session saved after midnight keeps its day
  h = await go('grind', GRIND, { now: '2026-12-21T23:50:00' }); await wait(h);
  await h.ev(amrap(1200)); await h.page.clock.runFor(70000);
  await h.page.reload(); await h.page.waitForTimeout(1500); await h.page.clock.runFor(30000);
  const back = await h.ev('!!$("tttimer") && !$("tttimer").hidden && $("tttimer").dataset.k');
  const left = await tx(h, '#tttimer [data-big]');
  check('B5 after a reload the AMRAP timer is open again', back === 'amrap', back);
  check('B5 ... and its clock counts the time away (about 1:30 gone of 20:00)', /^18:[2-3]\d$/.test(left), left);
  await h.page.clock.runFor(20 * 60000); await setv(h, 'tt-rr', '4'); const n1 = h.writes.length; await click(h, '[data-tt=gsave]'); await saved(h, n1);
  check('B10 a session started at 23:51 and saved after midnight keeps the day it started', /"2026-12-21\\?",\\?"Conditioning/.test(h.writes.slice(n1).join(' ')), h.writes.slice(n1).join(' ').slice(0, 120));
  await h.page.reload(); await h.page.waitForTimeout(1200);
  check('B5 a saved session does not open again after a reload', !(await h.ev('!!$("tttimer") && !$("tttimer").hidden')));
  check('reload: no page errors', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();
  // B11: a kept timer this version cannot draw (an older shape) is dropped, never a blank overlay on every open
  h = await go('grind', GRIND, { ls: { 'gl.ttT': { s: { fmt: 'ft', st: [] }, o: { bench: 'gone' }, sg: [{ k: 'ft', t: 60 }], i: 1, res: { cap: true }, t0: T0 - 60000, last: T0 } } }); await wait(h);
  check('B11 a damaged kept timer: no overlay, the Conditioning screen works, the key is gone', !(await h.ev('!!$("tttimer") && !$("tttimer").hidden')) && /Grind:/.test(await h.ev('$("view").innerText')) && (await h.ev('localStorage.getItem("gl.ttT")')) === null, h.errs.slice(0, 1));
  await h.browser.close();
  // B12: a run timer that ended while the app was closed says the time, so the run can still be logged
  h = await go('iron', IRON); await wait(h);
  await h.ev('ttApi.timerOpen({ fmt: "ft", cap: 120, st: [{ id: "run", n: "Easy run", a: "2 min" }] }, { warm: false, cool: false, run: "Easy" })'); await h.page.clock.runFor(3000);
  await h.page.clock.setSystemTime(new Date((await h.ev('Date.now()')) + 600000)); await h.page.reload(); await h.page.waitForTimeout(1500);
  check('B12 a run timer that ended while closed shows its time to log', /Run: 2:00/.test(await h.ev('$("banner").innerText')), await h.ev('$("banner").innerText'));
  await h.browser.close();

  // ---------- Hybrid ----------
  h = await go('iron', IRON); await wait(h);
  const ironSave = async (f) => { await click(h, '[data-tt=iedit]'); await h.page.waitForTimeout(200); await f(); await click(h, '[data-tt=isave]'); await h.page.waitForTimeout(300); return h.ev('JSON.stringify(settings.ttIron)'); };
  let ir = await ironSave(() => setv(h, 'tt-rd', '2026-01-05'));
  check('H1 a race date in the past is not saved', /"d":"2027-02-01"/.test(ir), ir);
  await h.ev('settings.ttIron.set = 1; render()'); await h.page.waitForTimeout(200);
  ir = await ironSave(() => setv(h, 'tt-rd', '2099-06-01'));
  check('H1 a race date 70 years ahead is not saved', /"d":"2027-02-01"/.test(ir), ir);
  await h.ev('settings.ttIron.set = 1; render()'); await h.page.waitForTimeout(200);
  ir = await ironSave(() => setv(h, 'tt-il', '-30'));
  check('H4 a longest run of "-30" minutes is not saved', !/"longest":-30/.test(ir), ir);
  await h.ev('settings.ttIron.set = 1; render()'); await h.page.waitForTimeout(200);
  ir = await ironSave(async () => { await setv(h, 'tt-pk', '5'); await setv(h, 'tt-ps', '0:30'); });
  check('H5 a recent 5 km in 0:30 is not saved', /"s":1500/.test(ir), ir);
  await h.ev('settings.ttIron.set = 1; render()'); await h.page.waitForTimeout(200);
  ir = await ironSave(() => setv(h, 'tt-rd', '2027-03-14'));
  check('H1 a race date 12 weeks ahead is saved', /"d":"2027-03-14"/.test(ir) && /"set":1/.test(ir), ir);
  const runTry = async (km, t, kind = 'Time trial', saves) => { await click(h, '[data-tt=rlog]'); await h.page.waitForTimeout(150); await setv(h, 'tt-rk', km); await setv(h, 'tt-rt', t);
    await h.page.evaluate(k => document.querySelector(`[data-tt-ch=rkind] [data-v="${k}"]`).click(), kind); const n = h.writes.length; await click(h, '[data-tt=rsave]'); await (saves ? saved(h, n) : h.page.waitForTimeout(700)); return h.writes.slice(n).join(' '); };
  check('H2 5 km in 0:01 is not saved (a pace of 0:00 per km)', !(await runTry('5', '0:01')), '');
  check('H2 a time of "1:2:3:4" is not saved', !(await runTry('5', '1:2:3:4')), '');
  check('H2 a time typed "25.30" is not saved as 25.3 minutes', !(await runTry('5', '25.30', 'Easy')), '');
  check('H2 a distance of "I ran about 5k, maybe 6" is not saved as 5.6 km', !(await runTry('I ran about 5k, maybe 6', '30:00', 'Easy')), '');
  check('H2 ... and the form says what to type', /distance in km/.test(await tx(h, '#tt-rmsg')), await tx(h, '#tt-rmsg'));
  const ok = await runTry('5,5', '27:30', 'Easy', true);
  check('H2 "5,5" km in 27:30 is saved as 5.5 km', /km\\?":5.5,/.test(ok), ok.slice(0, 260));
  check('H2 the prediction is not 0:02 after the refused runs', (await h.ev('Math.round((ttApi.predict() || {}).s)')) > 1500, await h.ev('Math.round((ttApi.predict() || {}).s)'));
  check('Hybrid: no page errors', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();
  // H3: the race was in June: no prediction for it, and the card offers the next race
  h = await go('iron', Object.assign({}, IRON, { race: { dist: '10k', d: '2026-06-01', goal: 0 } })); await wait(h);
  const v = await h.ev('$("view").innerText');
  check('H3 a race that is over gets no race prediction', !/Race prediction/.test(v) && (await h.ev('ttApi.predict()')) === null, v.slice(-300));
  check('H3 ... and a card says it is done and offers the next race', /Your 10 km on Mon 1 Jun is done/.test(v) && await h.ev('!!document.querySelector(".tt-next [data-tt=iedit]")'), v.slice(-300));
  await h.browser.close();

  // ---------- Calisthenics ----------
  h = await go('body', BODY); await wait(h); await h.page.waitForTimeout(400);
  const bset = async (val, kg = '') => { await setv(h, 'tt-v-pull', val); await setv(h, 'tt-k-pull', kg); await click(h, '[data-tt=bset][data-id=pull]'); await h.page.waitForTimeout(150); return h.ev('JSON.stringify((settings.ttBody.lg || {}).pull || [])'); };
  check('K1 "8,8,8" in the reps box is not saved as 8.88 reps', !/8\.88/.test(await bset('8,8,8')), await h.ev('JSON.stringify(settings.ttBody.lg || {})'));
  check('K1 added kg of "-20" is not saved', !/-20/.test(await bset('8', '-20')), await h.ev('JSON.stringify(settings.ttBody.lg || {})'));
  check('K1 8 reps with "10 kg" added is saved as 8 and 10', /\[8,10,/.test(await bset('8', '10 kg')), await h.ev('JSON.stringify(settings.ttBody.lg || {})'));
  await setv(h, 'tt-v-hs', '1:05'); await click(h, '[data-tt=bset][data-id=hs]'); await h.page.waitForTimeout(150);
  check('K1 a hold typed "1:05" is saved as 65 s', /\[65,/.test(await h.ev('JSON.stringify(settings.ttBody.lg.hs || [])')), await h.ev('JSON.stringify(settings.ttBody.lg.hs || [])'));
  await h.ev('settings.ttBody.lg = {}; settings.ttBody.st.pull.tnext = ""; settings.ttBody.st.pull.start = "2026-11-01"; render()'); await h.page.waitForTimeout(300);
  await setv(h, '[data-tt-test=pull]', '99999999'); await click(h, '[data-tt=tsave][data-id=pull]'); await h.page.waitForTimeout(200);
  check('K2 a test result of 99,999,999 reps is not saved', !(await h.ev('JSON.stringify((settings.ttBody.ts || {}).pull || [])')).includes('99999999'), await h.ev('JSON.stringify(settings.ttBody.ts || {})'));
  check('Calisthenics: no page errors', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();
  // ---------- no signal and double taps: each save is kept once on the phone and sent once when the signal is back ----------
  const dbl = (h, sel) => h.page.evaluate(s => { const b = document.querySelector(s); if (!b) return; b.click(); (document.querySelector(s) || b).click(); }, sel);
  const nrows = h => h.ev('(D.cardio || []).filter(r => r[0]).length'), kept = h => h.ev('(JSON.parse(localStorage.getItem("gl.cache")).cardio || []).filter(r => r[0]).length');
  const off = async h => { h.state.mode = 'offline'; await h.page.context().setOffline(true); };
  const on = async h => { await h.page.context().setOffline(false); h.state.mode = 'ok'; await h.page.evaluate(() => window.dispatchEvent(new Event('online'))); await h.page.waitForTimeout(4000); return h.writes.join(' ').match(/"range":"Cardio!A\d+:K\d+"/g) || []; };
  h = await go('grind', GRIND); await wait(h); await off(h); let c0 = await nrows(h);
  await click(h, '[data-tt=gclass]'); await setv(h, 'tt-cm', '45'); await dbl(h, '[data-tt=csave]'); await h.page.waitForTimeout(5500);
  check('N1 no signal, Save class tapped twice: one row, kept on the phone', (await nrows(h)) - c0 === 1 && (await kept(h)) - c0 === 1, [(await nrows(h)) - c0, (await kept(h)) - c0]);
  await h.ev('ttApi.timerOpen({ fmt: "int", work: 40, rest: 20, rounds: 2, sets: 1, st: [{ id: "sq", n: "Air squat", a: "" }] }, { warm: false, cool: false })'); await h.page.clock.runFor(45000);
  await click(h, '[data-tt=tend]'); await h.page.waitForTimeout(200); await dbl(h, '[data-tt=gsave]'); await h.page.waitForTimeout(5500);
  check('N1 no signal, Save after the timer tapped twice: one more row', (await nrows(h)) - c0 === 2 && (await kept(h)) - c0 === 2, (await nrows(h)) - c0);
  let sent = await on(h); check('N1 signal back: each of the two rows is sent once, to its own sheet row', sent.length === 2 && new Set(sent).size === 2 && !h.errs.length, [sent, h.errs.slice(0, 1)]);
  await h.browser.close();
  h = await go('iron', IRON); await wait(h); await off(h); c0 = await nrows(h);
  await click(h, '[data-tt=rlog]'); await h.page.waitForTimeout(150); await setv(h, 'tt-rk', '5'); await setv(h, 'tt-rt', '30:00'); await dbl(h, '[data-tt=rsave]'); await h.page.waitForTimeout(5500);
  check('N2 no signal, Save run tapped twice: one run, kept on the phone', (await nrows(h)) - c0 === 1 && (await kept(h)) - c0 === 1, (await nrows(h)) - c0);
  await click(h, '[data-tt=iedit]'); await h.page.waitForTimeout(200); await setv(h, 'tt-rd', '2027-03-14'); await dbl(h, '[data-tt=isave]'); await h.page.waitForTimeout(500);
  check('N2 no signal, Save race tapped twice: the date is saved, no error', (await h.ev('settings.ttIron.race.d')) === '2027-03-14' && !h.errs.length, h.errs.slice(0, 1));
  sent = await on(h); check('N2 signal back: the run is sent once', sent.length === 1 && !h.errs.length, sent);
  await h.browser.close();
  h = await go('body', BODY); await wait(h); await h.page.waitForTimeout(400); await off(h);
  await setv(h, 'tt-v-pull', '8'); await dbl(h, '[data-tt=bset][data-id=pull]'); await h.page.waitForTimeout(300);
  const ks = JSON.parse(await h.ev('JSON.stringify((settings.ttBody.lg || {}).pull || [])'));
  check('N3 no signal, Log set tapped twice: one set of 8, no error', ks.length === 1 && ks[0].s.length === 1 && ks[0].s[0][0] === 8 && !h.errs.length, ks);
  await h.browser.close();
})();
