// Batch 6 (22 Dec 2026, Kyle's yeses on the 200-features page): logging, sharing and data, in extras.js.
// AF6 rest alert (service worker), AF11 one-hand mode, AF17 voice note per set, AF52 ask your log, AF57 history filter,
// AF106 gym passport, AF108 machine stars, AF154 own tags, AF160 event countdown, AF165 story pictures, AF172 week frame,
// AF177 belt size, AF184 unit per lift, AF185 odd numbers, AF189 tablet layout; 320 px, 820 px tablet and PC.
const { open, check } = require('../lib.js'); const fs = require('fs'), path = require('path'), vm = require('vm');
// weeks 1-3 logged: a warm-up (70%), the top set, a back-off (90%); one typo row (600) in week 2 of the first lift
const fill = (v, loads, sets) => { while (v.length < 47) v.push(''); v[7] = loads[1]; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = loads[k]; }); };
const mut = D => { let typo = false; D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && !/^Incline DB curl/.test(r[2])) { const L = 60 + w * 2.5; fill(r, [String(L * 0.7), String(L), String(L * 0.9)], [['8', '3'], ['6', '1'], ['8', '1']]); if (w === 2 && !typo && r[2] === 'Hack squat') { r[29 + 1] = '600'; typo = true; } } });
  D.tape[0] = ['0', '', 'Waist at navel', '84', '84', '84', '84']; };
