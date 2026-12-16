/* Day marks in the sheet (Daily BM): night marks and accepted deload / maintenance weeks follow the person to a new phone. */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const fill = (D, n, f) => { for (let k = 0; k <= n; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 65) row.push(""); f(k, (c, v) => { row[ci(c)] = String(v); }); } };
const G = { "gl.grid65": { x: 1 } }, NOW = "2027-01-25T09:00:00";
(async () => {
  // 1. a tap goes to the sheet
  // last night's HRV is far off normal, so the night question shows (V6 = N2)
  let h = await open({ now: NOW, token: true, settings: { source: "Garmin" }, ls: Object.assign({ "gl.marksUp": { x: 1 } }, G), mut: D => fill(D, 46, (k, put) => { put("U", k === 46 ? 30 : 60 + k % 3); put("V", 50); }) });
  await h.page.evaluate(() => document.querySelector('[data-rec="heat"]').click()); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelector('[data-rec="tz"]').click()); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelector('[data-rec="tzdir"][data-v="-1"]').click()); await h.page.waitForTimeout(400);
  let w = h.writes.filter(x => /Daily!BM52/.test(x));
  check("a mark writes the day's cell (Daily BM, row of today)", w.length === 3 && /"heat tz-3"/.test(w[2]), w.slice(-1));
  await h.page.evaluate(() => document.querySelector('[data-rec="heat"]').click()); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelector('[data-rec="tz"]').click()); await h.page.waitForTimeout(400);
  w = h.writes.filter(x => /Daily!BM52/.test(x)); check("the last mark off clears the cell", /\[\[""\]\]/.test(w[w.length - 1]), w.slice(-1));
  await h.page.evaluate(() => document.querySelector('[data-rec="alcnext"][data-v="1"]').click()); await h.page.waitForTimeout(400);
  w = h.writes.filter(x => /Daily!BM53/.test(x)); check("Alcohol today = Yes writes the coming night's cell", w.length === 1 && /"alc"/.test(w[0]), w);
  const nb = h.writes.length; await h.page.evaluate(() => document.querySelector('[data-rec="alcnext"][data-v="0"]').click()); await h.page.waitForTimeout(400);
  w = h.writes.slice(nb).filter(x => /Daily!BM/.test(x)); check("No clears it; the phone-only answer is not written", w.length === 1 && /\[\[""\]\]/.test(w[0]), w);
  check("no errors (write)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // 2. a new phone reads them back
  h = await open({ now: NOW, token: true, settings: { source: "Garmin" }, ls: Object.assign({ "gl.marksUp": { x: 1 } }, G), mut: D => fill(D, 46, (k, put) => { put("U", 60); if (k === 20) put("BM", "alc tz+4"); if (k === 30) put("BM", "heat dl6"); if (k === 45) put("BM", "mw"); }) });
  await h.ev("marksSync()");
  const r = JSON.parse(await h.ev(`JSON.stringify({ a: markOf(20), b: markOf(30), dl: settings.deloadW, at: settings.deloadAt, mw: settings.maintWk, k45: dayKey(45), out: wearOut(20) })`));
  check("night marks come from the sheet", r.a.alc === 1 && r.a.tz === 4 && r.b.heat === 1 && r.out === true, r);
  check("an accepted deload week comes back", (r.dl || []).includes(6) && r.at && r.at[6], r.dl);
  check("a maintenance week comes back with its 7 days", r.mw && r.mw.from === r.k45 && r.mw.to > r.mw.from, r.mw);
  check("the read sends no write", !h.writes.some(x => /Daily!BM/.test(x)));
  check("no errors (read)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // 3. once per sheet, what the phone holds goes up; no column = no write
  const marks = { "2027-01-10": { alc: 1 }, "2027-01-12": { tz: -5 } };
  h = await open({ now: NOW, token: true, settings: { source: "Garmin", deloadW: [6] }, ls: Object.assign({ "gl.marks": marks }, G) });
  await h.ev("marksSync()"); await h.page.waitForTimeout(400); await h.ev("marksSync()"); await h.page.waitForTimeout(300);
  w = h.writes.filter(x => /Daily!BM/.test(x));
  check("old phone marks are sent once", w.length === 1 && /"alc"/.test(w[0]) && /"tz-5"/.test(w[0]) && /dl6/.test(w[0]), w.length);
  await h.browser.close();
  h = await open({ now: NOW, token: true, settings: { source: "Garmin" }, ls: { "gl.marks": marks }, mut: D => fill(D, 46, (k, put) => { put("U", 60); put("V", 50); }) });
  await h.ev("marksSync()"); await h.page.evaluate(() => document.querySelector('[data-rec="alcnext"][data-v="1"]').click()); await h.page.waitForTimeout(400);
  check("sheet without the column: marks stay on the phone, nothing is written", !h.writes.some(x => /Daily!BM/.test(x)) && await h.ev("markOf(dailyIndexFor(today0()) + 1).alc === 1"));
  check("no errors (fallback)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
