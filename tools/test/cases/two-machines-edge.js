// One exercise on two machines, the awkward cases (22 Dec review): a trip where the set-up is tapped before set 1, a session done on
// another day, a gym typed as free text, the #quick link, a reload with no signal, two phones, a rename, and an earlier block.
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
const until = async (f, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const L = 'Converging chest press machine', J = JSON.stringify, gym = (id, name) => ({ id, name, pts: [], has: {}, swaps: {} });
const HOME = { gyms: [gym('g1', 'Home Gym')], gymMain: 'g1' }, TRIP = { gyms: [gym('g1', 'Home Gym'), gym('g2', 'Trip Gym')], gymMain: 'g1', gymAt: { id: 'g2', day: '2026-12-24', until: '2027-01-03' } };
const make = (o = {}) => {
  const D = JSON.parse(J(require('../seed.json'))), ix = {};
  const at = (w, d) => ix[w + d] ??= D.log.findIndex(l => l[0] === String(w) && l[1] === d && l[2].startsWith(d === 'D4' ? L : 'Incline press machine'));
  const put = (w, d, vr, load, last) => { const l = D.log[at(w, d)]; while (l.length < 48) l.push(''); l[2] = l[26] = L; l[6] = last || ''; l[7] = load ? String(load) : ''; l[45] = vr;
    [10, 9, 8, 8].forEach((r, k) => { l[8 + 2 * k] = load ? String(r) : ''; l[9 + 2 * k] = load ? '1' : ''; }); };
  put(1, 'D2', 'Press A', 80); put(1, 'D4', 'Press B', 50); put(2, 'D2', '', 0, '80 kg x 10, 9, 8, 8'); put(2, 'D4', '', 0, '50 kg x 10, 9, 8, 8'); put(4, 'D4', '', 0);
  D.mach = D.mach.filter(m => !m[0].startsWith(L)); D.mach.push([L, '1', '', '2.5', '0', '', '', '', 'each', 'kg', o.tags || 'plate', '', 'Machine First press']);
  for (const n of ['Press A', 'Press B']) D.mach.push([L + ' @ ' + n, '1', '', '2.5', '0', '', '', '', 'each', 'kg', 'plate', o.gym ?? 'Home Gym']);
  if (o.quick) D.log.forEach((l, i) => { if (l[0] === '2' && l[1] === 'D4' && i < at(2, 'D4')) { while (l.length < 48) l.push(''); l[7] = '20'; [0, 1, 2, 3, 4].forEach(k => { l[8 + 2 * k] = '10'; l[9 + 2 * k] = '1'; }); } });
  return { S: F.make(D), at };
};
const errs = [], start = async (S, now, store, hash = '#train') => { const h = await open({ now, hash, token: true, google: S.handler, settings: store }); await until(() => S.reads.some(r => r.includes('Log!A5'))); await h.page.waitForTimeout(800); return h; };
const stop = async h => { errs.push(...h.errs); await h.browser.close(); }, drain = async h => { await h.page.waitForTimeout(1200); await until(async () => !(await h.ev('queue.length'))); };
const go = async (h, w, d) => +(await h.ev(`(() => { const x = rows.find(x => x.week === ${w} && x.day === "${d}" && x.plain === ${J(L)}); week = ${w}; day = "${d}"; curEx = slideIx(dayRows(week, day), x); render(); return rows.indexOf(x); })()`));
const see = async (h, i) => JSON.parse(await h.ev(`(() => { const x = rows[${i}], t = document.createElement("div"); t.innerHTML = card(x, ${i}); const c = coach(x); return JSON.stringify({ vr: x.vr || "", load: c.none ? null : c.load, box: t.querySelector("[data-a=load]").value, last: t.querySelector(".last").textContent }); })()`));
const pick = (h, i, v) => h.page.selectOption(`.card[data-i="${i}"] [data-a=variant]`, v);
const all = {
  async trip() {
    const { S } = make({ tags: 'pin' }); let h = await start(S, '2026-12-24T09:00:00', TRIP), i = await go(h, 2, 'D4');
    await h.ev(`document.querySelector('.card[data-i="${i}"] [data-a=munit][data-v=kg]').click(); 1`); await h.page.waitForTimeout(400); await logSet(h, i, 0, 10, 1, 35); await drain(h); await stop(h);
    const m = S.tabs.Machines.rows.filter(v => v && v[0] === L + ' @ Trip Gym'); check('set-up tapped before set 1 on a trip: the machine still belongs to that gym', m.length === 1 && m[0][11] === 'Trip Gym' && m[0][9] === 'kg', J(m));
    h = await start(S, '2027-01-07T09:00:00', TRIP); const a = await see(h, await go(h, 4, 'D4')); check('and it does not open at home', a.vr === 'Press B', J(a)); await stop(h);
  },
  async otherDay() {
    const { S } = make(), h = await start(S, '2026-12-24T09:00:00', TRIP), i = await go(h, 2, 'D2'), a = await see(h, i);
    check('a session done on another day of a trip: no home target', a.vr === 'Trip Gym' && a.load === null && a.box === '', J(a));
    S.tabs.Machines.rows.push([L + ' @ Trip Gym', '1', '', '5', '', '', '', '', '', 'kg', 'plate', 'Trip Gym']); await logSet(h, i, 0, 10, 1, 35); await drain(h); await h.page.waitForTimeout(500);
    const m = S.tabs.Machines.rows.filter(v => v && v[0] === L + ' @ Trip Gym'); check('the other phone saved that machine first: one row, its settings kept', m.length === 1 && m[0][3] === '5', J(m)); await stop(h);
  },
  async freeText() {
    const { S } = make({ gym: 'PureGym' }), h = await start(S, '2026-12-24T09:00:00', HOME, '#plan');
    let r = JSON.parse(await h.ev(`(() => { const x = rows.find(x => x.week === 2 && x.day === "D4" && x.plain === ${J(L)}), p = prevDone(x); return JSON.stringify([x.vr, p && p.load]); })()`));
    check('the Plan reads the machine before the card is opened, also when its gym is free text', J(r) === '["Press B","50"]', J(r));
    const i = await go(h, 2, 'D4'); await h.ev('location.hash = "#train"; 1'); await h.page.waitForTimeout(500);
    await h.page.fill(`.card[data-i="${i}"] [data-a=load]`, '60'); await h.page.dispatchEvent(`.card[data-i="${i}"] [data-a=load]`, 'change'); await pick(h, i, 'Press A'); await h.page.waitForTimeout(300);
    let a = await see(h, i); check('a load typed for one machine does not stay for the next', +a.box > 75, J(a));
    r = await h.ev(`(() => { setTag(${J(L + ' @ Press B')}, "ta"); setTag(${J(L + ' @ Press B')}, "pin"); setTag(${J(L + ' @ Press B')}, "plate"); return tagsOf(${J(L + ' @ Press B')}).join(); })()`); check('plates off takes the torque arm off', r === 'pin', r);
    r = JSON.parse(await h.ev(`(() => { settings.lastBlock = { n: 1, tops: { ${J(L)}: "90 kg x 8" } }; const x = rows[${i}], o = [lastBlockOf(x), lastBlockOf({ ...x, vr: "" })]; const y = { ...x, vr: "", ex: "" }, z = rows.find(q => q.week === 1 && q.day === "D4" && q.plain === ${J(L)}), was = [z.vr, z.ex], b = rows.find(q => q.week === 1 && q.day === "D2" && q.plain === ${J(L)}), bw = b.vr;
      z.vr = ""; z.ex = "Tempo"; b.vr = ""; o.push(lastOf({ ...y, last: "50 kg x 10" })); [z.vr, z.ex] = was; b.vr = bw; return JSON.stringify(o); })()`));
    check('last block and "Last week": not from another machine, but kept for another execution', J(r) === '["","90 kg x 8","50 kg x 10"]', J(r));
    r = await h.ev(`(() => { const x = rows.find(x => x.week === 1 && x.day === "D4" && x.plain === ${J(L)}), was = rows; hrows = [{ ...x, vr: "Press A", week: -3, arch: 1, r: null }]; rows = rows.filter(y => y.plain !== ${J(L)} || !loggedSets(y)); const v = machDefault({ ...x, week: 2, s: [] }); rows = was; hrows = []; return v; })()`); check('a new block opens on the machine of the last block', r === 'Press A', r);
    r = await h.ev(`(() => { const b = document.createElement("button"); b.dataset.hist = ${J(L)}; document.body.append(b); b.click(); return document.querySelector("#history .sheetbody").innerText; })()`); check('history from Progress opens the machine used last', /50 × 10/.test(r) && !/80 × 10/.test(r), r.slice(0, 160));
    await h.ev(`renameLift(${J(L)}, "My press", libList().find(e => e.name === ${J(L)}).cred)`); await drain(h);
    r = S.tabs.Machines.rows.map(v => v && v[0]).filter(n => /^(My press|Converging chest)/.test(n)).sort(); check('a rename takes its machines along', J(r) === '["My press","My press @ Press A","My press @ Press B"]', J(r));
    r = JSON.parse(await h.ev(`(() => { const x = rows[${i}]; eqOpen.add(x.plain); x._vnew = true; const c = document.querySelector('.card[data-i="${i}"]'); c.outerHTML = card(x, ${i}); const b = document.querySelector('.card[data-i="${i}"] .vnew'); b.querySelector("[data-vn=name]").value = "Press :: X"; b.querySelector("[data-a=vsave]").click(); const v = x.vr, k = vrPart(D.log[x.r - 5][45], 0); return JSON.stringify([v, k]); })()`)); check('a "::" typed in a machine name does not cut the name in the sheet', r[0] === r[1] && !/::/.test(r[0]), J(r)); await stop(h);
  },
  // Kyle 24 Dec: machines saved with a gym typed by hand, before that gym had its name in the app. The day's gym mark tells where they stand.
  async typedGym() {
    const { S, at } = make({ gym: 'Trip place, old name' }), l = S.get('Log', at(1, 'D4') + 5), D4 = '2026-12-17'; S.set('Log', at(1, 'D4') + 5, 47, D4 + 'T15:43');
    const mark = h => h.ev(`(() => { const a = ls.get("gl.marks", {}) || {}; a["${D4}"] = { gym: "g2" }; ls.set("gl.marks", a); markMemo = null; for (const x of rows) if (x._vdef) { x.vr = ""; x._vdef = null; } render(); })(); 1`);
    let h = await start(S, '2026-12-24T09:00:00', TRIP); await mark(h); let a = await see(h, await go(h, 2, 'D4'));
    check('a gym name typed another way: back in that gym the machine used there opens', a.vr === 'Press B' && /50 kg/.test(a.last) && a.load > 45, J([a, l[45]]));
    a = JSON.parse(await h.ev(`JSON.stringify([rowGym(rows.find(x => x.week === 1 && x.day === "D4" && x.plain === ${J(L)})), rowGym(rows.find(x => x.week === 1 && x.day === "D2" && x.plain === ${J(L)}))])`));
    check('records count each set in the gym of its day', J(a) === '["g2","g1"]', J(a)); await stop(h);
    S.set('Log', at(1, 'D4') + 5, 47, '2026-12-18T00:20'); h = await start(S, '2026-12-24T09:00:00', TRIP); await mark(h); a = await see(h, await go(h, 2, 'D4'));
    check('a set after midnight belongs to the gym of that evening', a.vr === 'Press B', J(a)); await stop(h);
    h = await start(S, '2027-01-07T09:00:00', TRIP); await mark(h); a = await see(h, await go(h, 4, 'D4')); check('home again: that machine does not open', a.vr === 'Press A', J(a)); await stop(h);
  },
  async recordsGym() {
    const { S } = make({ gym: 'Trip Gym' }), h = await start(S, '2026-12-24T09:00:00', TRIP), n = JSON.parse(await h.ev(`JSON.stringify([rowGym(rows.find(x => x.week === 1 && x.vr === "Press A")), vrows().filter(y => loggedSets(y) && y.plain === ${J(L)} && rowGym(y) === "g2").length])`));
    check('the records of a gym hold the sets on the machines saved for it', J(n) === '["g2",2]', J(n)); await stop(h);
  },
  async quick() {
    const { S, at } = make({ quick: true }), h = await start(S, '2026-12-24T09:00:00', HOME, '#today'); await h.ev('location.hash = "#quick"; 1'); await h.page.waitForTimeout(1500); await drain(h);
    const l = S.get('Log', at(2, 'D4') + 5); check('the quick link logs on the machine of the day', l[7] === '52.5' && l[45] === 'Press B', J([l[7], l[45]]));
    S.mode = 'offline'; await h.page.reload().catch(() => 0); await h.page.waitForTimeout(1500); const v = await h.ev(`rows.find(x => x.week === 2 && x.day === "D4" && x.plain === ${J(L)}).vr`); check('a reload with no signal keeps the machine', v === 'Press B', v); await h.browser.close();
  },
  async phones() {
    const { S, at } = make(), a = await start(S, '2026-12-24T09:00:00', HOME), b = await start(S, '2026-12-24T09:00:00', HOME), i = await go(a, 2, 'D4'); await go(b, 2, 'D4');
    await pick(a, i, 'Press A'); await a.page.waitForTimeout(300); await logSet(a, i, 0, 10, 1, 80); await drain(a);
    await logSet(b, i, 1, 9, 1, 80); await drain(b); const l = S.get('Log', at(2, 'D4') + 5), z = await see(b, i);
    check('two phones: the machine picked on the first phone stays', l[45] === 'Press A' && l[8] === '10' && l[10] === '9' && z.vr === 'Press A', J([l[45], l[8], l[10], z])); await stop(a); await stop(b);
  } };
(async () => { for (const k of process.argv[2] ? [process.argv[2]] : Object.keys(all)) await all[k](); check('no page errors', !errs.length, errs.slice(0, 2).join(' | ')); process.exit(0); })().catch(e => { console.log('CRASH', e); process.exit(1); });