const GYM = { gyms: [{ id: 'g1', name: 'Iron Works', pts: [], has: {}, swaps: {} }], gymMain: 'g1' };
const wait = (h, ms = 500) => h.page.waitForTimeout(ms);
(async () => {
  // ---------- AF6: the service worker shows the alert at the end time, and not after a cancel ----------
  { const src = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'sw.js'), 'utf8'), H = {}, shown = [];
    const self = { addEventListener: (t, f) => { (H[t] = H[t] || []).push(f); }, registration: { showNotification: (t, o) => { shown.push([t, o.body]); return Promise.resolve(); } }, clients: { matchAll: async () => [], openWindow: async () => {} }, skipWaiting() {} };
    vm.runInNewContext(src, { self, caches: {}, fetch: () => Promise.reject(), URL, location: { origin: 'x' }, Response, setTimeout, clearTimeout, Date, Promise, String, Request: function () {} });
    check('AF6 sw.js lists extras.js for offline use', /"\.\/extras\.js"/.test(src));
    const msg = d => H.message.forEach(f => f({ data: d, waitUntil: () => {} }));
    msg({ t: 'rest', at: Date.now() + 120, title: 'Rest over: 70 kg × 8 to 10', body: 'Bench press, set 3 of 4. RIR 1' }); await new Promise(r => setTimeout(r, 300));
    check('AF6 the worker shows the alert at the end time', shown.length === 1 && shown[0][0] === 'Rest over: 70 kg × 8 to 10' && shown[0][1] === 'Bench press, set 3 of 4. RIR 1', shown);
    msg({ t: 'rest', at: Date.now() + 150, body: 'x' }); msg({ t: 'rest', at: 0 }); await new Promise(r => setTimeout(r, 300));
    check('AF6 coming back to the app calls the alert off', shown.length === 1, shown.length);
    // the phone froze the worker for a minute: the timer runs only when the app opens (Kyle 24 Dec)
    { const real = Date.now; let ended = null; const at = real() + 100; H.message.forEach(f => f({ data: { t: 'rest', at, body: 'late' }, waitUntil: p => { ended = p; } })); Date.now = () => real() + 60000;
      const over = await Promise.race([ended.then(() => true), new Promise(r => setTimeout(() => r(false), 1000))]); Date.now = real; check('AF6 a rest that ended long ago shows no late alert', over && shown.length === 1, { over, n: shown.length }); } }

  let h = await open({ now: '2027-01-28T10:00:00', hash: '#train', mut, settings: Object.assign({ ex: { stars: 1, tagsOn: 1, tags: ['late coffee'] } }, GYM) }); await wait(h, 1200);
  check('extras.js loads the first time Train opens', await h.ev('!!exApi && !!document.getElementById("exCss")'));
  // AF6 page side: the text handed to the worker, the Me row, no row under 18
  const rb = await h.ev('(ls.set("gl.rest", { end: Date.now() + 60000, txt: "Set 3 next · Bench press · easy set: shorter rest" }), exApi.restBody())');
  check('AF6 the alert names the set and the lift', rb && rb.title === 'Rest over' && rb.body === 'Bench press, set 3', rb);
  await h.ev('(ls.del("gl.rest"), 1)');

  // ---------- AF184 / AF108 / AF17 / AF154 on the Train card (the day with the Romanian deadlift: no pin stack) ----------
  await h.ev('(() => { const y = rows.find(r => r.week === 7 && r.plain === "Romanian deadlift"); week = y.week; day = y.day; curEx = 0; render(); return 1; })()'); await wait(h, 500);
  const tr = await h.page.evaluate(() => ({ unit: document.querySelectorAll('.card .exunit').length, stars: document.querySelectorAll('.card .exstars').length, tags: !!document.querySelector('.extags') }));
  check('AF184 lifts with no plates set up offer kg or lb in Equipment', tr.unit > 0, tr);
  check('AF108 stars on the cards (switched on)', tr.stars > 0, tr);
  check('AF154 tag row on Train (switched on)', tr.tags, tr);
  check('AF184 a lift with logged sets keeps its unit (history keeps its meaning)', await h.page.evaluate(() => /can change only before the first logged set/.test(document.querySelector('.card .exunit').textContent)));
  await h.ev('(() => { const y = rows.find(r => r.week === 7 && r.plain === "Incline DB curl (45 deg)"); week = y.week; day = y.day; curEx = 0; render(); return 1; })()'); await wait(h, 500);
  const u = await h.page.evaluate(() => { const b = document.querySelector('.card .exunit [data-v=lb]'); const i = +b.closest('.card').dataset.i; b.click(); return i; }); await wait(h);
  const uc = await h.ev(`(() => { const x = rows[${u}], c = document.querySelector('.card[data-i="${u}"]'), ld = c.querySelector('[data-a=load]'); ld.value = '80'; ld.dispatchEvent(new Event('input', { bubbles: true })); return { unit: unitOf(mk(x)), lbl: c.querySelector('label[for^=ld]')?.textContent, conv: c.querySelector('[data-exconv]')?.textContent }; })()`);
  check('AF184 lb for one lift: saved per machine, label says lb, kg shown under the load', uc.unit === 'lb' && /^(Load lb|Lb per dumbbell)$/.test(uc.lbl) && uc.conv === '= 36.3 kg in your usual unit', uc);
  const uk = await h.ev(`(settings.units = { w: "lb" }, dayRows(week, day).forEach(x => machOf(mk(x)).unit || saveMach(mk(x), { 9: "kg" })), render(), document.querySelector('.card[data-i] [data-exconv="kg"]') ? "kg-shown" : "none")`);
  check('AF184 a machine set to kg shows lb under the load when your usual unit is lb', uk === 'kg-shown', uk);
  await h.ev('(settings.units = { w: "kg" }, render(), 1)');
  // stars: rate the second card 4, the swap list orders by stars
  await h.ev('(() => { const y = rows.find(r => r.week === 7 && r.plain === "Romanian deadlift"); week = y.week; day = y.day; curEx = 0; render(); return 1; })()'); await wait(h, 500);
  const st = await h.ev(`(() => { const c = [...document.querySelectorAll('.card[data-i]')][1], x = rows[+c.dataset.i], alt = (prog[x.plain] || {}).alt2; settings.ex.st = Object.assign({}, settings.ex.st, alt ? { [alt]: 5 } : {}); c.querySelector('.exstars [data-v="4"]').click();
    const c2 = document.querySelector('.card[data-i="' + c.dataset.i + '"]'); return { n: settings.ex.st[mk(x)], on: c2.querySelectorAll('.exstars .on').length, first: alt ? c2.querySelector('select[data-a=swap] option:nth-child(2)').value === alt : true }; })()`);
  check('AF108 a rating is kept per machine and drawn', st.n === 4 && st.on === 4, st);
  check('AF108 the swap list puts the best-rated first', st.first, st);
  // AF17: log a set, hold the set number, say (type) a note
  await h.page.evaluate(() => { const c = document.querySelector('.card[data-i]'), ld = c.querySelector('[data-a=load]'), s = c.querySelector('.set'), r = s.querySelector('[data-a=reps]'); if (ld) { ld.value = '60'; ld.dispatchEvent(new Event('input', { bubbles: true })); } r.value = '8'; r.dispatchEvent(new Event('input', { bubbles: true })); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector('[data-a=save]').click(); });
  await wait(h, 900); await h.ev('($("tSkip").click(), 1)');
  const nb = await h.page.$('.card[data-i] .set.saved .n'); await nb.scrollIntoViewIfNeeded(); await wait(h, 600); const bb = await nb.boundingBox();
  await h.page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await h.page.mouse.down(); await wait(h, 800); await h.page.mouse.up(); await wait(h, 400);
  const vo = await h.page.evaluate(() => ({ on: !!document.querySelector('#exvoice.on'), sets: document.querySelectorAll('#exvoice [data-xa=vnset]').length }));
  check('AF17 holding a saved set number opens the set note', vo.on && vo.sets >= 1, vo);
  await h.page.fill('#exvtext', 'left knee caved'); await h.page.click('#exvoice [data-xa=vnsave]'); await wait(h, 600);
  const vn = await h.ev('rows.find(r => r.week === 7 && r.plain === "Romanian deadlift").notes');
  check('AF17 the note is kept on that set in the note column', /Set 1: left knee caved/.test(vn) && (await h.ev('JSON.stringify(queue)')).includes('Set 1: left knee caved'), vn);
  check('AF17 a link opens it too (no hold needed)', /data-xa="vnote"/.test(await h.ev('card(rows.find(r => r.week === 7 && r.plain === "Romanian deadlift"), 0)')));
  // AF154: tag today's session
  await h.page.click('.extags [data-xa=tagday]'); await wait(h, 300);
  const tg = await h.ev('settings.ex.dt'); check('AF154 a tag goes on the session day', tg && Object.values(tg).some(v => v.includes('late coffee')), tg);

  // ---------- AF185 odd number: far from the usual load on this lift ----------
  const od = await h.ev(`(() => { const x = vrows().find(y => keyOf(y) === "Romanian deadlift" && y.week === 3); return exApi.odd(Object.assign({}, x, { week: 9 }), 675, " kg"); })()`);
  check('AF185 675 on a 67.5 lift asks "did you mean 67.5"', od && /Did you mean 67\.5 kg/.test(od.msg) && od.fix === '67.5', od);
  check('AF185 a normal load does not ask', (await h.ev(`exApi.odd(vrows().find(y => keyOf(y) === "Romanian deadlift" && y.week === 3), 70, " kg")`)) === null);
  const orows = await h.ev('exApi.oddRows().map(o => o.k + " " + o.o.w)'); check('AF185 the log check finds the 600 kg typo row', orows.some(t => /Hack squat 600/.test(t)), orows);

  // ---------- AF57 history filter ----------
  await h.ev(`(openHistory(vrows().find(y => keyOf(y) === "Romanian deadlift")), 1)`); await wait(h, 500);
  const hf = async (g, v) => { await h.page.click(`#history [data-xf=${g}] [data-v="${v}"]`); await wait(h, 150); return h.page.evaluate(() => ({ vis: [...document.querySelectorAll('#history .hsets>span:not(.exno)')].map(s => s.dataset.l + ':' + s.dataset.r), n: document.querySelector('#history [data-xf=n]').textContent })); };
  let f = await hf('l', 'top'); check('AF57 Top set: one set a session (4 sessions)', f.vis.length === 4 && f.vis.every(t => t.startsWith('top')), f);
  f = await hf('l', 'warm'); check('AF57 Warm-up: the lighter set before the top set', f.vis.length === 3 && f.vis.every(t => t.startsWith('warm')), f);
  f = await hf('l', 'back'); check('AF57 Back-off: the lighter set after the top set', f.vis.length === 3 && f.vis.every(t => t.startsWith('back')), f);
  f = await hf('r', '13-999'); check('AF57 rep range with no match says 0 sets', f.vis.length === 0 && /^0 sets/.test(f.n), f);
  await h.ev('($("history").classList.remove("on"), 1)');

  // ---------- AF52 ask your log ----------
  const A = q => h.ev(`exApi.ask(${JSON.stringify(q)})`);
  let a = await A('When did I last do RDL 67.5?'); check('AF52 "when did I last" names the day and the set', /Romanian deadlift at 67\.5 kg or more on .*30 Dec 2026.*67\.5 kg × 6/.test(a), a);
  a = await A('when did i last romanian deadlift 100'); check('AF52 a load never lifted says so and gives the heaviest', /^No logged Romanian deadlift set at 100 kg or more\. Your heaviest is 67\.5 kg × 6/.test(a), a);
  a = await A('best hack squat'); check('AF52 "best" finds the heaviest set', /^Heaviest Hack squat set: 600 kg/.test(a), a);
  a = await A('how many sessions in december'); check('AF52 counts sessions in a month', /^\d+ sessions logged in December\.$/.test(a), a);
  // a failed set (0 reps) at a heavier load is no best, no "last did" and no top set
  await h.ev(`(() => { const y = done0().pop(); window.__f = [y, y.s[2].reps, y.s[2].load]; y.s[2].reps = "0"; y.s[2].load = "90"; function done0() { return rows.filter(r => r.plain === "Romanian deadlift" && loggedSets(r)); } })()`);
  a = [await A('best romanian deadlift'), await A('when did i last romanian deadlift 85')];
  check('AF52 a failed set is no best and no "last did"', /67\.5 kg × 6/.test(a[0]) && !/× 0/.test(a.join()) && /^No logged/.test(a[1]), a);
  await h.ev('(__f[0].s[2].reps = __f[1], __f[0].s[2].load = __f[2], 1)');
  a = await A('hello'); check('AF52 no lift found: says how to ask', /^I could not find a lift/.test(a), a);

  // ---------- Me pages: tags, passport, events, belt, odd list ----------
  await h.page.evaluate(() => { location.hash = '#me/extra'; }); await wait(h, 700);
  await h.page.fill('#exTagN', 'body fat'); await h.page.click('[data-xa=tagadd]'); await wait(h, 200);
  check('AF154 body words are refused as tags', /training words/.test(await h.page.textContent('#exTagMsg')) && (await h.ev('settings.ex.tags.length')) === 1);
  await h.page.evaluate(() => { document.getElementById('exTagN').value = 'Early shift'; document.querySelector('[data-xa=tagadd]').click(); }); await wait(h, 300);
  check('AF154 a training word is added', (await h.ev('settings.ex.tags.join()')) === 'late coffee,early shift');
  const ts = await h.ev(`(settings.ex.dt = { "2026-12-18": ["late coffee"], "2026-12-25": ["late coffee"], "2027-01-01": ["late coffee"] }, exApi.tagStats())`);
  check('AF154 tagged days are compared with other days', ts[0].n === 3 && typeof ts[0].d === 'number', ts);
  await h.page.click('[data-xa=sw][data-k=one][data-v="1"]'); await wait(h, 500);
  const oh = await h.page.evaluate(() => { const t = document.getElementById('top').getBoundingClientRect(), tb = document.querySelector('.tabs').getBoundingClientRect(); return { on: document.documentElement.classList.contains('exone'), gap: Math.round(tb.top - t.bottom), lowThird: t.top > innerHeight * 0.5 }; });
  check('AF11 one-hand mode: the header with its buttons sits right above the tab bar', oh.on && Math.abs(oh.gap) <= 2 && oh.lowThird, oh);
  await h.page.click('[data-xa=sw][data-k=one][data-v="0"]'); await wait(h, 300);
  check('AF11 off: header back at the top', await h.page.evaluate(() => !document.documentElement.classList.contains('exone') && document.getElementById('top').getBoundingClientRect().top < 5));
  check('AF6 rest alert row explains it needs the installed app', /installed app|cannot show alerts/.test(await h.page.textContent('[data-k^="rest alert"]')));

  await h.page.evaluate(() => { location.hash = '#me/logq'; }); await wait(h, 700);
  const pp = await h.page.evaluate(() => ({ n: document.querySelectorAll('.exstamp').length, t: document.querySelector('.exstamp')?.innerText }));
  check('AF106 a stamp for the gym with logged sessions', pp.n === 1 && /Iron Works/i.test(pp.t) && /\b19 sessions/.test(pp.t), pp);
  await h.page.click('text=Add the city to a stamp'); await h.page.fill('[data-xc=g1]', 'Leeds'); await h.page.press('[data-xc=g1]', 'Tab'); await wait(h, 500);
  check('AF106 the city shows on the stamp', /Leeds/.test(await h.page.textContent('.exstamp')) && /1 gym in 1 city/.test(await h.page.textContent('[data-k^="gym passport"]')));
  const bt = await h.page.evaluate(() => [...document.querySelectorAll('.exbelt tr')].map(r => r.innerText.replace(/\s+/g, ' ')));
  check('AF177 belt sizes from an 84 cm waist (SBD M or L, Rogue L, ranges only)', bt.some(t => /SBD belt M or L/.test(t)) && bt.some(t => /Rogue Ohio belt L$/.test(t)), bt);
  check('AF177 the size nearest the middle is bold', await h.page.evaluate(() => document.querySelector('.exbelt tr:nth-child(2) b')?.textContent === 'M'));
  await h.page.fill('#exEvN', 'Holiday'); await h.page.fill('#exEvD', '2027-03-11'); await h.page.click('[data-xa=evadd]'); await wait(h, 400);
  check('AF160 an own date is kept', (await h.ev('JSON.stringify(settings.ex.ev)')) === '[{"n":"Holiday","d":"2027-03-11"}]');
  await h.ev('(settings.pl = { date: "2027-02-20", name: "Spring open", goal: {} }, render(), 1)'); await wait(h, 300);
  check('AF160 the meet is listed from Progress, not entered twice', /Spring open.*Set in Progress › SBD/s.test(await h.page.textContent('[data-k^="event countdown"]')));
  check('AF185 the odd-number list offers Keep for the typo row', await h.page.evaluate(() => [...document.querySelectorAll('[data-k^="odd numbers"] li')].some(l => /Hack squat.*600/.test(l.innerText) && l.querySelector('[data-xa=oddok]'))));
  await h.page.evaluate(() => { location.hash = '#plan'; }); await wait(h, 800);
  const ev = await h.page.evaluate(() => document.querySelector('.exev')?.innerText || '');
  check('AF160 Plan shows the next date with days and weeks left (the meet first)', /Spring open · 20 Feb 2027 · 23 days \(3 weeks 2 days\) to go\./.test(ev), ev);

  // ---------- AF165 / AF172 ----------
  await h.page.evaluate(() => { location.hash = '#train'; }); await wait(h, 600);
  await h.page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'exshare'; document.body.append(b); b.click(); b.remove(); }); await wait(h, 1500);
  const sizes = [];
  for (let t = 0; t < 6; t++) { await h.page.click(`#exshare [data-xa=tpl][data-v="${t}"]`); await wait(h, 400); sizes.push(await h.page.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.width + 'x' + i.height); i.src = document.getElementById('exStoryImg').src; }))); }
  check('AF165 six story looks, each 1080 x 1920', sizes.length === 6 && sizes.every(s => s === '1080x1920'), sizes);
  await h.page.click('#exshare [data-xa=tpl][data-v="4"]'); await wait(h, 300);
  check('AF165 the photo look asks for a photo', await h.page.evaluate(() => !document.getElementById('exPhBtn').hidden));
  const fr = await h.page.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.width + 'x' + i.height); i.src = document.getElementById('exFrameImg').src; }));
  check('AF172 the week frame is a 1080 x 1350 picture', fr === '1080x1350', fr);
  check('AF165 the share card and sticker buttons stay, More sits next to them', /data-act="shareSession">Share<\/button><button type="button" class="btn alt" data-act="sticker">Sticker<\/button><button type="button" class="btn alt" data-act="exshare">More/.test(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'app.js'), 'utf8')));
  check('no errors on the phone', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // ---------- AF189 tablet, 320 px, PC; under 18 ----------
  h = await open({ now: '2027-01-28T10:00:00', hash: '#train', mut, vp: [820, 1180] }); await wait(h, 1200);
  const tb = await h.page.evaluate(() => { const a = document.getElementById('exTab'), c = document.querySelector('.deck .card[data-i]'); if (!a) return null; const ra = a.getBoundingClientRect(), rc = c.getBoundingClientRect(); return { right: ra.left >= rc.right - 1, top: Math.abs(ra.top - rc.top) < 80, txt: a.innerText.slice(0, 60), w: Math.round(ra.width), ov: document.documentElement.scrollWidth > innerWidth }; });
  check('AF189 tablet 820 px: card left, its history right', tb && tb.right && tb.top && /History/.test(tb.txt) && !tb.ov, tb);
  await h.page.setViewportSize({ width: 390, height: 844 }); await wait(h, 400);
  check('AF189 phone: no history column', await h.page.evaluate(() => !document.documentElement.classList.contains('extab') && getComputedStyle(document.getElementById('exTab') || document.body).display !== 'block'));
  for (const r of ['#train', '#me/extra', '#me/logq']) { await h.page.setViewportSize({ width: 320, height: 640 }); await h.page.evaluate(x => { location.hash = x; }, r); await wait(h, 700);
    const ov = await h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(`320 px: ${r} has no sideways scroll`, ov <= 0, ov); }
  check('no errors on the tablet and at 320 px', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2027-01-28T10:00:00', hash: '#train', mut, vp: [1440, 900] }); await wait(h, 1200);
  check('PC 1440: the PC layout is kept (no tablet column)', await h.page.evaluate(() => document.documentElement.classList.contains('dsk') && !document.documentElement.classList.contains('extab')));
  await h.page.evaluate(() => { location.hash = '#me/logq'; }); await wait(h, 800);
  check('PC: Your log opens', await h.page.evaluate(() => !!document.querySelector('#exAskQ')));
  check('no errors on the PC', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2027-01-28T10:00:00', hash: '#me/extra', mut, settings: { ageOk: { band: 'u18', guardian: true, at: '2026-12-18' }, dob: '2011-05-01', age: 15 } }); await wait(h, 1200);
  const teen = await h.ev('u18()');
  if (teen) { check('under 18: no rest alert row', !(await h.page.$('[data-k^="rest alert"]')));
    await h.page.evaluate(() => { location.hash = '#me/logq'; }); await wait(h, 600); check('under 18: no belt size from tape', !(await h.page.$('.exbelt, [data-k^="belt size"]'))); }
  else check('under 18 seed works (u18() true)', false, await h.ev('[settings.age, settings.dob, ageNow()]'));
  await h.browser.close();

  // ---------- after the checker (22 Dec): AF17 a sheet read while the note window is open, AF185 the same question on each set, AF6 the question sits under the deck ----------
  h = await open({ now: '2027-01-28T10:00:00', hash: '#train', mut, settings: GYM }); await wait(h, 1200); await h.ev('Promise.all([exLoad(), cgLoad()]).then(() => 1)');
  // the card is drawn by hand here: with this seed the page itself shows "Session done"
  const sn = await h.ev(`(() => { const x = rows.find(r => r.week === 7 && r.plain === "Romanian deadlift"); x.s[0] = { ...x.s[0], reps: "8", rir: "2", load: "60" };
    const d = document.createElement("div"); d.innerHTML = card(x, rows.indexOf(x)); document.getElementById("view").append(d); d.querySelector("[data-xa=vnote]").click(); rows = rows.map(r => ({ ...r, s: r.s.map(z => ({ ...z })) }));
    document.querySelector("#exvtext").value = "left knee"; document.querySelector("[data-xa=vnsave]").click(); const y = rows.find(r => r.week === 7 && r.plain === "Romanian deadlift"); return { same: y === x, notes: y.notes }; })()`);
  check('AF17 a note typed while the app reads the sheet again is on the row that is used now', !sn.same && /Set 1: left knee/.test(sn.notes), sn);
  const oq = await h.ev(`(() => { const x = rows.find(r => r.week === 7 && r.plain === "Romanian deadlift"), y = Object.assign({}, x, { s: x.s.map(z => ({ ...z, reps: "", load: "" })) }), a = !!exApi.odd(y, 675, " kg"); y.s[0] = { reps: "8", rir: "2", load: "675" }; return [a, exApi.odd(y, 675, " kg"), !!exApi.odd(y, 700, " kg")]; })()`);
  check('AF185 one question for one load on one lift: after yes on set 1, sets 2 and 3 do not ask; another odd load does', oq[0] === true && oq[1] === null && oq[2] === true, oq);
  const up = await h.ev(`(() => { const bad = [], seen = {}; for (const x of rows.filter(r => r.week === 7 || r.week === 1)) { const d = document.createElement("div"); d.innerHTML = card(x, rows.indexOf(x)); const s = d.querySelector(".sh"); if (!s) continue;
    for (const q of [".shl", ".cg-rt", ".sgl", "[data-pt=ww]", ".linkbtn[data-cg=why]", ".sbo:not(.act)", ".srest"]) d.querySelectorAll(q).forEach(e => { seen[q] = 1; if (!(s.compareDocumentPosition(e) & 4)) bad.push(x.plain + " " + q); }); } return { bad: bad.slice(0, 5), seen: Object.keys(seen) }; })()`);
  check('Kyle 22 Dec: hold timer, retest, working weight, Glance and Why this weight? are under the sets on every card', !up.bad.length && up.seen.includes('.sgl') && up.seen.includes('.linkbtn[data-cg=why]'), up);
  await h.ev(`(() => { const x = rows.find(r => r.week === 8) || rows.find(r => r.week === 1); week = x.week; day = x.day; curEx = 0; rows.filter(r => r.week === week && r.day === day).forEach((r, i) => { r.s.forEach((z, k) => { z.reps = !i && !k ? "8" : ""; }); }); render(); return 1; })()`); await wait(h, 600);
  const rq = await h.page.evaluate(async () => { const top = () => Math.round(document.querySelector('#view .deck').getBoundingClientRect().top + scrollY), a = top(); Object.defineProperty(navigator, 'standalone', { get: () => true }); if (!navigator.serviceWorker) Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => ({}), getRegistration: async () => null, addEventListener() {}, ready: new Promise(() => {}) } });
    const N = function () {}; N.permission = 'default'; window.Notification = N; window.__ev('render()'); await new Promise(r => setTimeout(r, 300)); const q = document.querySelector('.exrestask'), dk = document.querySelector('#view .deck'); return { a, b: top(), shown: !!q, under: !!q && !!(dk.compareDocumentPosition(q) & 4) }; });
  check('AF6 the rest alert question is under the exercises and does not move them', rq.shown && rq.under && rq.a === rq.b, rq);
  const ip = await h.page.evaluate(async () => { const seen = {}, ask = async k => { window.__ev('render()'); await new Promise(r => setTimeout(r, 200)); seen[k] = !!document.querySelector('.exrestask'); };
    const set = (k, v) => Object.defineProperty(navigator, k, { configurable: true, get: () => v }), ua = navigator.userAgent, pf = navigator.platform;
    set('userAgent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)'); await ask('iphone'); set('userAgent', ua); set('platform', 'MacIntel'); set('maxTouchPoints', 5); await ask('ipad'); set('platform', pf); set('maxTouchPoints', 0); await ask('android');
    Notification.permission = 'granted'; window.__ev('ls.set("gl.exRest", true)'); const post = []; navigator.serviceWorker.controller = { postMessage: m => post.push(m) }; window.__ev('ls.set("gl.rest", { end: Date.now() + 60000, txt: "Set 2 next · Hack squat" }), $("timer").classList.add("on"), $("timer").classList.remove("go")'); set('userAgent', 'iPhone');
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); seen.iphoneSent = post.length; set('userAgent', ua); document.dispatchEvent(new Event('visibilitychange')); seen.androidSent = post.length; delete document.visibilityState; location.hash = '#me/extra'; await new Promise(r => setTimeout(r, 700)); seen.androidRow = !!document.querySelector('[data-k^="rest alert"]'); set('userAgent', 'iPhone'); window.__ev('render()'); await new Promise(r => setTimeout(r, 200)); seen.iphoneRow = !!document.querySelector('[data-k^="rest alert"]'); set('userAgent', ua); return seen; });
  check('AF6 iPhone and iPad: no question, no switch, no alert, also when it was on; Android keeps them', !ip.iphone && !ip.ipad && ip.android && ip.iphoneSent === 0 && ip.androidSent === 1 && ip.androidRow && !ip.iphoneRow, ip);
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
