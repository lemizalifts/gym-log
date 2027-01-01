/* T17-T19 Body and tape dates (22 Dec date hunt). These dates are never typed: a weigh-in belongs to a day of the block and a
   tape reading gets today's date. So: a block across 28 Feb 2027 (no 29 Feb), across 1 Jan 1970 and across 19 Jan 2038 (32-bit limit).
   Each on screen, phone copy, sheet, later use (weight rate, tape change chart), reload and second phone. */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const until = async f => { for (let i = 0; i < 40; i++) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const run = async (code, start, before, today) => {
  const D = JSON.parse(JSON.stringify(require("../seed.json"))), wi = D.tape.findIndex(r => r[0] === "0" && r[2] === "Waist at navel"), w4 = D.tape.findIndex(r => r[0] === "4" && r[2] === "Waist at navel");
  const mut = D => { D.targets.find(r => /^Week 1 start/.test(r[0] || ""))[1] = start;
    D.daily.forEach((r, i) => { while (r.length < 60) r.push(""); r[8] = i < N ? (84 - i * 0.08).toFixed(2) : ""; r[9] = i <= N ? (84 - i * 0.08).toFixed(2) : ""; });   // J is the sheet's own 7-day average
    const t = D.tape[wi]; while (t.length < 8) t.push(""); t[1] = code === "T17" ? "2027-02-29" : start; t[3] = "90"; };
  const DAY = 864e5, N = Math.round((Date.parse(today) - Date.parse(start)) / DAY) + 4;   // 4 intro days come before week 1
  mut(D); const S = F.make(D), opt = { tz: "Europe/London", now: today + "T09:00:00", hash: "#today", mut, token: true, google: S.handler };
  let h = await open(opt), r; await h.page.waitForTimeout(1200);
  const i = await h.ev(`dailyIndexFor(today0())`), shot = `(() => { const t = document.querySelector("#view").innerText, a = document.querySelector(".mo-wtar")?.getAttribute("aria-label") || ""; const av = D.daily.map((r, k) => [k, num(dval(k, "J"))]).filter(p => p[1] != null);
    return { w: dval(${i}, "I"), day: dayKey(${i}), prev: dayKey(${i} - 1), rate: +(bwProjection(av, ${i}) || { rate: 0 }).rate.toFixed(2), arrow: a, tape: (D.tape[${w4}] || []).slice(0, 4).join(), chart: [...document.querySelectorAll(".dych")].filter(e => /Tape: change/.test(e.textContent)).map(e => e.textContent.replace(/\\s+/g, " ")).join().slice(0, 300), bad: /NaN|Invalid Date|29 Feb/.test(t) }; })()`;
  await h.ev(`queueCell("I", "81.4", null)`); await h.page.waitForTimeout(900);
  await h.ev(`(location.hash = "#progress/body", 1)`); await until(() => h.page.evaluate(() => !!document.querySelector("#view [data-act=tape]"))); await h.page.waitForTimeout(700); await h.page.evaluate(() => document.querySelector("[data-act=tape]").click()); await h.page.waitForTimeout(400);
  await h.page.click('#tapesheet [data-tapew] [data-v="4"]'); await h.page.waitForTimeout(150); await h.page.fill(`#tapesheet [data-tr="${w4 + 5}"] input`, "88.5"); await h.page.click("[data-act=tapesave]"); await h.page.waitForTimeout(700);
  const down = code === "T18" ? 0 : -0.56;   // T18: the 24 Dec-1 Jan holiday leaves under 3 weeks of weigh-ins, so no trend yet
  const good = r => r.w === "81.4" && r.day === today && r.prev === before && r.tape === `4,${today},Waist at navel,88.5` && !r.bad;
  r = await h.ev(shot); check(`${code} body and tape, screen: weight and waist are on ${today}, and the day before is ${before}`, good(r), r);
  check(`${code} body and tape, later use: ${down ? "0.56 kg a week down" : "no trend yet (holiday)"}, and the waist chart shows 1.5 cm less`, r.rate === down && /1\.5/.test(r.chart), { rate: r.rate, arrow: r.arrow, chart: r.chart });
  const c = await h.page.evaluate(([i, w4]) => { const c = JSON.parse(localStorage.getItem("gl.cache")); return [c.daily[i][8], c.tape[w4][1], c.tape[w4][3]]; }, [i, w4]); check(`${code} body and tape, phone copy`, c.join() === `81.4,${today},88.5`, c);
  const cell = () => [S.get("Daily", 6 + i)[8], S.get("Tape", 5 + w4)[1], S.get("Tape", 5 + w4)[3]].map(v => String(v).replace(/^'/, "")).join(); await until(() => cell() === `81.4,${today},88.5`);
  check(`${code} body and tape, sheet: Daily I and Tape B, D`, cell() === `81.4,${today},88.5`, cell());
  await h.page.reload(); await h.page.waitForTimeout(1300); r = await h.ev(shot); check(`${code} body and tape, reload`, good(r) && r.rate === down && /1\.5/.test(r.chart), r); check(`${code}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ ...opt, hash: "#progress/body" }); await until(async () => (await h.ev(`dval(${i}, "I")`)) === "81.4"); await h.page.waitForTimeout(500);
  r = await h.ev(shot); check(`${code} body and tape, second phone`, good(r) && r.rate === down && /1\.5/.test(r.chart), r); check(`${code}: no page errors on the second phone`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
};
(async () => { await Promise.all([["T17", "2027-02-01", "2027-02-28", "2027-03-01"], ["T18", "1969-12-01", "1969-12-31", "1970-01-01"], ["T19", "2038-01-04", "2038-01-31", "2038-02-01"]].map(a => run(...a).catch(e => check(a[0] + ": the run finished", false, String(e).slice(0, 300))))); })();
