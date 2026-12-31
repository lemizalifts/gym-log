/* T17-T19 (22 Dec date hunt): a block that starts before 1970 (29 Dec 1969) or after the 32-bit limit (18 Jan 2038).
   A set, a morning weight, a cardio session and a tape reading are saved; each is checked on screen, in the phone copy,
   in the sheet writes, after a reload, and on a second phone that starts from the sheet as the writes left it. */
const { open, check, logSet } = require("../lib.js");
const TABS = { Log: ["log", 5], Daily: ["daily", 6], Cardio: ["cardio", 2], Tape: ["tape", 5], Targets: ["targets", 1] };
const colN = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const apply = writes => D => { for (const w of writes) { let j; try { j = JSON.parse(w); } catch (_) { continue; }
  for (const d of j.data || []) { const m = /^'?([A-Za-z ]+)'?!([A-Z]+)(\d+)/.exec(d.range || ""); if (!m || !TABS[m[1]]) continue; const [k, r0] = TABS[m[1]], c0 = colN(m[2]);
    (d.values || []).forEach((vals, y) => { const t = D[k] || (D[k] = []), i = +m[3] + y - r0; while (t.length <= i) t.push([]); const row = t[i] || (t[i] = []); vals.forEach((v, x) => { while (row.length <= c0 + x) row.push(""); if (v != null) row[c0 + x] = String(v).replace(/^'/, ""); }); }); } } };
const setStart = s => D => { D.targets.find(r => /^Week 1 start/.test(r[0] || ""))[1] = s; };
(async () => {
  for (const [start, now, iso] of [["1969-12-29", "1970-01-07T09:00:00", "1970-01-07"], ["2038-01-18", "2038-01-20T09:00:00", "2038-01-20"]]) {
    const tag = start.slice(0, 4), opt = { tz: "Europe/London", now, token: true, hash: "#train", mut: setStart(start) };
    let h = await open(opt); await h.page.waitForTimeout(400);
    const i = await h.ev(`rows.indexOf(dayRows(week, day)[0])`);
    await logSet(h, i, 0, 8, 2, 50); await h.page.waitForTimeout(600);
    await h.ev(`location.hash = "#today"`); await h.page.waitForTimeout(500); await h.ev(`queueCell("I", "81.4", null)`); await h.page.waitForTimeout(900);
    await h.ev(`(D.cardio = D.cardio || [], location.hash = "#train", settings.trMode = "cardio", render())`); await h.page.waitForTimeout(500);
    await h.page.evaluate(() => { const q = s => document.querySelector(s); if (q("#cdMin")) { q("#cdMin").value = "25"; q("[data-act=cdsave]").click(); } }); await h.page.waitForTimeout(1200);
    await h.ev(`(settings.trMode = "lift", saveSettings())`);
    const scr = await h.ev(`({ log: rows[${i}].s[0].reps, day: dayKey(dailyIndexFor(today0())), w: dval(dailyIndexFor(today0()), "I"), cardio: (D.cardio || []).map(r => r[0] + " " + r[2]).join(",") })`);
    check(`${tag}: the set, the weight and the cardio session are kept for ${iso}`, scr.log === "8" && scr.day === iso && scr.w === "81.4" && scr.cardio.includes(iso + " 25"), scr);
    const lsv = await h.page.evaluate(() => { const c = JSON.parse(localStorage.getItem("gl.cache") || "{}"); return { n: (c.log || []).filter(r => r && r[8] === "8").length, w: (c.daily || []).some(r => r && r[8] === "81.4") }; });
    check(`${tag}: the phone copy holds the set and the weight`, lsv.n >= 1 && lsv.w, lsv);
    const all = h.writes.join(" ");
    check(`${tag}: the sheet gets the set, the weight in Daily I, and a cardio row dated ${iso}`, /Log!H\d+/.test(all) && /Daily!I\d+.*81\.4/.test(all) && all.includes(iso), all.slice(0, 300));
    await h.page.reload(); await h.page.waitForTimeout(700);
    const rl = await h.ev(`({ log: rows[${i}].s[0].reps, w: dval(dailyIndexFor(today0()), "I"), cardio: (D.cardio || []).map(r => r[0] + " " + r[2]).join(","), top: document.querySelector("#top").innerText.replace(/\\s+/g, " ").slice(0, 40) })`);
    check(`${tag}: after a reload the set, the weight and the cardio are still there`, rl.log === "8" && rl.w === "81.4" && rl.cardio.includes(iso + " 25"), rl);
    const writes = h.writes.slice(); check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
    h = await open(Object.assign({}, opt, { hash: "#today", mut: D => { setStart(start)(D); apply(writes)(D); } }));
    const d2 = await h.ev(`({ log: rows[${i}].s[0].reps, w: dval(dailyIndexFor(today0()), "I"), cardio: (D.cardio || []).map(r => r[0] + " " + r[2]).join(","), top: document.querySelector("#top").innerText.replace(/\\s+/g, " ").slice(0, 40) })`);
    check(`${tag}: a second phone reading the sheet shows the set, the weight and the cardio on ${iso}`, d2.log === "8" && d2.w === "81.4" && d2.cardio.includes(iso + " 25") && /^TODAY/i.test(d2.top), d2);
    check(`${tag}: no page errors on the second phone`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // found here: a cardio session lived only in memory. Offline, save 25 min, reload, save 30 min: both went to Cardio!A2
  const h = await open({ now: "2026-12-21T09:00:00", token: true, hash: "#train", mode: "offline", settings: { trMode: "cardio", cardioPlan: true } });
  await h.page.waitForTimeout(500);
  const save = async m => { await h.page.evaluate(m => { const q = s => document.querySelector(s); q("#cdMin").value = String(m); q("[data-act=cdsave]").click(); }, m); await h.page.waitForTimeout(900); };
  await save(25); await h.page.reload(); await h.page.waitForTimeout(800);
  const kept = await h.ev(`(D.cardio || []).map(r => r[2]).join(",")`);
  check("an offline cardio session is still on the phone after a reload", kept === "25", kept);
  await save(30);
  const rs = await h.ev(`queue.flatMap(q => q.data.map(d => d.range)).filter(r => /^Cardio!A/.test(r))`);
  check("a second offline cardio session goes to the next sheet row, not over the first", rs.length === 2 && rs[0] !== rs[1], rs);
  check("no page errors (offline cardio)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
