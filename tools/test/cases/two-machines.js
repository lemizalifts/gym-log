// One exercise on two machines in one gym (Kyle 22 Dec): each day opens on its own machine, and the coach, "Last time", the load box
// and the history sheet use that machine only. In another gym the home numbers stay apart and come back when the trip ends.
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
const until = async (f, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const L = 'Converging chest press machine', J = JSON.stringify, HOME = { id: 'g1', name: 'Home Gym', pts: [], has: {}, swaps: {} };
(async () => {
  const D = JSON.parse(J(require('../seed.json'))), ix = {};
  const at = (w, d) => ix[w + d] ??= D.log.findIndex(l => l[0] === String(w) && l[1] === d && l[2].startsWith(d === 'D4' ? L : 'Incline press machine'));
  const put = (w, d, vr, load, last) => { const l = D.log[at(w, d)]; while (l.length < 48) l.push(''); l[2] = l[26] = L; l[6] = last || ''; l[7] = load ? String(load) : ''; l[45] = vr;
    [10, 9, 8, 8].forEach((r, k) => { l[8 + 2 * k] = load ? String(r) : ''; l[9 + 2 * k] = load ? '1' : ''; }); };
  put(1, 'D2', 'Press A', 80); put(1, 'D4', 'Press B', 50);
  put(2, 'D2', '', 0, '80 kg x 10, 9, 8, 8'); put(2, 'D4', '', 0, '50 kg x 10, 9, 8, 8'); put(3, 'D4', '', 0); put(4, 'D4', '', 0);
  D.mach = D.mach.filter(m => !m[0].startsWith(L)); D.mach.push([L, '1', '', '2.5', '0', '', '', '', 'each', 'kg', 'plate', '', 'Machine First press · Seat 7']);
  for (const n of ['Press A', 'Press B', 'Press C']) D.mach.push([L + ' @ ' + n, '1', '', '2.5', '0', '', '', '', 'each', 'kg', 'plate', 'Home Gym']);
  const S = F.make(D); let store = { gyms: [HOME], gymMain: 'g1' };
  const start = async now => { const h = await open({ now, hash: '#train', token: true, google: S.handler, settings: store }); await until(() => S.reads.some(r => r.includes('Log!A5'))); await h.page.waitForTimeout(700); return h; };
  const see = async (h, w, d, vr) => JSON.parse(await h.ev(`(() => { const x = rows.find(x => x.week === ${w} && x.day === "${d}" && x.plain === ${J(L)}); ${vr === undefined ? '' : `card(x, rows.indexOf(x)); x.vr = ${J(vr)};`} const t = document.createElement("div"); t.innerHTML = card(x, rows.indexOf(x)); const c = coach(x);
    return JSON.stringify({ i: rows.indexOf(x), vr: x.vr || "", last: t.querySelector(".last").textContent, load: c.none ? null : c.load, box: t.querySelector("[data-a=load]").value, line: t.querySelector(".mach").textContent + " | " + t.querySelector("[data-a=variant]").selectedOptions[0].textContent, picks: t.querySelectorAll("[data-a=variant]").length }); })()`));

  let h = await start('2026-12-24T09:00:00'), a = await see(h, 2, 'D2'), b = await see(h, 2, 'D4');
  check('day 2 opens on press A with its numbers', a.vr === 'Press A' && a.load > 75 && /80 kg/.test(a.last), J(a));
  check('day 4 opens on press B with its numbers', b.vr === 'Press B' && b.load < 60 && +b.box < 60 && /50 kg/.test(b.last), J(b));
  a = await see(h, 2, 'D4', 'Press A'); check('press A picked on day 4: its own last time and target', a.load > 75 && /80 kg/.test(a.last), J(a));
  a = await see(h, 2, 'D4', 'Press C'); check('a machine never used: no target and an empty load box', a.load === null && a.box === '' && /No previous session/.test(a.last), J(a));
  a = await see(h, 2, 'D4', ''); check('the first machine is listed by the brand in its setup', /\| First press/.test(a.line) && /Seat 7/.test(a.line), a.line);
  check('one machine list on the card', a.picks === 1);
  await see(h, 2, 'D4', 'Press B');
  await h.ev(`openHistory(rows[${b.i}]); 1`); await h.page.waitForTimeout(200);
  const hist = () => h.page.evaluate(() => document.querySelector('#history .sheetbody').innerText);
  let t = await hist(); check('history shows press B only', /50 × 10/.test(t) && !/80 × 10/.test(t), t.slice(0, 200));
  await h.page.click('#history [data-histm="Press A"]'); await h.page.waitForTimeout(200);
  t = await hist(); check('a tap shows press A', /80 × 10/.test(t) && !/50 × 10/.test(t), t.slice(0, 200)); await h.ev('document.getElementById("history").classList.remove("on"); 1');

  await h.ev(`(() => { const x = rows[${b.i}]; curEx = slideIx(dayRows(2, "D4"), x); week = 2; day = "D4"; render(); })(); 1`); await h.page.selectOption(`.card[data-i="${b.i}"] [data-a=variant]`, ''); await h.page.waitForTimeout(300);
  await h.ev('digest(); 1'); a = await see(h, 2, 'D4'); check('the first machine picked by hand stays picked after a sync', a.vr === '', J(a)); await h.ev('ls.del ? ls.del("gl.machpick") : localStorage.removeItem("gl.machpick"); for (const x of rows) x._vdef = null; 1');

  t = JSON.parse(await h.ev(`(() => { const x = rows[${b.i}], at = v => isTA({ ...x, vr: v }), o = [at("Press A"), at("Press B")]; saveMach(${J(L + ' @ Press A')}, { 10: "plate,ta" }); return JSON.stringify([...o, at("Press A"), at("Press B"), at("")]); })()`));
  check('a torque arm belongs to one machine', J(t) === '[false,false,true,false,false]', J(t));

  // a trip: the lift has no machine at that gym yet
  await h.ev('(() => { const g = { id: "g2", name: "Trip Gym", pts: [], has: {}, swaps: {} }; settings.gyms.push(g); setGymToday(g, "2027-01-03"); render(); })(); 1'); await h.page.waitForTimeout(300);
  b = await see(h, 2, 'D4'); check('in another gym: no home target', b.vr === 'Trip Gym' && b.load === null && b.box === '', J(b));
  check('looking at the card writes no machine', !S.tabs.Machines.rows.some(v => v && v[0] === L + ' @ Trip Gym'));
  await h.ev(`render(); 1`); for (const [k, r] of [[0, 10], [1, 9]]) { await logSet(h, b.i, k, r, 1, 35); await h.page.waitForTimeout(1300); } await until(async () => !(await h.ev('queue.length'))); await h.page.waitForTimeout(500);
  const l = S.get('Log', at(2, 'D4') + 5), m = S.tabs.Machines.rows.filter(v => v && v[0] === L + ' @ Trip Gym');
  check('the sets are saved on that gym\'s machine, one Machines row', l[45] === 'Trip Gym' && l[7] === '35' && m.length === 1 && m[0][11] === 'Trip Gym', J([l[7], l[45], m]));
  store = JSON.parse(await h.ev('JSON.stringify(settings)')); let errs = h.errs; await h.browser.close();
  h = await start('2026-12-31T09:00:00'); b = await see(h, 3, 'D4'); check('next session there: that gym\'s machine and sets', b.vr === 'Trip Gym' && /35/.test(b.last), J(b)); errs = errs.concat(h.errs); await h.browser.close();
  h = await start('2027-01-07T09:00:00'); b = await see(h, 4, 'D4'); check('home again: press B and its 50 kg', b.vr === 'Press B' && /50 kg/.test(b.last) && b.load > 45, J(b));
  errs = errs.concat(h.errs); check('no page errors', !errs.length, errs.slice(0, 2).join(' | ')); await h.browser.close();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
