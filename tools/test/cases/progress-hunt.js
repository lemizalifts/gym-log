// Progress bug hunt (22 Dec): absurd sets and readings that reach the sheet (typed in the sheet, an Excel import, "Yes, save it"
// on Train's "Are you sure?") must not change scores, bests, totals, charts or the coach. Phone 390 and PC 1440.
// H1 a 9999 kg x 1000 rep set made every muscle 100 "World class" and the coach asked for 256,992 kg next time.
// H2 negative, "1e308", "1,000", "2147483648" and "Infinity" loads were counted (1e308 read as 1308 kg, 1,000 as 1 kg).
// H3 a session at 0 kg drew the exercise chart with NaN points.
// H4 a block start date before 1970 put "Range 0 to Infinity kg" on the Strength page.
// H5 a 9999 kg, 0 kg or -5 kg weigh-in and a 9999 cm tape reading were drawn and used for the change since start.
// H6 SBD goal and best boxes: "182,5", "-5", "1,000" or "Infinity" emptied the box and deleted the saved number without a word; "l80" saved 80.
// H8 (review): a best session with one typo set kept its "New best"; 9999 kg weigh-ins were used as body weight for
//    bodyweight lifts; "22." and ".5" loads, which Train saves, were not left out; a 9999 kg first set made every later lift "cut".
// H7 Measure sheet: "35 cm", "around 35" or "l5" was dropped without a word; "35 cm" is a reading. Followed to the phone copy, the sheet write and a reload.
const { open, check } = require("../lib.js");
const NOW = "2027-01-06T09:00:00", PHONE = [390, 844], PC = [1440, 900];
const pad = v => { while (v.length < 48) v.push(""); return v; };
const fill = (r, load, sets) => { pad(r); r[7] = load; sets.forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = load; }); };
const base = D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
// week 3 of every lift is replaced by one absurd value
const wk3 = f => D => { base(D); let k = 0; D.log.forEach(r => { if (+r[0] === 3 && r[2]) f(r, k++); }); };
const huge = wk3(r => fill(r, "9999", [["1000", "0"], ["1000", "0"], ["1000", "0"]]));
const JUNK = ["-50", "1e308", "1,000", "2147483648", "Infinity", "-0.5"];
const junk = wk3((r, k) => fill(r, JUNK[k % JUNK.length], [["10", "2"], ["9", "1"], ["8", "1"]]));
// page text without the "sets are left out" card, which quotes the bad sets as typed so they can be found and fixed
const txt = (h, all) => h.page.evaluate(all => [...document.querySelectorAll("#view, .sheet.on")].map(e => { const c = e.cloneNode(true); if (!all) c.querySelectorAll(".badsets").forEach(b => b.remove()); return c.innerText || c.textContent; }).join("\n"), all);
const nanAttrs = h => h.page.evaluate(() => [...document.querySelectorAll("#view *, .sheet.on *")].flatMap(e => [...e.attributes].filter(a => /NaN|Infinity/.test(a.value)).map(a => e.tagName + " " + a.name + "=" + a.value.slice(0, 40))).slice(0, 3));
const go = async (h, sub) => { await h.page.evaluate(s => { location.hash = "#progress/overview"; location.hash = "#progress/" + s; }, sub); await h.page.waitForTimeout(700); };

