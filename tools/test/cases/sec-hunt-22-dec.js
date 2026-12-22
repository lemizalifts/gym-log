/* Security hunt 22 Dec. Each check failed on main 0e46cd4 and passes with the fix.
   1. A note longer than Google's 50,000-character cell limit no longer jams the save queue (later sets still save); no null bytes are sent.
   2. The CSV export keeps text that starts with = + - @ as text.
   3. A wearable file cannot write formulas to the sheet, and a "date" of __proto__ does not change every object.
   4. A zip that unpacks to more than the limit is refused before it is unpacked.
   5. A machine QR link carries only a Drive or YouTube demo clip.
   6. A #log/ link from outside asks before it logs; the account's own link (with its key) logs at once.
   7. A gym id from the sheet stays a plain id (it is put in an HTML attribute).
   8. w.html (the shared-workout page) has a script policy that matches its one inline script.
   9. A broken item in the stored queue does not hold back later saves (verifier case, 22 Dec). */
const { open, check, logSet } = require("../lib.js");
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const W = (h, ms) => h.page.waitForTimeout(ms || 400);
const bad = s => /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s);

(async () => {
  // 1. oversized note: Google answers 400 to a cell over 50,000 characters, as the real API does
  // a write queued by an older version with an oversized cell sits first in the queue
  let h = await open({ token: true, hash: "#train", now: "2026-12-14T09:00:00", mode: "offline", ls: { "gl.queue": [{ data: [{ range: "Log!G300", values: [["x".repeat(60000)]] }], t: 1 }] } }), p = h.page;
  h.state.mode = "ok";
  const sent = [];
  await p.route(/sheets\.googleapis\.com/, r => {
    if (r.request().method() === "GET") return r.fallback();   // lib.js answers the row check, and no other read
    const body = r.request().postData() || "", j = JSON.parse(body), cells = (j.data || []).flatMap(d => (d.values || []).flat()).map(String);
    if (cells.some(c => c.length > 50000)) return r.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"message":"Your input contains more than the maximum of 50000 characters in a single cell."}}' });
    sent.push(body); r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  const i0 = await h.ev("rows.indexOf(dayRows(week, day)[0])");
  await p.evaluate(i => { const n = document.querySelector(`.card[data-i="${i}"] [data-a=notes]`); n.value = "War and Peace. ".repeat(4300) + "\u0000end"; n.dispatchEvent(new Event("change", { bubbles: true })); }, i0); await W(h, 800);
  await logSet(h, i0, 0, 8, 2, 100); await W(h, 1200);
  const q1 = await h.ev("queue.length");
  check("1. a 64,000-character note (and one queued by an older version) does not jam the queue: the set after it reaches the sheet", q1 === 0 && sent.some(b => /"8"/.test(b)), { waiting: q1, sent: sent.length });
  check("1. no cell sent is over 50,000 characters or holds a null byte", sent.every(b => !bad(JSON.parse(b).data.flatMap(d => d.values.flat()).join(""))), sent.length);
  check("1. no page errors", !h.errs.length, h.errs.slice(0, 3));
  // the app's own formulas (hard-set count, weekly sums) and numbers reach the sheet unchanged
  sent.length = 0;
  const own = await h.ev(`[HARDW(301), "=SUMPRODUCT((A2:A9=\\"x\\")*1)", "=IF(B3>0,B3,\\"\\")", "-2.5", 82.5, "Line one\\nline two\\ttab"]`);
  await h.ev(`enqueue([{ range: "Log!Z301:AE301", values: [${JSON.stringify(own)}] }])`); await W(h, 800);
  const got = sent.map(b => JSON.parse(b).data.find(d => d.range === "Log!Z301:AE301")).find(Boolean);
  check("1. the app's own formulas, numbers and line breaks are sent exactly as written", !!got && JSON.stringify(got.values[0]) === JSON.stringify(own), got && got.values[0]);

  // 2. CSV export
  await h.ev(`rows[${i0}].notes = "=HYPERLINK(\\"https://example.invalid\\",\\"x\\")"`);
  await h.ev(`D.daily[dailyIndexFor(today0())][colIdx("BK")] = "=HYPERLINK(\\"https://example.invalid\\",\\"hi\\"), then more"`);
  const dcsv = await h.imp("dailyCsv()");
  check("2. the daily CSV keeps a note that starts with = as text and closes its quotes", /"'=HYPERLINK\(""https:\/\/example.invalid"",""hi""\), then more"/.test(dcsv), dcsv.split("\n").find(l => /HYPERLINK/.test(l)));
  const csv = await h.imp("setsCsv()"), cells = csv.split("\n").slice(1).flatMap(l => l.split(","));
  check("2. no CSV cell starts with = + - or @ (except plain numbers)", cells.every(c => !/^"?[=+@]/.test(c) && !/^"?-(?!\d+(\.\d+)?"?$)/.test(c)), cells.filter(c => /^"?[=+\-@]/.test(c)).slice(0, 3));
  check("2. the note is kept, as text", /'=HYPERLINK/.test(csv));

  // 3. wearable import
  await h.ev(`Object.keys(Object.prototype).length`);
  await h.imp(`whoopRows({ "physiological_cycles.csv": "Wake onset,Recovery score %,Heart rate variability (ms)\\n__proto__,55,60\\n" })`);
  await h.imp(`garminRows({ "sleep.json": JSON.stringify([{ calendarDate: "__proto__", deepSleepSeconds: 3600 }]) })`);
  check("3. a date of __proto__ in a Whoop or Garmin file does not add keys to every object", await h.ev("({}).T === undefined && ({}).U === undefined && ({}).AJ === undefined"), await h.ev("Object.keys(Object.getPrototypeOf({}))"));
  sent.length = 0;
  const d0 = await h.ev("isoOf(dateForIndex(dailyIndexFor(today0())))");
  await h.ev(`ls.set("gl.whoopOverwrite", true); importWhoop(new File(["Wake onset,Recovery score %,Heart rate variability (ms)\\n${d0} 07:00:00,=IMAGE(\\"https://example.invalid/x\\"),\\u0001+1+1\\n"], "physiological_cycles.csv"))`); await W(h, 1200);
  const all = sent.join(" ");
  check("3. wearable values that look like formulas are written as text", /'=IMAGE/.test(all) && /'\+1\+1/.test(all) && !/"=IMAGE/.test(all.replace(/\\"/g, "")), all.slice(0, 300));
  await h.browser.close();

  // 4. zip bomb: a 70 MB file of zeros packs to about 70 KB
  const ff = require("../../../vendor/fflate.min.js"), dir = fs.mkdtempSync("/tmp/gn-sec-"), zf = path.join(dir, "whoop.zip"), xf = path.join(dir, "plan.xlsx");
  const big = ff.zipSync({ "physiological_cycles.csv": new Uint8Array(70e6) }, { level: 1 }); fs.writeFileSync(zf, big);
  fs.writeFileSync(xf, ff.zipSync({ "xl/sharedStrings.xml": new Uint8Array(70e6) }, { level: 1 }));
  h = await open({ token: true, hash: "#me", settings: { source: "Whoop", wearable: "Whoop" } }); p = h.page;
  const t0 = Date.now(); const z1 = await h.ev(`(async () => { const f = new File([new Uint8Array(${JSON.stringify([...big])})], "whoop.zip"); await importWhoop(f); return whoopMsg; })()`);
  check("4. a wearable zip that unpacks to 70 MB is refused with a sentence", /too big/.test(z1), [z1, Date.now() - t0 + " ms"]);
  const z2 = await h.ev(`(async () => { const b = new Uint8Array(${JSON.stringify([...fs.readFileSync(xf)])}); await importHistory(new File([b], "plan.xlsx")); return histMsg; })()`);
  check("4. an Excel file that unpacks to 70 MB is refused before it is unpacked", /too big/.test(z2), z2);
  const pic = ff.zipSync({ "xl/workbook.xml": ff.strToU8("<workbook/>"), "xl/media/image1.png": new Uint8Array(45e6) }, { level: 1 });
  const z4 = await h.ev(`(async () => { try { await impApiLoad(); await __imp("xlsxTabs")(new File([new Uint8Array(${JSON.stringify([...pic])})], "plan.xlsx")); return "opened"; } catch (e) { return e && e.msg || String(e); } })()`);
  check("4. an Excel file with a 45 MB picture still opens (only its XML counts)", z4 === "opened", z4);
  const ok = ff.zipSync({ "physiological_cycles.csv": ff.strToU8("Wake onset,Recovery score %\n2026-12-14 07:00:00,55\n"), "big/activity.fit": new Uint8Array(50e6) }, { level: 1 });
  const z3 = await h.ev(`(async () => { const f = new File([new Uint8Array(${JSON.stringify([...ok])})], "export.zip"); await importWhoop(f); return whoopMsg; })()`);
  check("4. a normal export with large non-text files (Garmin .fit) is still read", !/more than/.test(z3) && !/Could not read/.test(z3), z3);
  check("4. no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close(); fs.rmSync(dir, { recursive: true, force: true });

  // 5. machine QR link
  h = await open({ token: true, hash: "#train" });
  const link = (demo) => h.ev(`machParse(b64u(JSON.stringify([1, "Leg press", "", 1, 0, 5, "", "", "", "", "", ${JSON.stringify(demo)}, []]))).demo`);
  check("5. a QR link's demo to any other site is dropped", (await link("https://example.invalid/login")) === "");
  check("5. a QR link's Drive or YouTube demo is kept", (await link("https://www.youtube.com/watch?v=abc123")) === "https://www.youtube.com/watch?v=abc123" && (await link("https://drive.google.com/file/d/abcdefghijklmnopqrstuvwxyz/view")) !== "");
  await h.browser.close();

  // 6. #log/ links
  for (const [name, own, accept, want] of [["a link from outside, cancelled", false, false, false], ["a link from outside, confirmed", false, true, true], ["the account's own link", true, null, true]]) {
    h = await open({ token: true, hash: "#today", now: "2026-12-14T09:00:00", settings: { qkey: "abcdefghij" } }); p = h.page; let asked = 0;
    p.on("dialog", d => { asked++; accept ? d.accept() : d.dismiss(); });
    await p.evaluate(k => { location.hash = "#log/" + k + "90x7@2"; }, own ? "abcdefghij/" : ""); await W(h, 1000);
    const logged = await h.ev("dayRows(1, 'D1').some(x => x.s.some(z => z.reps === '7' && z.load === '90'))");
    check(`6. ${name}: ${want ? "logged" : "not logged"}${own ? " with no question" : " after a question"}`, logged === want && (own ? asked === 0 : asked === 1), { logged, asked });
    await h.browser.close();
  }
  h = await open({ token: true, hash: "#me/quick" });
  const shown = await h.ev("quickRows()"), key = await h.ev("settings.qkey");
  check("6. Me shows the log link with this account's key", key && key.length >= 8 && shown.includes("#log/" + key + "/80x10@2"), key);
  await h.browser.close();

  // 7. gyms from the sheet
  h = await open({ token: true, hash: "#me" });
  check("7. a gym id from the sheet keeps only letters, numbers, - and _", (await h.ev(`gymOfRow(['g1"><b x=1>', "Gym", "", "", ""]).id`)) === "g1bx1");
  check("7. no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 8. w.html policy
  const wh = fs.readFileSync(path.join(__dirname, "..", "..", "..", "w.html"), "utf8"), sc = wh.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash = crypto.createHash("sha256").update(sc).digest("base64"), pol = (wh.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || "";
  check("8. w.html has a script policy with the hash of its inline script", pol.includes("'sha256-" + hash + "'") && !/unsafe-inline[^;]*;?\s*$/.test(pol.split("script-src")[1]?.split(";")[0] || ""), pol.slice(0, 120));
  h = await open({ csp: true, hash: "#today" }); p = h.page;
  const viol = []; p.on("console", m => { if (/Content Security Policy/.test(m.text())) viol.push(m.text()); });
  const data = Buffer.from(JSON.stringify({ n: "Push", ex: [["Bench press", 3, "8-12", "1-2", ""]] })).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await p.goto("http://gn.test/w.html#" + data); await W(h, 400);
  check("8. w.html still draws a shared workout under its policy", (await p.evaluate(() => !!document.querySelector("#out .row") && /Bench press/.test(document.body.textContent))) && !viol.length, viol.slice(0, 2));
  await h.browser.close();

  // 9. a broken item in the stored queue (from a crash or a hand edit) does not hold back later saves
  for (const bad of [null, [null], "x", undefined]) {
    h = await open({ token: true, hash: "#today", ls: { "gl.queue": [bad === undefined ? { t: 1 } : { data: bad, t: 1 }] } });
    await h.ev(`enqueue([{ range: "Daily!C7", values: [["81.5"]] }])`); await W(h, 800);
    const left = await h.ev("queue.length"), sentC7 = h.writes.some(w => /Daily!C7/.test(typeof w === "string" ? w : JSON.stringify(w)));
    check(`9. a stored queue item with data ${JSON.stringify(bad === undefined ? "missing" : bad)} does not stop the next save`, left === 0 && sentC7, { left, sentC7 });
    await h.browser.close();
  }
})();
