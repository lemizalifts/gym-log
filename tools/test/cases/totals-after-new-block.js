// Progress keeps counting the sets of earlier blocks after "Start the next block"
const { open, check, until, rested } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); await rested(h);
  const set = (d, k, reps, load) => h.ev(`(x => { x.load = "${load}"; x.s[0] = { reps: "${reps}", rir: "2", load: "${load}", split: "", part: "", side: "", v: "" }; return writeLog(x, "sets").then(() => 1); })(dayRows(1, "${d}")[${k}])`);
  const newBlock = async () => {
    await until(h, "!saving.size && !queue.length", 15000); await h.ev("location.hash = '#plan/build', 1"); await h.page.waitForTimeout(800);
    const p = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
    await h.plan(`(async p => { nb.st = ""; await nbReady(planClean(p), (await nbMeta()).last); nb.date = "2026-12-21"; await nbGo(); return 1; })(${JSON.stringify(p)})`);
    await until(h, "nb.st === 'done'", 60000); await h.ev("refresh(true).then(() => 1)"); await until(h, "!!hrows.length", 15000);
  };
  const read = async () => {
    const o = await h.ev(`(() => { const t = document.createElement("div"); t.innerHTML = strengthMore().tot; const B = badges(), how = n => B.find(b => b[1] === n)[5];
      return { kpi: [...t.querySelectorAll(".kpi")].map(k => k.textContent), run: streaks().sessions, sess: how("10 sessions"), top: how("First 100 kg lift") }; })()`);
    await h.ev("location.hash = '#progress/strength', 1"); await until(h, "!!document.querySelector('#view .exgrid')", 15000);
    o.list = await h.page.evaluate(() => [...document.querySelectorAll("#view .exgrid button")].map(b => b.querySelector("b").textContent + ": " + b.querySelector("span").textContent)); return o;
  };
  await h.ev(`(x => { x.vr = "Nautilus"; return 1; })(dayRows(1, "D1")[0])`);
  await set("D1", 0, 11, 60); await set("D2", 0, 11, 60); const a = await read();
  check("one block: 1,320 kg, 22 reps, 2 sessions", /^1,320/.test(a.kpi[0]) && /^22/.test(a.kpi[2]) && /^2S/.test(a.kpi[3]) && a.run === 2, a);
  check("a lift done only on a named machine counts its session", a.list.length === 2 && a.list.every(t => /: 1 session$/.test(t)), a.list);
  await newBlock(); const b = await read();
  check("a new block keeps kg, reps and sessions", a.kpi[0] === b.kpi[0] && a.kpi[2] === b.kpi[2] && a.kpi[3] === b.kpi[3] && b.run === 2, b);
  check("the badges keep their count", /: 2 of 10$/.test(b.sess) && /: 60 of 100$/.test(b.top), b);
  check("the exercise list keeps the old lifts", b.list.length === 2, b.list);
  await set("D1", 0, 10, 50); const c = await read();
  check("the same week and day of the new block is a new session", /^1,820/.test(c.kpi[0]) && /^3S/.test(c.kpi[3]) && c.run === 3, c);
  const lv = await h.ev('dexData().map(e => e.name + " " + e.n).sort().join(", ")');
  check("the exercise levels keep their sessions", /chest press 1, Pendulum squat 1, Zercher squat 1$/.test(lv), lv);
  await h.ev("location.hash = '#me', 1"); const three = await until(h, "/\\b3\\s+Sessions/i.test(document.querySelector('#mecard')?.innerText)", 5000);   // the numbers count up from 0
  const me = await h.page.evaluate(() => document.querySelector("#mecard").innerText.replace(/\s+/g, " "));
  check("Me shows the same 3 sessions", three, me);
  const f = await h.ev(`(o => [o.life, o.repsLife, o.n])(lifeFacts(dayRows(1, "D1")))`);
  check("the all-time facts of a session count the earlier block", f[0] === 660 + 660 + 500 && f[1] === 11 + 11 + 10 && f[2] === 3, f);
  // a new block that starts in the middle of a week gives the last old sessions a later week and day than today
  const rb = await h.ev(`(() => { const x = dayRows(1, "D1")[0], o = hrows[0], was = hrows.slice(), old = (week, day, reps) => ({ ...o, plain: x.plain, name: x.name, vr: x.vr, week, day, load: "50", s: [{ ...x.s[0], reps }] });
    const best = more => { hrows.splice(0, hrows.length, ...more); const b = lifeFacts(dayRows(1, "D1")).repBest; return b && [b.r, b.p]; }, r = [best([old(0, "D1", "8"), old(1, "D2", "12")]), best([old(0, "D1", "8"), old(1, "D2", "9")])]; hrows.splice(0, hrows.length, ...was); return r; })()`);
  check("a rep best is compared with every session of the old block", rb[0] === null && rb[1] + "" === "10,9", rb);
  const ago = await h.ev(`(() => { const x = dayRows(1, "D1")[0], o = hrows[0], was = hrows.slice(), hs = { ...o, plain: x.plain, name: x.name, vr: x.vr, day: "D1", load: "40", s: [{ ...x.s[0], load: "40", reps: "8" }] };
    const r = [-3, -2].map(week => { hrows.splice(0, hrows.length, { ...hs, week }); return [dIndexOf(x) - dIndexOf(hrows[0]), lifeFacts(dayRows(1, "D1")).ago]; }); hrows.splice(0, hrows.length, ...was); return r; })()`);
  check("four weeks ago is not taken from an old session with no known day", ago.some(v => v[0] >= 25 && v[0] <= 31) && ago.every(v => !v[1]), ago.map(v => [v[0], !!v[1]]));
  const two = await h.ev(`(() => { const x = dayRows(1, "D1")[0], o = hrows[0], was = hrows.slice(), n = x.notes, g = [settings.gyms, settings.gymMain]; x.notes = "new note";
    hrows.splice(0, hrows.length, ...Array.from({ length: 20 }, (_, i) => ({ ...o, plain: x.plain, name: x.name, week: 1 - i, day: "D2", notes: "old note" })));
    settings.gyms = [{ id: "g1", name: "Main", has: {}, swaps: {} }]; settings.gymMain = "g1";
    const r = [lifeFacts(dayRows(1, "D1")).gym.n, dexCard().match(/Your note: (\\w+ note)/)?.[1]]; hrows.splice(0, hrows.length, ...was); x.notes = n; [settings.gyms, settings.gymMain] = g; return r; })()`);
  check("the sessions at this gym leave out old sessions with no known day", two[0] === 1, two);
  check("the latest note is the one of the new block", two[1] === "new note", two);
  const ss = await h.ev(`(() => { const [a, b] = hrows; hrows.push(...[a, a].map((x, k) => ({ ...x, day: "D3", plain: x.plain + k, name: x.plain + k + " (SS-A)" }))); recMemo = null; return badges().find(b => b[1] === "Tag team 5")[5]; })()`);
  check("a superset of an earlier block counts", /: 1 of 5$/.test(ss), ss);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
