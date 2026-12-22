/* T59 (12-hour vs 24-hour clock): a time written the 12-hour way ("10:45 p.m.", "10 pm", "12:15 am") is read as the
   same moment as its 24-hour form, in the paste box and when the sheet holds a 12-hour time (a US-format sheet shows
   "10:30:00 PM"). Before the fix "10:45 p.m." was saved as 10:45 in the morning, and a 12-hour sheet bedtime gave the
   wrong time in bed. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ tz: "Europe/London", now: "2026-12-22T09:00:00Z", settings: { source: "None" } });
  const r = JSON.parse(await h.ev(`JSON.stringify(["22:45", "10:45 PM", "10:45pm", "10:45 p.m.", "10:45 P.M.", "10.45 pm", "10 pm", "12:15 am", "12:15 a.m.", "12:00 pm", "7:05 a.m.", "07:05", "Mon 10:45 PM", "~22:30", "at 10:45pm", "2026-12-21 22:30"].map(s => [s, pasteVal("Z", s)]))`));
  const want = { "22:45": "22:45", "10:45 PM": "22:45", "10:45pm": "22:45", "10:45 p.m.": "22:45", "10:45 P.M.": "22:45", "10.45 pm": "22:45", "10 pm": "22:00", "12:15 am": "00:15", "12:15 a.m.": "00:15", "12:00 pm": "12:00", "7:05 a.m.": "07:05", "07:05": "07:05", "Mon 10:45 PM": "22:45", "~22:30": "22:30", "at 10:45pm": "22:45", "2026-12-21 22:30": "22:30" };
  const bad = r.filter(([s, v]) => v !== want[s]);
  check("the paste box reads every 12-hour form as the same 24-hour time", !bad.length, bad);
  // a bedtime and wake time typed into a US-format sheet come back as "10:30:00 PM" and "6:30:00 AM"
  const s = JSON.parse(await h.ev(`JSON.stringify((() => { const i = dailyIndexFor(today0()), row = D.daily[i] || (D.daily[i] = []);
    row[colIdx("Z")] = "10:30:00 PM"; row[colIdx("AA")] = "6:30:00 AM"; row[colIdx("AB")] = ""; row[colIdx("AC")] = ""; const q = []; const oq = queueCell; queueCell = (c, v) => q.push([c, v]);
    try { sleepAuto(i); } finally { queueCell = oq; } return q; })())`));
  const box = await h.ev(`(() => { const i = dailyIndexFor(today0()); const m = /value="([^"]*)"/.exec(field(i, ["Z", "Bedtime", "", "time"]) || ""); return m && m[1]; })()`);
  check("the Bedtime box shows 22:30 for a 12-hour sheet time (review)", box === "22:30", box);
  check("a 12-hour bedtime from the sheet gives 8 hours in bed, not 20", s.some(([c, v]) => c === "AB" && v === "8"), s);
  await h.browser.close();
})();