(async () => {
  for (const [tag, vp] of [["phone", PHONE], ["PC", PC]]) {
    // the clean block, for comparison
    // the same block with week 3 not logged: what the scores should be once the bad week-3 sets are left out
    let h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 2 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); }) });
    await go(h, "overview"); const wc0 = ((await txt(h)).match(/World class/gi) || []).length;
    const clean = JSON.parse(await h.ev("JSON.stringify({ s: (S => S ? S.groups.map(g => g.g + ':' + (g.score == null ? '-' : Math.round(g.score))).join(',') : null)(strength()), rec: records().length, pr: rows.filter(x => loggedSets(x) && isPR(x)).length })"));
    await h.browser.close();

    // H1 huge sets
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: huge });
    const hs = JSON.parse(await h.ev("JSON.stringify({ s: (S => S ? S.groups.map(g => g.g + ':' + (g.score == null ? '-' : Math.round(g.score))).join(',') : null)(strength()), rec: records().length, pr: rows.filter(x => loggedSets(x) && isPR(x)).length, ps: rows.filter(x => x.week === 3 && loggedSets(x)).length })"));
    check(`${tag} H1 9999 kg x 1000 sets leave the strength score as it was`, hs.s === clean.s && hs.ps > 0, [hs.s, clean.s]);
    check(`${tag} H1 9999 kg x 1000 sets are not new bests or records`, hs.pr <= clean.pr && hs.rec <= clean.rec, [hs, clean]);
    const nx = await h.ev("(() => { const x = rows.find(y => y.week === 4 && y.plain && /Pendulum/.test(y.plain)); const c = x && coach(x); return c ? num(c.load ?? c.w ?? c.target) : null; })()");
    check(`${tag} H1 the coach's next load is not built on a 9999 kg x 1000 set`, nx == null || nx < 200, nx);
    await go(h, "overview"); let t = await txt(h);
    check(`${tag} H1 the bad sets add no World class tags`, (t.match(/World class/gi) || []).length === wc0, [(t.match(/World class/gi) || []).length, wc0]);
    await go(h, "strength"); t = await txt(h, true);
    check(`${tag} H1 Strength names the sets it left out`, /left out/i.test(t) && /9999 kg × 1000/.test(t), t.match(/.{0,80}left out.{0,120}/i));
    await go(h, "review"); t = await txt(h);
    check(`${tag} H1 the review shows no 6-digit loads`, !/\d{6,}|\d{1,3}(,\d{3}){2,}/.test(t), t.match(/.{0,40}(\d{6,}|\d{1,3}(,\d{3}){2,}).{0,20}/));
    check(`${tag} H1 no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // H2 junk and negative loads
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: junk });
    const js = JSON.parse(await h.ev("typeof setBad !== 'function' ? '{\"bad\":-1}' : JSON.stringify({ s: (S => S ? S.groups.map(g => g.g + ':' + (g.score == null ? '-' : Math.round(g.score))).join(',') : null)(strength()), bad: rows.filter(x => x.week === 3).flatMap(x => x.s.filter(z => z.reps !== '').map(z => setBad(x, z))).filter(Boolean).length })"));
    check(`${tag} H2 negative, 1e308, 1,000, 2147483648 and Infinity loads are all marked unreadable`, js.bad > 0 && js.bad === await h.ev("rows.filter(x => x.week === 3).reduce((a, x) => a + loggedSets(x), 0)"), js);
    await go(h, "strength"); t = await txt(h);
    check(`${tag} H2 Strength shows no 9-digit or negative totals`, !/\d{1,3}(,\d{3}){2,}|\d{8,}|-\d{1,3},\d{3}/.test(t), t.match(/.{0,40}(\d{1,3}(,\d{3}){2,}|\d{8,}|-\d{1,3},\d{3}).{0,20}/));
    check(`${tag} H2 no "Infinity" text and no 2147483648 kg`, !/Infinity|2147483648/.test(t), t.match(/.{0,40}(Infinity|2147483648).{0,20}/));
    await h.page.evaluate(() => document.querySelector("#view [data-hist]")?.click()); await h.page.waitForTimeout(500);
    t = await txt(h);
    check(`${tag} H2 the history sheet shows no Infinity and no NaN in its chart`, !/Infinity/.test(t) && !(await nanAttrs(h)).length, [t.match(/.{0,30}Infinity.{0,20}/), await nanAttrs(h)]);
    check(`${tag} H2 no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // H3 0 kg sessions (bodyweight or empty bar typed as 0)
    h = await open({ now: NOW, token: true, hash: "#progress/strength", vp, mut: D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, "0", [["10", "2"], ["10", "1"]]); }) });
    await go(h, "strength"); await h.page.evaluate(() => document.querySelector("#view [data-hist]")?.click()); await h.page.waitForTimeout(500);
    check(`${tag} H3 the exercise chart at 0 kg has no NaN`, !(await nanAttrs(h)).length, await nanAttrs(h));
    await h.browser.close();

    // H4 block start before 1970
    h = await open({ now: NOW, token: true, hash: "#progress/strength", vp, mut: D => { base(D); D.targets.forEach(r => { if (r && /^Week 1 start/.test(r[0])) r[1] = "1969-12-29"; }); } });
    await go(h, "strength");
    check(`${tag} H4 a 1969 block start gives no Infinity on Strength`, !(await nanAttrs(h)).length && !/Infinity|NaN/.test(await txt(h)), await nanAttrs(h));
    await h.browser.close();

    // H5 body weight and tape
    h = await open({ now: NOW, token: true, hash: "#progress/body", vp, mut: D => { base(D);
      D.daily.forEach((r, i) => { while (r.length < 12) r.push(""); if (i < 24) { r[8] = ["9999", "0", "-5", "80.2", "around 80"][i % 5]; r[9] = ["9999", "80.1", "0", "80.2", "-5"][i % 5]; } });
      D.tape.forEach(t => { while (t.length < 8) t.push(""); if (t[2] === "Waist at navel") { if (+t[0] === 0) { t[1] = "2026-12-14"; t[3] = "100"; t[4] = "101"; } if (+t[0] === 2) { t[1] = "2026-12-28"; t[3] = "9999"; t[4] = "102"; t[5] = "-3"; } } }); } });
    await go(h, "body");
    const wt = await h.ev("JSON.stringify([...document.querySelectorAll('#view svg.chart circle')].length)");
    t = await txt(h);
    const chart = await h.page.evaluate(() => { const s = document.querySelector("#view svg.chart"); return s ? [...s.querySelectorAll("text")].map(e => e.textContent).join(" ") : ""; });
    check(`${tag} H5 the weight chart axis is not stretched by 9999, 0 or -5`, !/9999|^0\.0|−5|-5\.0/.test(chart) && !/\b(9[0-9]{3}|[1-9]\d{3,})\.\d\b/.test(chart), chart);
    const chest = await h.page.evaluate(() => { const tr = [...document.querySelectorAll("#view table.t tr")].find(r => r.cells[0] && r.cells[0].textContent.trim() === "Waist at navel"); return tr ? [...tr.cells].map(c => c.textContent.trim()) : null; });
    check(`${tag} H5 a 9999 cm or negative tape reading is not used: the waist goes 100.5 to 102`, chest && chest[1] === "100.5" && chest[2] === "102", chest);
    check(`${tag} H5 no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // H6 SBD goal and best boxes (type the way people do; the box must not be a number box that drops text)
    h = await open({ now: NOW, token: true, hash: "#progress/pl", vp, mut: base, settings: { pl: { start: { squat: 180, bench: 120, deadlift: 220 }, goal: { squat: 200 } } } });
    await go(h, "pl"); await h.page.waitForTimeout(800); await h.page.evaluate(() => document.querySelector('[data-pl="edit"]')?.click()); await h.page.waitForTimeout(400);
    const typeIn = async (f, v) => { const l = h.page.locator(`[data-plf="${f}"]`); await l.click(); await h.page.keyboard.press("Control+A"); await h.page.keyboard.press("Delete"); await h.page.keyboard.type(v); await h.page.keyboard.press("Tab"); await h.page.waitForTimeout(350); };
    for (const v of ["-5", "1,000", "Infinity", "l80", "0", "I'm not sure, maybe 200?"]) {
      await typeIn("goal:squat", v);
      const r = JSON.parse(await h.ev("JSON.stringify({ g: plCfg().goal.squat ?? null, ls: (ls.get('gl.settings', {}).pl || {}).goal?.squat ?? null })"));
      const msg = await h.page.evaluate(() => [...document.querySelectorAll("#view .err")].map(e => e.textContent).join(" "));
      check(`${tag} H6 squat goal "${v}" keeps the saved 200 kg, on screen and on the phone, and says why`, r.g === 200 && r.ls === 200 && /from 20 to 600/.test(msg), [r, msg]);
    }
    await typeIn("goal:squat", "182,5");
    check(`${tag} H6 squat goal "182,5" saves 182.5`, (await h.ev("plCfg().goal.squat")) === 182.5, await h.ev("plCfg().goal.squat"));
    await typeIn("start:bench", "125 kg");
    check(`${tag} H6 bench best "125 kg" saves 125`, (await h.ev("plCfg().start.bench")) === 125, await h.ev("plCfg().start.bench"));
    await typeIn("start:bench", "");
    check(`${tag} H6 an emptied best box still clears it`, (await h.ev("plCfg().start.bench ?? null")) === null);
    await h.page.reload(); await h.page.waitForTimeout(900);
    check(`${tag} H6 after a reload the goal is 182.5`, (await h.ev("plCfg().goal.squat")) === 182.5, await h.ev("plCfg().goal.squat"));
    check(`${tag} H6 no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // H7 Measure sheet: what reaches the phone copy and the sheet, and what a reload shows
    h = await open({ now: NOW, token: true, hash: "#progress/body", vp, mut: D => { base(D); D.tape.forEach(t => { while (t.length < 8) t.push(""); if (t[2] === "Calf R" && +t[0] === 0) { t[1] = "2026-12-14"; t[3] = "100"; } }); } });
    await go(h, "body"); await h.ev("tapeWeek = 0; openTape()"); await h.page.waitForTimeout(500);
    const putTape = async (site, vals) => h.page.evaluate(([site, vals]) => { const row = [...document.querySelectorAll("#tapesheet .tape")].find(r => r.querySelector("b").textContent === site); row.querySelectorAll("input").forEach((i, k) => { i.value = vals[k] ?? ""; i.dispatchEvent(new Event("input", { bubbles: true })); }); }, [site, vals]);
    await putTape("Calf R", ["around 101", "101 cm", "l01"]); await putTape("Waist at navel", ["80,5", "", ""]);
    let w0 = h.writes.length; await h.page.evaluate(() => document.querySelector("#tapesheet [data-act=tapesave]").click()); await h.page.waitForTimeout(500);
    for (let i = 0; i < 100 && !["\"80.5\"", "\"101\""].every(x => h.writes.slice(w0).join(" ").includes(x)); i++) await h.page.waitForTimeout(100);   // a slow machine sends later than 500 ms
    const st7 = JSON.parse(await h.ev(`JSON.stringify({ open: $("tapesheet").classList.contains("on"), msg: [...document.querySelectorAll("#tapesheet .err")].map(e => e.textContent).join(" "), chest: D.tape.find(t => t[2] === "Calf R" && +t[0] === 0).slice(3, 6), waist: D.tape.find(t => t[2] === "Waist at navel" && +t[0] === 0).slice(3, 6), lsChest: ls.get("gl.cache").tape.find(t => t[2] === "Calf R" && +t[0] === 0).slice(3, 6) })`));
    const sent = h.writes.slice(w0).join(" ");
    check(`${tag} H7 "around 101" and "l01" are not readings: the sheet stays open and says so`, st7.open && /is not a reading/.test(st7.msg), st7);
    check(`${tag} H7 "101 cm" is read as 101 and "80,5" as 80.5, on the phone and in the sheet write`, st7.chest[1] === "101" && st7.lsChest[1] === "101" && st7.waist[0] === "80.5" && /"80\.5"/.test(sent) && /"101"/.test(sent), [st7, sent.slice(0, 300)]);
    check(`${tag} H7 the saved 100 stays where "around 101" was typed`, st7.chest[0] === "100" && st7.lsChest[0] === "100", st7.chest);
    check(`${tag} H7 no sheet write holds the bad text`, !/around|l01/.test(sent), sent.slice(0, 200));
    await h.page.reload(); await h.page.waitForTimeout(900);
    check(`${tag} H7 after a reload the phone copy still has 100, 101 and 80.5`, JSON.stringify(await h.ev(`[D.tape.find(t => t[2] === "Calf R" && +t[0] === 0).slice(3, 5), D.tape.find(t => t[2] === "Waist at navel" && +t[0] === 0)[3]]`)) === '[["100","101"],"80.5"]', await h.ev(`[D.tape.find(t => t[2] === "Calf R" && +t[0] === 0).slice(3, 5), D.tape.find(t => t[2] === "Waist at navel" && +t[0] === 0)[3]]`));
    check(`${tag} H7 no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();

    // H8 review fixes
    const pb = D => { base(D); D.log.forEach(r => { if (+r[0] === 3 && r[2]) fill(r, "60", [["10", "2"], ["9", "1"]]); }); };
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: pb });
    const pbClean = await h.ev("rows.filter(x => loggedSets(x) && isPR(x)).length"); await h.browser.close();
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: D => { pb(D); D.log.forEach(r => { if (+r[0] === 3 && r[2]) { r[12] = "1000"; r[13] = "1"; r[31] = "60"; } }); } });
    // counted the way Progress counts it: on the log with the impossible sets left out (viewProgress)
    const nb = await h.ev("(() => { const keep = rows; if (typeof saneRow === 'function') rows = keep.map(saneRow); try { return rows.filter(x => loggedSets(x) && isPR(x)).length; } finally { rows = keep; vrMemo = null; } })()");
    check(`${tag} H8 a best week with one 1000-rep typo set keeps its New bests (${pbClean})`, pbClean > 0 && nb === pbClean, [nb, pbClean]);
    check(`${tag} H8 "22." and ".5" loads that Train saves are not left out`, (await h.ev("typeof setBad !== 'function' ? 'none' : [setBad({ load: '' }, { reps: '8', load: '22.' }), setBad({ load: '' }, { reps: '8', load: '.5' }), setBad({ load: '' }, { reps: '8', load: '22,5' })].join('')")) === "");
    await h.browser.close();
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: D => { base(D); D.daily.forEach((r, i) => { while (r.length < 12) r.push(""); if (i < 40) { r[8] = i % 2 ? "9999" : "-5"; r[9] = r[8]; } }); } });
    const bw = JSON.parse(await h.ev("JSON.stringify([bwAt(dailyIndexFor(today0())), bwNow()])"));
    check(`${tag} H8 9999 and -5 kg weigh-ins are not used as body weight`, bw.every(v => v == null || (v >= 20 && v <= 400)), bw);
    await h.browser.close();
    // review finding on PR 432: the 2-week weight arrow and the 21-day deficit check read raw weigh-ins and the sheet's 7-day average
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: D => { base(D); D.daily.forEach((r, i) => { while (r.length < 12) r.push(""); if (i < 60) { r[8] = "80"; r[9] = "80"; } }); } });
    const ar = await h.ev(`(() => { const i = 40, lab = () => (moWtArrow(i).match(/aria-label="([^"]+)"/) || [])[1]; D.daily[i][8] = "9999"; const up = lab(); D.daily[i][8] = "-5"; const dn = lab();
      D.daily[i][9] = "68.4"; const avg = typeof wAvg === "function" ? wAvg(i) : +D.daily[i][9]; return [up, dn, avg]; })()`);
    check(`${tag} H8 a 9999 or -5 kg weigh-in does not swing the 2-week weight arrow`, ar[0] === "2-week trend: flat" && ar[1] === "2-week trend: flat", ar);
    check(`${tag} H8 a -5 kg weigh-in does not pull the 7-day average used for the deficit check (got ${ar[2]})`, ar[2] === 80, ar);
    await h.browser.close();
    h = await open({ now: NOW, token: true, hash: "#train", vp, mut: D => { base(D); D.log.forEach(r => { if (+r[0] === 2 && r[2]) fill(r, "9999", [["10", "2"], ["9", "1"], ["8", "1"]]); }); } });
    const cut = await h.ev("rows.filter(x => x.week === 3 && loggedSets(x)).filter(x => { const v = r3Calc(x); return v && /cut|stop/.test(JSON.stringify(v)); }).length");
    check(`${tag} H8 a 9999 kg week before does not make week-3 lifts "cut"`, cut === 0, cut);
    await h.browser.close();

    // H9 (checker, 22 Dec): honest sets are kept. "BW" pull-ups, 120 s planks and 120 push-ups lost their bests and check-ins and were called faults.
    const only = (name, load, reps) => D => { let n = 0; D.log.forEach(r => { if (+r[0] === 3 && r[2] && n < 3) { n++; r[2] = name; fill(r, load, [[reps, "2"], [reps, "2"], [reps, "2"]]); r[26] = name; } }); };
    for (const [name, load, reps] of [["Pull-up (bodyweight)", "BW", "8"], ["Pull-up (bodyweight)", "BW+10", "8"], ["Plank", "", "120"], ["Plank", "", "120s"], ["Dead hang", "0", "90"], ["Farmer carry", "40", "120"], ["Push-up", "", "120"], ["Pendulum squat", "Bar", "8"], ["Pendulum squat", "Pin 8", "8"], ["Pendulum squat", "20/side", "8+2"]]) {
      h = await open({ now: NOW, token: true, hash: "#progress/strength", vp, mut: only(name, load, reps) }); await go(h, "strength"); t = await txt(h, true);
      const n = JSON.parse(await h.ev("(() => { const f = typeof saneRow === 'function' ? saneRow : y => y, R = rows.filter(x => loggedSets(x)); return JSON.stringify([R.reduce((a, x) => a + loggedSets(x), 0), R.map(f).reduce((a, x) => a + loggedSets(x), 0), R.map(f).flatMap(x => x.s.filter(z => z.reps !== '').map(z => [sLoad(x, z), +z.reps]))[0]]); })()"));
      const kg = { "BW+10": 10, "40": 40, "0": 0 }[load] ?? null;
      check(`${tag} H9 ${name} "${load}" × ${reps}: all 9 sets count, no card, load read as ${kg} and reps as ${parseInt(reps)}`, n[0] === 9 && n[1] === 9 && !/left out/i.test(t) && n[2][0] === kg && n[2][1] === parseInt(reps), [n, (t.match(/.{0,20}left out.{0,60}/i) || [])[0]]);
      check(`${tag} H9 ${name} "${load}": no NaN and no page errors`, !/NaN/.test(t) && !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
    }
    h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: base });
    const kinds = JSON.parse(await h.ev(`typeof setBad !== "function" ? "[]" : JSON.stringify([["Plank", "", "4000"], ["Hang clean", "80", "1000"], ["Pendulum squat", "80", "101"], ["Push-up", "", "501"], ["Pendulum squat", "80", "-5"], ["Pull-up", "BW", "2026-10-08"], ["Pendulum squat", "9999 kg", "5"], ["Pendulum squat", "-50", "5"], ["Pull-up", "BW-20", "5"], ["Pendulum squat", "2x20", "5"], ["Pendulum squat", "80 kg each", "8-10"], ["Plank", "", "1:30"], ["Plank", "", "2 min"]].map(([p, l, r]) => { const y = { plain: p, name: p, load: l, s: [{ reps: r, rir: "", load: "" }] }, c = saneRow(y); return [setBad(y, y.s[0]), sLoad(c, c.s[0]), c.s[0].reps]; }))`));
    check(`${tag} H9 impossible sets are still left out, odd notes are read right`, JSON.stringify(kinds) === JSON.stringify([["reps", null, ""], ["reps", 80, ""], ["reps", 80, ""], ["reps", null, ""], ["reps", 80, ""], ["reps", null, ""], ["load", null, ""], ["load", null, ""], ["", null, "5"], ["", null, "5"], ["", 80, "8"], ["", null, "90"], ["", null, "120"]]), kinds);
    await h.browser.close();
  }
  // H10 (checker, 22 Dec): a failed set typed with an extra zero (2000 × 0 for 200 × 0) must still lower the coach's next load.
  // The coach keeps that set at the session's middle load; Progress still leaves it out, because its true load is not known.
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(`window.MK = (n, wk, d, reps, rir, sets) => { const s = sets.map(([w, r, q]) => ({ reps: String(r), rir: String(q), load: String(w), split: "", part: "", side: "", v: "" })); while (s.length < 5) s.push({ reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" });
      return { added: true, orig: n, r: 900 + wk * 10 + (+d[1]), week: wk, day: d, name: n, plain: n, sets: 3, reps, rir, last: "", load: sets.length ? String(sets[sets.length - 1][0]) : "", s, flag: "", notes: "", vs: "", hard: "", vr: "", ex: "" }; };
    window.SIM = hist => { rows = hist.map((z, i) => MK("Barbell Squat", i + 1, "D2", "4-6", "1-2", z)); const x = MK("Barbell Squat", hist.length + 1, "D2", "4-6", "1-2", []); rows.push(x); biasCache = null; r3Memo = null; gapMemo = null; const c = coach(x); return c.load + " | " + c.why; }`);
  const wk1 = [[200, 4, 2], [200, 5, 0], [200, 6, 2], [200, 5, 2]], sim = last => h.ev(`SIM(${JSON.stringify([wk1, last])})`);
  const right = await sim([[200, 0, 1], [200, 4, 2]]);
  check("H10 a failed rep at 200 kg lowers the next load", /^190 \|.*no rep at 200 kg/.test(right), right);
  for (const w of [2000, 20000]) { const got = await sim([[w, 0, 1], [200, 4, 2]]); check(`H10 the same failed set typed ${w} kg gives the same advice`, got === right, got); }
  const real = await sim([[2000, 5, 1], [200, 4, 2]]);
  check("H10 a done set typed 2000 kg never raises the load past a 10 kg step", parseFloat(real) <= 210, real);
  const left = JSON.parse(await h.ev(`JSON.stringify([saneRow(rows[1]).s.filter(z => z.reps !== "").length, saneRow(rows[1], true).s.filter(z => z.reps !== "").map(z => z.load)])`));
  check("H10 Progress still leaves the 2000 kg set out; the coach reads it at 200 kg", left[0] === 1 && JSON.stringify(left[1]) === '["200","200"]', left);
  await h.browser.close();
})();
