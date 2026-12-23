/* Batch 4, coach and gym pack (coach-gym.js, loaded on first use):
   AF26 "Why this weight?" trace, AF20 retest day, AF97 gym notes and stars, AF98 home-gym builder,
   AF99 plate check for 12 weeks, AF103 entry pass kept on the phone only; 320 px and PC widths.
   SHOTS=<folder> saves screenshots there. */
const { open, check } = require("../lib.js"); const zlib = require("zlib"), path = require("path");
const SHOTS = process.env.SHOTS || "";
const shot = async (h, name) => { if (SHOTS) await h.page.screenshot({ path: path.join(SHOTS, name + ".png") }); };
const NAME = "Romanian deadlift";
// Romanian deadlift, 3 x 9 at RIR 2 in weeks 1-4 (60 -> 67.5 kg): week 5 is the first week a retest is due
const mut = D => { const L = { 1: 60, 2: 62.5, 3: 65, 4: 67.5 }; D.log.filter(r => r[26] === NAME && L[r[0]]).forEach(v => { while (v.length < 34) v.push(""); v[7] = String(L[v[0]]); [8, 10, 12].forEach(k => { v[k] = "9"; v[k + 1] = "2"; }); for (let k = 29; k < 32; k++) v[k] = String(L[v[0]]); }); };
const GYMS = { gyms: [{ id: "g1", name: "Iron Works", pts: [], has: {}, swaps: {} }, { id: "g2", name: "Hotel gym Lisbon", pts: [], has: {}, swaps: {} }], gymMain: "g1" };
const go = (o = {}) => open(Object.assign({ now: "2027-01-13T09:00:00", hash: "#train", settings: Object.assign({ gymSkip: "2099-01-01" }, GYMS, o.settings || {}), mut, dsf: 2, token: true, ls: { "gl.gymAsk": "2027-01-13", "gl.gymH": { x: 1 } } }, o.opt || {}));
const day5 = h => h.ev(`(week = 5, day = "D3", curEx = 0, render())`).then(() => h.page.waitForTimeout(700));
const noOverflow = h => h.page.evaluate(() => { const els = [...document.querySelectorAll("#cgsheet .sheetbody *, .card .coach, .card .cg-rt")].filter(e => e.offsetParent && e.getBoundingClientRect().left >= 0 && e.getBoundingClientRect().left < innerWidth); return els.filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName).slice(0, 5); });
function png() {   // a 42 x 42 checker image as a stand-in QR
  const w = 42, raw = Buffer.concat(Array.from({ length: w }, (_, y) => Buffer.from([0, ...Array.from({ length: w }, (_, x) => ((x / 6 | 0) + (y / 6 | 0)) % 2 ? 0 : 255)])));
  const ch = (t, d) => { const b = Buffer.alloc(4); b.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32 ? zlib.crc32(td) >>> 0 : 0); return Buffer.concat([b, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(w, 4); ih[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", ih), ch("IDAT", zlib.deflateSync(raw)), ch("IEND", Buffer.alloc(0))]);
}
(async () => {
  /* ---------- AF26 + AF20 on the phone ---------- */
  let h = await go(); await day5(h);
  const card = await h.ev(`(() => { const x = rows.find(r => r.week === 5 && r.day === "D3" && r.plain === ${JSON.stringify(NAME)}), c = coach(x); return { i: rows.indexOf(x), load: c.load, reps: c.reps, cv: document.querySelector('.card[data-i="' + rows.indexOf(x) + '"] .cv')?.textContent }; })()`);
  check("AF26: the coach's number is a button on the card, with a Why this weight? link", /70 kg × 9(, \d+)* · RIR 2/.test(card.cv || "") && await h.ev(`!!document.querySelector('.coach button.cv[data-cg=why]') && !!document.querySelector('.tools .linkbtn[data-cg=why]')`), card);
  await shot(h, "train-retest-offer-390");
  const rt = await h.ev(`document.querySelector(".card .cg-rt")?.textContent || ""`);
  check("AF20: the first main lift due offers a retest, opt-in (Turn on / No thanks)", /Retest day/.test(rt) && /set 3/.test(rt) && /next rep would not be clean/.test(rt) && await h.ev(`!!document.querySelector("[data-cg=rton]") && !!document.querySelector("[data-cg=rtno]")`), rt.slice(0, 120));
  check("AF20: only one retest offer in the session", await h.ev(`document.querySelectorAll(".cg-rt").length`) === 1);
  await h.page.evaluate(() => document.querySelector(".card .cv").click()); await h.page.waitForTimeout(600);
  const tr = await h.ev(`(() => { const s = document.querySelector("#cgsheet.on"); return s && { steps: s.querySelectorAll(".cg-steps > li").length, ans: s.querySelector("[data-cgans] b")?.textContent, txt: s.innerText }; })()`);
  check("AF26: the trace opens with numbered steps: last sets, strength, comparison, rounding, rule", tr && tr.steps >= 5 && /What you did last time/i.test(tr.txt) && /67.5 kg × 9 · 2 left/.test(tr.txt) && /steps of 2.5 kg/.test(tr.txt) && /Rule used/i.test(tr.txt), tr && tr.steps);
  check("AF26: plain words for new lifters (RIR explained) and the answer equals the card", tr && /reps in reserve/.test(tr.txt) && tr.ans === card.cv, tr && tr.ans);
  check("AF26: the coach's numbers are not changed", await h.ev(`(() => { const x = rows[${card.i}], c = coach(x); return c.load === ${card.load} && c.reps === ${card.reps}; })()`));
  await shot(h, "why-this-weight-390");
  await h.page.evaluate(() => document.querySelector("#cgsheet [data-cg=close]").click()); await h.page.waitForTimeout(400);
  const w0 = h.writes.length;
  await h.page.evaluate(() => document.querySelector("[data-cg=rton]").click()); await h.page.waitForTimeout(800);
  const st = await h.ev(`({ on: settings.cgRT, flag: rows[${card.i}].flag, txt: document.querySelector(".card .cg-rt")?.textContent || "" })`);
  check("AF20: Turn on marks set 3 as the test set (RT3 in the flag column) and says how", st.on === true && /\bRT3\b/.test(st.flag) && /Set 3 is your test set/.test(st.txt), st);
  check("AF20: the mark is written to the Log flag column", h.writes.slice(w0).some(b => /RT3/.test(b || "")), h.writes.length - w0);
  const sd = await h.ev(`(() => { const y = rows[${card.i}]; y.s[2] = { reps: "11", rir: "0", load: "70", split: "", part: "", side: "", v: "" }; y.load = "70"; const st = stdOf(y.plain) || {}, a = rowSets(y, st, 80, null); const f0 = y.flag; y.flag = ""; const b = rowSets(y, st, 80, null); y.flag = f0; return [a[a.length - 1]?.sd, b[b.length - 1]?.sd]; })()`);
  check("AF20: the test set counts 4x in the e1RM blend (half the spread)", sd[0] > 0 && Math.abs(sd[0] * 2 - sd[1]) < 1e-9, sd);
  check("AF20 hook: an RT mark on another set does not touch this one", await h.ev(`(() => { const y = rows[${card.i}]; y.flag = "RT13"; const a = rowSets(y, stdOf(y.plain) || {}, 80, null); y.flag = "RT3"; return a.length; })()`) >= 1);
  check("no page errors (train)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // under 18: the test stops 1 rep short of failure (Recovery Encyclopedia 20.1); deload week: no offer
  h = await go({ settings: { dob: "2011-03-01", ageOk: { band: "teen", guardian: true, at: "2026-12-18" } } }); await day5(h);
  check("AF20: under 18 the test stops with 1 good rep left", /1 good rep left \(log RIR 1\)/.test(await h.ev(`document.querySelector(".cg-rt")?.textContent || ""`)), await h.ev(`[u18(), document.querySelector(".cg-rt")?.textContent]`));
  await h.browser.close();
  h = await go({ settings: { deloadW: [5] } }); await day5(h);
  check("AF20: no retest in a deload week", !(await h.ev(`!!document.querySelector(".cg-rt")`)));
  await h.ev(`(settings.deloadW = [], settings.cgRT = false, render())`); await h.page.waitForTimeout(300);
  check("AF20: No thanks (off) shows no offer", !(await h.ev(`!!document.querySelector(".cg-rt")`)));
  await h.browser.close();

  /* ---------- AF97, AF98, AF99, AF103 in the tools sheet ---------- */
  h = await go({ settings: { cgHome: { kit: ["bar", "rack", "db"], bar: 20, plates: { 20: 1, 10: 1, 5: 1, 2.5: 1 } } }, opt: { hash: "#me/gyms" } });
  await h.page.waitForTimeout(400); await h.ev(`(meOpen.add("gyms"), render())`); await h.page.waitForTimeout(300);
  await h.page.evaluate(() => document.querySelector("[data-cg=me]").click()); await h.page.waitForTimeout(700);
  check("tools sheet opens from Me › Gyms", await h.ev(`!!document.querySelector("#cgsheet.on") && document.querySelectorAll("#cgsheet .cg-gym").length === 2`));
  await h.page.evaluate(() => document.querySelector('[data-cg=star][data-id=g1][data-v="4"]').click()); await h.page.waitForTimeout(200);
  await h.page.fill("#cgn-g1", "Two racks, no 25 kg plates"); await h.page.evaluate(() => document.querySelector("#cgn-g1").dispatchEvent(new Event("change", { bubbles: true }))); await h.page.waitForTimeout(200);
  const w2 = h.writes.length; await h.ev(`(gymTab = true, gymSync())`); await h.page.waitForTimeout(1500);
  const g = await h.ev(`({ nt: gymBy("g1").nt, back: gymOfRow([...gymRowOf(gymBy("g1")), JSON.stringify(gymBy("g1").nt)]).nt })`), gw = h.writes.slice(w2).join("\n");
  check("AF97: stars and a private note are kept on the gym", g.nt.s === 4 && g.nt.n === "Two racks, no 25 kg plates", g.nt);
  check("AF97: they go to column H of the Gyms tab (A:G unchanged) and read back", /Gyms!H1:H3/.test(gw) && /Two racks/.test(gw) && /Gyms!A2:G3/.test(gw) && g.back.s === 4, gw.slice(0, 300));
  const hk = await h.ev(`document.querySelector("#cg-home").innerText`);
  check("AF98: home kit shows how many plan lifts it covers and the best next buy", /You can do \d+ of \d+/.test(hk) && /Best next buy: Cable machine adds \d+ exercises/.test(hk), hk.slice(0, 200));
  const nd = await h.ev(`[cgApi.needs("Barbell back squat"), cgApi.needs("Incline DB press (30 deg)"), cgApi.needs("Weighted pull-up")]`);
  check("AF98: kit needs per exercise (squat = bar + rack, incline DB press = dumbbells + bench, pull-up = bar to hang from)", nd[0].join() === "bar,rack" && nd[1].join() === "db,bench" && nd[2].join() === "pull", nd);
  const sv = await h.ev(`[cgApi.solve(30, { 20: 1, 10: 1 }), cgApi.solve(32.5, { 20: 1, 10: 1 }), cgApi.solve(46.25, { 20: 2 })]`);
  check("AF99: plate solver uses home plates first and lists only what is missing", sv[0].buy === 0 && sv[1].buy === 1 && sv[2].buy === 2, sv.map(s => s && s.buy));
  const pc = await h.ev(`document.querySelector("#cg-plates").innerText`);
  check("AF99: plate check names each barbell lift with its load now and in 12 weeks", /Romanian deadlift: 70 kg now, up to about 75 kg in 12 weeks/.test(pc) && /To load every weight, add: .*1\.25 kg/.test(pc), pc.slice(0, 400));
  await shot(h, "tools-390");
  await h.page.evaluate(() => document.querySelector("#cg-home").scrollIntoView()); await shot(h, "tools-home-plates-390");
  const w1 = h.writes.length;
  await h.page.setInputFiles("#cgf-g1", { name: "pass.png", mimeType: "image/png", buffer: png() }); await h.page.waitForTimeout(800);
  const ps = await h.ev(`({ flag: ls.get("gl.cgpass", {}).g1, btn: !!document.querySelector('#cgsheet [data-cg=pass][data-id=g1]'), set: JSON.stringify(settings).includes("cgpass:") })`);
  check("AF103: the entry pass is saved on this phone (IndexedDB), not in settings", ps.flag === 1 && ps.btn && !ps.set, ps);
  check("AF103: nothing about the pass is sent to the sheet", !h.writes.slice(w1).some(b => /cgpass|image\/png|base64/.test(b || "")), h.writes.length - w1);
  await h.page.evaluate(() => document.querySelector("#cgsheet [data-cg=close]").click()); await h.ev(`(location.hash = "#train")`); await h.page.waitForTimeout(500); await h.ev(`(ls.set("gl.gymAsk", isoDay(today0())), gymQ = null)`); await day5(h);
  if (process.env.DBG) console.log(await h.ev(`[route, gymBar().slice(0,200), document.querySelector("#gymslot")?.innerHTML.slice(0,100), gymQ]`));
  check("AF103: Train shows Entry pass next to the gym", await h.ev(`!!document.querySelector('.gymat [data-cg=pass]')`));
  await h.page.evaluate(() => document.querySelector('.gymat [data-cg=pass]').click()); await h.page.waitForTimeout(600);
  const big = await h.ev(`(() => { const e = document.querySelector("#cgpass"), i = e && e.querySelector("img"); return e && { bg: getComputedStyle(e).backgroundColor, w: i.getBoundingClientRect().width, ok: i.complete && i.naturalWidth > 0 }; })()`);
  check("AF103: one tap shows the pass full screen on white", big && big.bg === "rgb(255, 255, 255)" && big.ok && big.w > 300, big);
  await shot(h, "entry-pass-390");
  await h.page.evaluate(() => document.querySelector("#cgpass [data-cgx]").click()); await h.page.waitForTimeout(200);
  check("AF103: Close takes it away", !(await h.ev(`!!document.querySelector("#cgpass")`)));
  check("no page errors (tools)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // a Gyms tab made before 22 Dec has 7 columns: the app adds column H once, before the first note is written there
  h = await go({ settings: { gyms: [{ id: "g1", name: "Iron Works", pts: [], has: {}, swaps: {}, nt: { s: 3, n: "" } }] }, opt: { hash: "#today", ls: { "gl.gymAsk": "2027-01-13" } } });
  await h.page.context().route(/sheets\.googleapis\.com.*fields=sheets/, r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sheets: [{ properties: { sheetId: 77, title: "Gyms", gridProperties: { rowCount: 60, columnCount: 7 } } }] }) }));
  await h.ev(`(gymTab = true, gymSync())`); await h.page.waitForTimeout(1500);
  const mw = h.writes.join("\n");
  check("AF97: an old 7-column Gyms tab gets column H first, then the notes", /appendDimension/.test(mw) && /"sheetId":77/.test(mw) && /Gyms!H1:H2/.test(mw) && mw.indexOf("appendDimension") < mw.indexOf("Gyms!H1"), mw.slice(0, 200));
  await h.browser.close();

  /* ---------- 320 px: long set chips (RIR not logged, 4 or more left) wrap inside the step column ---------- */
  const mutNL = D => { mut(D); D.log.filter(r => r[26] === NAME && r[0] == 4).forEach(v => { v[8] = "10"; v[9] = ""; v[11] = "5"; }); };
  h = await open({ now: "2027-01-13T09:00:00", hash: "#train", settings: Object.assign({ gymSkip: "2099-01-01" }, GYMS), mut: mutNL, dsf: 2, token: true, vp: [320, 640], ls: { "gl.gymAsk": "2027-01-13", "gl.gymH": { x: 1 } } }); await day5(h);
  await h.page.evaluate(() => document.querySelector(".card .cv").click()); await h.page.waitForTimeout(600);
  const chips = await h.page.evaluate(() => [...document.querySelectorAll("#cgsheet .cg-sets span")].map(s => { const r = s.getBoundingClientRect(), li = s.closest("li").getBoundingClientRect(); return { t: s.textContent, spill: s.scrollWidth - s.clientWidth, out: r.right > li.right + 1 || r.right > innerWidth }; }));
  check("320 px: the why sheet shows a not-logged RIR set and a 4-or-more set", chips.some(c => /RIR not logged \(counted as 2\)/.test(c.t)) && chips.some(c => /4 or more left/.test(c.t)), chips.map(c => c.t));
  check("320 px: every set chip wraps inside its step column (no text spills out)", chips.length && chips.every(c => c.spill <= 1 && !c.out), chips.filter(c => c.spill > 1 || c.out));
  check("320 px: the why sheet does not scroll sideways", await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("#cgsheet, #cgsheet *")].every(e => !/auto|scroll/.test(getComputedStyle(e).overflowX) || e.scrollWidth <= e.clientWidth + 1)));   // overflow:hidden cards clip their own dot pattern on purpose
  await shot(h, "why-this-weight-rir-not-logged-320");
  check("no page errors (320 chips)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  /* ---------- 320 px and PC ---------- */
  for (const vp of [[320, 640], [1440, 900]]) {
    h = await go({ settings: { cgHome: { kit: ["bar"], bar: 20, plates: { 20: 1 } } }, opt: { vp } }); await day5(h);
    const tag = vp[0] === 320 ? "320" : "1440";
    check(`${tag} px: Train coach line and retest offer fit`, !(await noOverflow(h)).length, await noOverflow(h));
    await shot(h, "train-retest-offer-" + tag);
    await h.page.evaluate(() => document.querySelector(".card .cv").click()); await h.page.waitForTimeout(600);
    check(`${tag} px: the why sheet fits`, !(await noOverflow(h)).length, await noOverflow(h)); await shot(h, "why-this-weight-" + tag);
    await h.page.evaluate(() => document.querySelector("#cgsheet [data-cg=close]").click());
    await h.ev(`(location.hash = "#me/gyms")`); await h.page.waitForTimeout(400); await h.ev(`(meOpen.add("gyms"), render())`); await h.page.waitForTimeout(300);
    await h.page.evaluate(() => document.querySelector("[data-cg=me]").click()); await h.page.waitForTimeout(600);
    check(`${tag} px: the tools sheet fits`, !(await noOverflow(h)).length, await noOverflow(h)); await shot(h, "tools-" + tag);
    check(`no page errors (${tag})`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  /* ---------- AF97 with no signal (checker, 22 Dec): the note was marked as sent, and the next read erased it ---------- */
  { const F = require("../fakesheet.js"), S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))), up = "2026-12-01T00:00:00.000Z";
    S.set("Gyms", 1, 0, "Id"); ["g1", "Test gym", "1", "", "{}", "{}", up].forEach((v, i) => S.set("Gyms", 2, i, v));
    h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler, settings: { gyms: [{ id: "g1", name: "Test gym", pts: [], has: {}, swaps: {}, upd: up }], gymMain: "g1" } }); await h.page.waitForTimeout(3000);
    S.mode = "offline"; await h.ev(`(gyms()[0].nt = { s: 4, n: "No 25 kg plates" }, ls.set("gl.settings", settings), gymSync())`); await h.page.waitForTimeout(500);
    S.mode = "ok"; await h.ev("loadGyms()"); await h.page.waitForTimeout(1200); await h.ev("flush()"); await h.page.waitForTimeout(800);
    const nt = await h.ev("gyms()[0].nt"), cell = (S.get("Gyms", 2) || [])[7]; check("AF97: a note written with no signal stays on the phone and reaches the sheet", nt && nt.s === 4 && /25 kg/.test(nt.n) && /25 kg/.test(cell || ""), { nt, cell });
    await h.browser.close(); }

  /* ---------- the coach rules of 22 Dec: the trace says what coach() did, for every kind of answer ---------- */
  h = await go(); await day5(h); await h.ev(`cgLoad().then(() => 1)`);
  const T = (sets, o = {}) => h.ev(`(() => { const n = ${JSON.stringify(NAME)}, at = w => rows.find(r => r.week === w && r.plain === n), S = ${JSON.stringify(sets)};
    [1, 2, 3, 4].forEach((w, k) => { const y = at(w), v = S[k]; y.load = String(v[0]); y.flag = ""; y.s.forEach((z, j) => Object.assign(z, j < 3 ? { reps: String(v[1]), rir: String(v[2]), load: String(v[0]), v: "" } : { reps: "", rir: "", load: "", v: "" })); });
    const x = at(5), dl = ${o.dl || 0}, k = reviewMuscles().indexOf(exInfo(x).group), col = colIdx(k < 0 ? "BO" : RV_SLOTS[k].dec), keep = D.review[dl]; vrMemo = null;
    if (dl) { D.review[dl] = (keep || []).slice(); while (D.review[dl].length <= col) D.review[dl].push(""); D.review[dl][col] = "DELOAD"; }
    const c = coach(x), d = document.createElement("div"); d.innerHTML = cgApi.trace(x); const out = { why: c.why, load: c.load, rt: cgApi.rtOk(x, c), dl: isDlRow(x), last: isDlRow(at(4)), h: [...d.querySelectorAll(".cg-steps h3")].map(e => e.textContent), rule: [...d.querySelectorAll(".cg-steps > li")].pop().textContent, txt: d.textContent };
    if (dl) D.review[dl] = keep; return out; })()`);
  const up = await T([[60, 9, 2], [62.5, 9, 2], [65, 9, 2], [67.5, 9, 2]]);
  check("AF26: a normal step up keeps the full trace", up.h.length === 6 && up.h[4] === "Later sets" && /weight goes up by/.test(up.rule), up);
  const typo = await T([[60, 9, 2], [62.5, 9, 2], [62.5, 9, 2], [625, 9, 2]]);
  check("AF26: a typed load that looks like a typo is named, with no strength number from it", /typo/.test(typo.why) && /typo/.test(typo.rule) && !/Your strength/.test(typo.txt), typo);
  const fail0 = await T([[80, 8, 2], [85, 8, 2], [90, 6, 1], [90, 0, 0]]);
  check("AF26: a set with 0 reps is the reason given", fail0.load < 90 && /no rep at 90 kg/i.test(fail0.rule) && !/not an off day/.test(fail0.txt), fail0);
  const eased = await T([[80, 9, 2], [80, 9, 2], [80, 9, 2], [60, 9, 2]]);
  check("AF26: a load taken down on purpose is not called an off day", eased.load < 70 && !/off day/.test(eased.txt), eased);
  const jump = await T([[60, 9, 2], [60, 9, 2], [60, 9, 2], [60, 25, 2]]);
  check("AF26: the 10% limit on a jump is named", /at most 10%/.test(jump.txt) && jump.load <= 66, jump);
  const gd = await T([[60, 9, 2], [62.5, 9, 2], [65, 9, 2], [67.5, 9, 2]], { dl: 4 });
  check("AF20: no retest in a deload for one muscle, and the trace says deload", gd.dl && !gd.rt && /Deload week/.test(gd.rule), gd);
  const ad = await T([[60, 9, 2], [62.5, 9, 2], [65, 9, 2], [55, 9, 4]], { dl: 3 });
  check("AF20 + AF26: the first session after a deload repeats the load, with no retest", ad.last && !ad.rt && /before the deload week/.test(ad.rule), ad);
  check("AF97: gym notes from a hand-edited sheet cell are cleaned", await h.ev(`(() => { const r = n => gymOfRow(["g9", "X", "", "", "", "", "", n]).nt; return [r('{"s":-1}').s, r('{"s":99,"n":5}').s, r('{"n":5}').n, r("").s]; })()`).then(v => v[0] === 0 && v[1] === 5 && v[2] === "5" && v[3] == null));
  check("no page errors (coach rules)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
