// Calisthenics: the ladder after a break (Rulebook P12, T4, T5). Passes from before a break of 14 days do not count, 28 and 84 days off take one and two steps off, and no all-out test comes in the first 2 weeks back.
const { open, check, pass } = require('../lib.js');
const NOW = '2026-12-29T09:00:00', ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10);
const ses = (n, v = 12, i = 4) => ({ d: ago(n), i, s: [1, 2, 3].map(() => [v, '', '2', '', '']) });
(async () => {
  const h = await open({ fast: true, now: NOW, hash: '#train', token: true, settings: { styles: ['pump', 'body'], trMode: 'body', age: '30' }, google: (route, u) => u.searchParams.getAll('ranges').some(r => /^'App settings'!A2/.test(r)) ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[{"values":[]},{"values":[]}]}' }) : route.abort() }); await h.ev('ttLoad().then(() => 1)'); await h.ev('setTab = true');
  const at = async (lg, st = {}, x = {}) => { await h.page.clock.setFixedTime(new Date(NOW)); await h.ev(`(() => { settings.ttBody = { set: 1, skills: ["push"], eq: [], st: { push: Object.assign({ i: 4, since: "${ago(300)}", start: "${ago(300)}", own: 3 }, ${JSON.stringify(st)}) }, lg: { push: ${JSON.stringify(lg)} }, ts: ${JSON.stringify(x.ts || {})} }; render(); })()`); return see(); };
  const see = async () => { await h.ev('render()'); await h.page.waitForTimeout(200); return h.ev(`(() => { render(); const s = settings.ttBody.st.push, t = $("view").textContent; return { i: s.i, own: s.own, test: /test day/.test(t), passed: (t.match(/(\\d)\\/2 sessions passed/) || [])[1], n: settings.ttBody.lg.push.length }; })()`); };
  const later = async days => { await h.page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 29 + days, 9))); return see(); };

  let p = await at([ses(124), ses(120)]);
  check('120 days off after 2 passed sessions: two steps down, not one up', p.i === 2, p);
  check('120 days off: no all-out test', !p.test && p.passed === '0', p);
  check('120 days off: the logged sessions stay', p.n === 2, p);
  p = await later(1); check('the next day: no second move', p.i === 2, p);
  p = await later(40); check('40 days later and still no session: no more steps down', p.i === 2, p);
  p = await at([ses(124), ses(120), ses(-30)]);
  check('120 days off and one row with a future date: still two steps down', p.i === 2, p);
  p = await at([ses(44), ses(40)]);
  check('40 days off: one step down, no test', p.i === 3 && !p.test, p);
  p = await later(50); check('the same break reaches 90 days: the second step', p.i === 2, p);
  for (const [n, want] of [[27, 4], [28, 3], [83, 3], [84, 2]]) { p = await at([ses(n + 4), ses(n)], { ev: ago(n) }); check(`${n} days off: step ${want}`, p.i === want, p); }
  for (const [n, want] of [[13, 5], [14, 4]]) { p = await at([ses(n + 2), ses(n)]); check(`2 passes, then ${n} days off: step ${want}`, p.i === want, p); }
  p = await at([ses(24), ses(20)]);
  check('20 days off after 2 passed sessions: the step stays, the old passes do not count, no test', p.i === 4 && p.passed === '0' && !p.test, p);
  p = await at([ses(24), ses(20), ses(1)]);
  check('20 days off, then one session: it is the first of the two', p.i === 4 && p.passed === '1' && !p.test, p);
  p = await at([ses(120, 12, 0)], { i: 0, own: -1 });
  check('120 days off on the first step: it stays there', p.i === 0, p);
  p = await at([ses(120)], { i: 1, own: 0 });
  check('120 days off on the second step: down to the first', p.i === 0, p);
  p = await at([ses(140), ses(120)], { since: ago(2) });
  check('CONTROL the person set another step 2 days ago: that choice stays', p.i === 4 && !p.test, p);

  p = await at([ses(124), ses(120), ses(13), ses(9), ses(5)], { since: ago(13) });
  check('13 days back: still no all-out test', !p.test, p);
  p = await at([ses(124), ses(120), ses(15, 8), ses(9, 8), ses(5, 8)], { since: ago(15) });
  check('CONTROL 15 days back: the test is due again', p.test, p);
  p = await at([ses(5), ses(1)]);
  check('CONTROL no break, 2 passed sessions: one step up', p.i === 5, p);
  p = await at([ses(13), ses(11)]);
  check('CONTROL 11 days off: the 2 passes still count', p.i === 5, p);
  p = await at([]);
  check('CONTROL no session logged yet: the step stays and the test is due', p.i === 4 && p.test, p);
  // a second device that holds an old copy: a page left open for weeks (setTab is true from its old read)
  const back = [ses(44), ses(40), ses(2)], st = JSON.stringify({ i: 4, since: ago(300), start: ago(300), own: 3 }), body = lg => ({ set: 1, skills: ['push'], eq: [], st: { push: JSON.parse(st) }, lg: { push: lg } });
  for (const [name, sheet, want] of [['the sheet has a session from 2 days ago: no step down, and that session stays', back, [4, 3]], ['the sheet has no newer session: one step down', back.slice(0, 2), [3, 2]], ['the sheet does not answer: the step waits, no test', null, [4, 2]]]) {
    let reads = 0, late = null; const g = await open({ fast: true, now: NOW, hash: '#train', token: true, ls: { 'gl.setT': { ttBody: 1000 }, 'gl.setSnap': { ttBody: JSON.stringify(body(back.slice(0, 2))) } }, settings: { styles: ['pump', 'body'], trMode: 'body', age: '30', ttBody: body(back.slice(0, 2)) }, google: (route, u) => {
      if (!u.searchParams.getAll('ranges').some(r => /^'App settings'!A2/.test(r)) || !sheet) return route.abort(); reads++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valueRanges: [{ values: [['ttBody', JSON.stringify(late || body(sheet)), late ? String(Date.UTC(2026, 11, 29 + 45)) : '2000']] }, { values: [] }] }) }); } });
    await g.ev('setTab = true'); await g.ev('ttLoad().then(() => 1)'); await g.page.waitForTimeout(1500);
    const r = await g.ev('[settings.ttBody.st.push.i, settings.ttBody.lg.push.length, /test day/.test($("view").textContent)]');
    check('second device, ' + name, r[0] === want[0] && r[1] === want[1] && !r[2] && (!sheet || reads > 0), [r, reads]);
    if (want[0] === 3) { late = await g.ev('settings.ttBody'); late.lg.push.push({ ...ses(-45), i: 3 }); await g.page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 29 + 50, 9))); await g.ev('render()'); await g.page.waitForTimeout(500);
      const z = await g.ev('[settings.ttBody.st.push.i, settings.ttBody.lg.push.length]'); check('second device, page still open 50 days later, a session on the other phone in between: read again, no second step down', z[0] === 3 && z[1] === 3, z); } await g.browser.close(); }
  // the Log tab counts as practice of the skill
  await h.ev('window.pu = rows.find(x => !x.arch); window.puWas = [pu.plain, pu.s, pu.week]; pu.plain = "Push-up"; pu.s = [{ ...pu.s[0], reps: "12", load: "" }]');
  const inLog = async n => { await h.page.clock.setFixedTime(new Date(NOW)); return h.ev(`(() => { const k = dailyIndexFor(today0()) - ${n}; pu.di = k; pu.at = ""; pu.week = 1; return dIndexOf(pu) === k; })()`); };
  check('(test setup) the Log row has its day', await inLog(9)); p = await at([ses(44), ses(40)]);
  check('40 days without the skill card, push-ups in the Log 9 days ago: no step down', p.i === 4, p);
  await inLog(33); p = await at([ses(44), ses(40)]); check('push-ups in the Log 33 days ago: one step down', p.i === 3, p);
  await inLog(28); p = await at([ses(94), ses(90)]); check('90 days without the card, push-ups in the Log until 28 days ago: one step down, not two', p.i === 3, p);
  await inLog(27); p = await at([ses(94), ses(90)]); check('push-ups in the Log until 27 days ago: no step down', p.i === 4, p);
  await inLog(-1); p = await at([ses(94), ses(90)]); check('sets done today on a row planned for tomorrow: no step down', p.i === 4, p);
  await inLog(35); await h.ev(`(pu.at = "${ago(1)}T12:00:00.000Z", 1)`); p = await at([ses(44), ses(40)]); check('sets done yesterday on a row planned weeks ago: no step down', p.i === 4 && await h.ev('dailyIndexFor(today0()) - dIndexOf(pu) >= 28'), [p, await h.ev('dailyIndexFor(today0()) - dIndexOf(pu)')]);
  await inLog(84); p = await at([ses(118), ses(114)], { i: 3, since: ago(86) }); check('one step came off on day 28, push-ups in the Log on day 30, back on day 114: one more step, two in all', p.i === 2, p);
  await inLog(15); await h.ev('pu.arch = 1'); p = await at([ses(44), ses(40)]); check('push-ups 15 days ago in the block before this one: no step down', p.i === 4, p); await h.ev('delete pu.arch');
  await h.ev('[pu.plain, pu.s] = puWas; delete pu.di; pu.week = puWas[2]');

  // every day for 60 days: the list keeps all of the last 2 weeks, so an old test beside it is not a break
  const daily = async (from, days, ts) => { await at([ses(from)], { i: 4 }, { ts: { push: ts } }); const seen = [];
    for (let n = 0; n < days; n++) { await h.page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 29 + n, 9))); const z = await see(); seen.push(z.test); if (z.test) await h.ev('(settings.ttBody.st.push.tnext = "", 1)');
      await h.ev(`(() => { const b = settings.ttBody, t = "${new Date(Date.UTC(2026, 11, 29)).toISOString().slice(0, 10)}"; const el = $("tt-v-push"); if (el) { el.value = "8"; document.querySelector('[data-tt="bset"][data-id="push"]').click(); } })()`); }
    return seen; };
  let seen = await daily(1, 40, [{ d: ago(1), i: 4, v: 12 }]);
  check('training the skill every day: the test comes 4 weeks after the last one', !seen.slice(0, 27).some(Boolean) && seen.slice(27, 30).some(Boolean), seen.map(Number).join(''));
  seen = await daily(20, 20, []);
  check('every day after a break of 20 days: no all-out test in the first 14 days', !seen.slice(0, 14).some(Boolean) && seen.slice(14).some(Boolean), seen.map(Number).join(''));

  { let sent; const typed = new Promise(z => { sent = z; }); const g = await open({ fast: true, now: NOW, hash: '#train', token: true, settings: { styles: ['pump', 'body'], trMode: 'body', age: '30', ttBody: body(back.slice(0, 2)) }, google: (route, u) => u.searchParams.getAll('ranges').some(r => /^'App settings'!A2/.test(r)) ? typed.then(() => route.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[{"values":[]},{"values":[]}]}' })) : route.abort() });
    await g.ev('setTab = true'); await g.ev('ttLoad().then(() => 1)'); await g.page.fill('#tt-v-push', '11'); sent(); await g.page.waitForTimeout(500); await pass(g, 4000); await g.page.waitForTimeout(200);
    const z = await g.ev('[$("tt-v-push") && $("tt-v-push").value, document.activeElement && document.activeElement.id]'); check('a number typed while the sheet is read stays, with the cursor', z[0] === '11' && z[1] === 'tt-v-push', z);
    await g.ev('(() => { document.activeElement.blur(); render(); })()'); const st1 = await g.ev('setStamp(), [settings.ttBody.st.push.i, ls.get("gl.setT", {}).ttBody < 2000000000]'); check('the step comes down at the next draw, and its stamp does not beat a session that another phone has not sent', st1[0] === 3 && st1[1], st1);
    await g.ev(`(settings.ttBody = ${JSON.stringify({ ...body(back.slice(0, 2)), skills: ['push', 'pull'], st: { push: JSON.parse(st), pull: { i: 2, since: ago(60), start: ago(60), own: 1, tnext: '2027-12-01' } }, lg: { push: back.slice(0, 2), pull: [ses(5, 30, 2), ses(1, 30, 2)] } })}, setStamp(), ls.set('gl.setT', { ...ls.get('gl.setT', {}), ttBody: 5 }), 1)`);
    const two = await g.ev('(() => { render(); setStamp(); const s = settings.ttBody.st; return [s.push.i, s.pull.i, ls.get("gl.setT", {}).ttBody > 2000000000]; })()'); check('one skill down for time off, one up from its sessions in the same draw: a normal stamp', two[0] === 3 && two[1] === 3 && two[2], two);
    await g.ev(`(settings.ttBody = ${JSON.stringify(body(back.slice(0, 2)))}, ls.set("gl.cview", { id: "x", name: "L" }), 1)`); await g.page.waitForTimeout(50);
    const cv = await g.ev('(() => { render(); return [!!CV(), settings.ttBody.st.push.i]; })()'); check("a coach who looks at a lifter's sheet: the coach's own step does not move", cv[0] && cv[1] === 4, cv); await g.browser.close(); }
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
