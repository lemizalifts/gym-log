/* T58 (clock change / DST) and T57 (time zone): days are counted by local calendar date (addD), never by adding 24-hour
   blocks to a midnight. Before PR 385 a block that began in summer showed yesterday's date for today after the clocks
   went back (31 Oct twice), wrote yesterday's session code to the Daily tab and kept soreness under yesterday's key; a
   winter block in summer never matched "today", so the check-in streak read 0 and Plan lost its today row. These run in
   the phone's own time zone (tz), not the test machine's UTC. */
const { open, check } = require("../lib.js");
const startAt = d => D => { D.targets.find(r => String(r[0]).startsWith("Week 1 start"))[1] = d; };
(async () => {
  // 1. London, block started in summer (7 Jun 2027), today 3 Nov 2027, after the clocks went back on 31 Oct
  let h = await open({ tz: "Europe/London", now: "2027-11-03T09:00:00Z", mut: startAt("2027-06-07") });
  const r1 = JSON.parse(await h.ev(`JSON.stringify((() => { const t = today0(), i = dailyIndexFor(t), ds = [];
    for (let k = -10; k <= 10; k++) ds.push(isoDay(dateForIndex(i + k)));
    const wd = [...Array(40)].map((_, k) => dateForIndex(i - 20 + k).getDay() === (start.getDay() + i - 20 + k - 4 + 700) % 7);
    return { today: isoDay(t), back: isoDay(dateForIndex(i)), ds, dup: ds.length - new Set(ds).size, wdOk: wd.every(Boolean), key: dayKey(i) }; })())`));
  check("today's Daily row has today's date after the clocks go back", r1.back === r1.today, r1);
  check("no date shows twice across the clock change", r1.dup === 0, r1.ds);
  check("each Daily row has its own weekday, so the session code written to the sheet is right", r1.wdOk);
  check("soreness and day notes are kept under today's date", r1.key === r1.today, r1.key);
  await h.browser.close();

  // 2. London, block started in winter (the default 14 Dec 2026), today Wed 7 Apr 2027 (summer time)
  h = await open({ tz: "Europe/London", now: "2027-04-07T09:00:00Z", hash: "#plan" });
  const r2 = JSON.parse(await h.ev(`JSON.stringify((() => { const t = today0(), i = dailyIndexFor(t);
    for (let k = 1; k <= 5; k++) { const row = D.daily[i - k] || (D.daily[i - k] = []); row[colIdx("I")] = "7"; }
    const row = D.daily[i] || (D.daily[i] = []); row[colIdx("I")] = "";
    return { st: streaks(), same: dateForIndex(i).getTime() === t.getTime() }; })())`));
  check("in summer time a winter block still knows which Daily row is today", r2.same, r2);
  check("the check-in count includes the 5 days before today when today is not filled in yet", (r2.st.checks ?? r2.st.check) >= 5, r2.st);
  await h.browser.close();

  // 3. New York, start-date picker on 25 Oct 2027 (clocks go back on 7 Nov 2027): every day is offered once
  h = await open({ tz: "America/New_York", now: "2027-10-25T14:00:00Z" });
  const r3 = JSON.parse(await h.ev(`JSON.stringify((() => { const o = ob; ob = { wdays: [6] }; const ds = obStarts().map(isoDay); ob = o; return ds; })())`));
  check("start dates on Sundays across the clock change are all Sundays, each once", r3.length >= 3 && r3.every(d => new Date(d + "T12:00:00").getDay() === 0) && new Set(r3).size === r3.length, r3);
  await h.browser.close();
})();
