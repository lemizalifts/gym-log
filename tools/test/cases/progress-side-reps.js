// Follow-up to the Progress hunt (first check, 22 Dec), two faults that PR 432 left on main.
// S1 sets typed in the sheet as "12/side", "10 each" or "12L/12R", or with "-" for no load, were left out of Progress and named as impossible.
// S2 after a 0 or -5 kg weigh-in, Progress > Body showed the sheet's own 7-day average (67.9 kg) and Me showed the average of the good
//    weigh-ins (80 kg). The Strength weight-class card and the Sunday review read the sheet's number too.
const { open, check, until } = require("../lib.js");
const NOW = "2027-01-06T09:00:00";
const pad = v => { while (v.length < 48) v.push(""); return v; };
const fill = (r, load, sets) => { pad(r); r[7] = load; sets.forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = load; }); };
const base = D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
const wk3 = (load, reps) => D => { base(D); D.log.forEach(r => { if (+r[0] === 3 && r[2]) fill(r, load, [[reps, "2"], [reps, "2"], [reps, "2"]]); }); };
const go = async (h, s) => { await h.page.evaluate(s => { location.hash = "#progress/overview"; location.hash = "#progress/" + s; }, s); await h.page.waitForTimeout(700); };
const text = h => h.page.evaluate(() => document.querySelector("#view").innerText);
(async () => {
  for (const [tag, vp] of [["phone", [390, 844]], ["PC", [1440, 900]]]) {
    let h = await open({ now: NOW, token: true, hash: "#progress", vp, mut: base });
    const read = JSON.parse(await h.ev(`JSON.stringify(["12/side", "12 / side", "10 each", "10 each leg", "10 ea", "12 per side", "12 e/s", "12L/12R", "10 (each arm)", "8-10 each", "2 min each side", "1:30 each", "8 paused", "12 strict", "10 secs", "400 m"].map(repsTyped))`));
    check(`${tag} S1 one-side and noted reps are read as the count`, JSON.stringify(read) === "[12,12,10,10,10,12,12,12,10,8,120,90,8,12,10,400]", read);
    const not = JSON.parse(await h.ev(`JSON.stringify(["2026-10-08", "10-Aug", "8/10/2026", "1e308", "-5", "-5 each", "12 kg", "80kg each", "60%", "each", "AMRAP", "-", "1,000", "1,000 m", "10 Aug", "10 August", "8 oct", "12 kilos", "12 pounds", "5 km"].map(repsTyped))`));
    check(`${tag} S1 dates, weights, percentages, thousands and words are still not a count`, not.every(v => v === null), not);
    const kind = JSON.parse(await h.ev(`JSON.stringify(["-", "–", "—", "- ", "-50", "- 50 kg", "£-5", "-.5"].map(loadKind))`));
    check(`${tag} S1 a lone dash is no load; a negative load is still impossible`, JSON.stringify(kind) === '["none","none","none","none","bad","bad","bad","bad"]', kind);
    await h.browser.close();
    for (const [load, reps, n] of [["20", "12/side", 12], ["20", "10 each", 10], ["-", "12", 12]]) {
      h = await open({ now: NOW, token: true, hash: "#progress/strength", vp, mut: wk3(load, reps) }); await go(h, "strength");
      const t = await text(h), r = JSON.parse(await h.ev(`JSON.stringify((() => { const R = rows.filter(y => y.week === 3 && y.s.some(z => z.reps !== "")); return [R.length, R.map(y => saneRow(y)).filter(y => y.s.slice(0, 3).every(z => +z.reps === ${n})).length, badSets().length]; })())`));
      check(`${tag} S1 "${load}" × "${reps}": every week-3 set counts and none is named as impossible`, r[0] > 0 && r[1] === r[0] && r[2] === 0 && !/left out/i.test(t), r);
      check(`${tag} S1 "${load}" × "${reps}": no NaN, no page errors`, !/NaN/.test(t) && !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
    }
    // S2: 80 kg every day but one; column J is what the sheet's formula gives for that week
    for (const [bad, J] of [["-5", "67.9"], ["0", "68.6"]]) {
      const mut = D => { base(D); ["Squat", "Competition bench press", "Deadlift"].forEach((n, k) => { const r = D.log.find(r => r[0] === "3" && r[1] === "D" + (k + 1)); if (r) { fill(r, "100", [["3", "2"]]); r[26] = n; } }); D.daily.forEach(r => { while (r.length < 12) r.push(""); r[8] = "80"; r[9] = "80"; }); };
      h = await open({ now: NOW, token: true, hash: "#progress/body", vp, mut });
      await h.ev(`(() => { const i = dailyIndexFor(today0()); D.daily[i - 2][8] = "${bad}"; for (let k = i - 2; k <= i; k++) D.daily[k][9] = "${J}"; })()`);
      await go(h, "body");
      await until(h, `(k => k && parseFloat(k.querySelector(".v").innerText) === 80)([...document.querySelectorAll("#view .kpi")].find(k => /7-day avg/i.test(k.innerText)))`);   // the number counts up when the card opens
      const kpi = await h.page.evaluate(() => { const k = [...document.querySelectorAll("#view .kpi")].find(k => /7-day avg/i.test(k.innerText)); return k ? k.querySelector(".v").innerText.trim() : null; });
      const me = await h.ev("String(bwNow())");
      check(`${tag} S2 a ${bad} kg weigh-in: Progress shows the same 7-day average as Me`, parseFloat(kpi) === 80 && parseFloat(me) === 80, { progress: kpi, me });
      await go(h, "pl");
      const wc = await h.page.evaluate(() => { const c = [...document.querySelectorAll(".plwt")].find(c => c.querySelector(".plbig")); return c ? [c.querySelector(".plbig").innerText.trim(), c.innerHTML.includes("NaN")] : null; });
      check(`${tag} S2 a ${bad} kg weigh-in: the weight-class card shows it too`, wc && parseFloat(wc[0]) === 80 && !wc[1], wc);
      check(`${tag} S2 ${bad}: no page errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
    }
  }
})();
