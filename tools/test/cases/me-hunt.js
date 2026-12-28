/* Me page and Feedback hunt (Kyle 22 Dec: break-the-app playbooks, hostile input and chaotic users).
   Each check follows the input to the screen, local storage, the writes to the sheet, what later reads it, and a reload. */
const { open, check } = require("../lib");
const fs = require("fs"), os = require("os"), path = require("path"), { execSync } = require("child_process");
const set = (h, sel, val) => h.page.evaluate(([sel, val]) => { const el = document.querySelector(sel); el.value = val; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, val]);
const fbOpen = h => h.page.evaluate(() => document.querySelector("[data-act=feedback]").click()).then(() => h.page.waitForTimeout(150));
const fbType = (h, t) => h.page.evaluate(t => { const b = document.getElementById("fbtext"); b.value = t; b.dispatchEvent(new Event("input", { bubbles: true })); }, t);
const fbRows = h => h.writes.map(w => { try { return JSON.parse(w).values || []; } catch (_) { return []; } }).flat().filter(r => r && r.length === 5);
(async () => {
  /* 1. Height is checked by nutrition-inputs.js (PR 386), so it is not tested twice here. */
  /* 2. Feedback Send: 10 fast taps sent 10 rows to the sheet and 10 notes to the form. */
  { const h = await open({ hash: "#today", token: true }); await fbOpen(h);
    await fbType(h, "rage tap note");
    await h.page.evaluate(() => { const b = document.querySelector("[data-act=fbsend]"); for (let i = 0; i < 10; i++) b.click(); });
    await h.page.waitForTimeout(1200);
    const n = fbRows(h).filter(r => r[4] === "rage tap note").length;
    check("10 fast taps on Send write one Feedback row", n === 1, { rows: n });
    await h.browser.close(); }
  /* 3. Feedback on a slow network: the note was kept on the phone only after the send failed, so closing the app lost it. */
  { const h = await open({ hash: "#today", token: true }); h.state.mode = "hang"; await fbOpen(h);
    await fbType(h, "slow network note"); await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(400);
    const q = await h.ev(`ls.get("gl.fbq", []).map(r => r[4])`);
    check("a note waiting on a slow send is already kept on the phone", q.includes("slow network note"), q);
    await h.browser.close(); }
  /* 4. 1 MB paste: Google refuses a cell over 50,000 characters, so the note stuck in the queue and blocked every later note. */
  { const h = await open({ hash: "#today", token: true, sheet: true });
    await h.page.route(/sheets\.googleapis/, r => { const b = r.request().postData() || ""; if (r.request().method() !== "GET" && JSON.parse(b).values?.some(v => v.some(c => String(c).length > 50000))) return r.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"message":"Your input contains more than the maximum of 50000 characters in a single cell."}}' }); return r.fallback(); });
    await fbOpen(h); await fbType(h, "W".repeat(1 << 20)); await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(800);
    await fbOpen(h); await fbType(h, "short note after"); await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(800);
    const rows = fbRows(h), q = await h.ev(`ls.get("gl.fbq", []).length`);
    check("a 1 MB paste is cut to fit one cell, and the next note still sends", rows.some(r => r[4] === "short note after") && rows.every(r => r[4].length <= 5000) && rows.filter(r => /^W/.test(r[4])).length === 1 && q === 0, { sent: rows.map(r => r[4].length), queued: q });
    await h.browser.close(); }
  /* 5. Invisible notes: zero-width and right-to-left marks only were sent as an empty-looking row. */
  for (const t of ["\u200B\u200B", "\u202E\u202C", " \u2060 \uFEFF "]) {
    const h = await open({ hash: "#today", token: true }); await fbOpen(h); await fbType(h, t);
    await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(400);
    check(`an invisible note ${JSON.stringify(t)} is not sent`, fbRows(h).length === 0 && (await h.ev(`ls.get("gl.fbq", []).length`)) === 0);
    await h.browser.close();
  }
  { // emoji, Zalgo, RTL text inside a real note and a formula reach the sheet unchanged (RAW write, no formula)
    const t = "Z̸̢̛̛̝͍̺̟ timer 👨‍👩‍👧‍👦 \u202Eabc\u202C =IMPORTXML(\"x\",\"//a\")";
    const h = await open({ hash: "#today", token: true }); await fbOpen(h); await fbType(h, t);
    await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(500);
    const raw = fbRows(h).some(r => r[4] === t);
    check("emoji, Zalgo, RTL and =formula text reach the Feedback tab as plain text", raw);
    await h.browser.close(); }
  /* 6. Draft: a note typed, then the tab discarded (or a tap on X), came back empty. */
  { const h = await open({ hash: "#today", token: true }); await fbOpen(h); await fbType(h, "3 minutes of typing");
    await h.page.reload(); await h.page.waitForTimeout(500); await fbOpen(h);
    const a = await h.page.evaluate(() => document.getElementById("fbtext").value);
    await h.page.evaluate(() => document.querySelector("[data-act=fbclose]").click()); await h.page.waitForTimeout(100); await fbOpen(h);
    const b = await h.page.evaluate(() => document.getElementById("fbtext").value);
    await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(500); await fbOpen(h);
    const c = await h.page.evaluate(() => document.getElementById("fbtext").value);
    check("a feedback draft survives a reload and the X, and clears after Send", a === "3 minutes of typing" && b === a && c === "", { a, b, c });
    await h.browser.close(); }
  /* 7. Voice note: text typed while the mic listened was wiped by the next speech result. */
  { const h = await open({ hash: "#today", token: true });
    await h.page.evaluate(() => { class SR { constructor() { window.__sr = this; } start() {} stop() { setTimeout(() => this.onend && this.onend(), 5); } } window.SpeechRecognition = SR; });
    await fbOpen(h); await h.page.evaluate(() => document.querySelector("[data-a=fbmic]").click());
    const res = (list, i) => h.page.evaluate(([list, i]) => window.__sr.onresult({ resultIndex: i, results: list.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })) }), [list, i]);
    await res([["the timer is wrong", true]], 0);
    await h.page.evaluate(() => { const b = document.getElementById("fbtext"); b.value += " on squats"; b.dispatchEvent(new Event("input", { bubbles: true })); });
    await res([["the timer is wrong", true], [" and slow", false]], 1);
    const v = await h.page.evaluate(() => document.getElementById("fbtext").value);
    check("typing while the mic listens keeps the typed words", /on squats/.test(v) && /and slow/.test(v), v);
    await h.page.evaluate(() => window.__sr.onerror({ error: "aborted" }));
    const say = await h.page.evaluate(() => document.querySelector(".fbsay").textContent);
    check("a call that stops the mic says the text is kept", /kept/.test(say), say);
    await h.browser.close(); }
  /* 7b. Phone in and out of the background while the mic listens (T43). A phone can cut the mic and never say so: the button
     then stayed on "Listening" and no tap could start it again. */
  { const h = await open({ hash: "#today", token: true });
    await h.page.evaluate(() => { window.__all = []; class SR { constructor() { window.__all.push(this); } start() {} stop() {} } window.SpeechRecognition = SR; });
    const tap = () => h.page.evaluate(() => document.querySelector("[data-a=fbmic]").click());
    const talk = (i, t) => h.page.evaluate(([i, t]) => window.__all[i]?.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }), [i, t]);
    const on = () => h.page.evaluate(() => document.querySelector(".fbmic").classList.contains("on"));
    await fbOpen(h); await tap(); await talk(0, "the timer is wrong");
    await h.page.evaluate(() => { for (let i = 0; i < 60; i++) { const hid = i % 2 === 0; Object.defineProperty(document, "hidden", { configurable: true, get: () => hid }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => hid ? "hidden" : "visible" }); document.dispatchEvent(new Event("visibilitychange")); } });
    const kept = await h.ev(`ls.get("gl.fbdraft", "")`); await tap(); const off = await on(); await tap(); const again = await on();
    await h.page.evaluate(() => { window.__all[0].onerror({ error: "aborted" }); window.__all[0].onend(); }); const still = await on();   // the old mic reports late
    await talk(1, "on squats"); const v = await h.page.evaluate(() => document.getElementById("fbtext").value.trim());
    check("30 trips to the background keep the spoken text, and a mic the phone cut silently starts again", kept.trim() === "the timer is wrong" && !off && again && still && v === "the timer is wrong on squats", { kept, off, again, still, v });
    await h.browser.close(); }
  /* 8. Name: no length limit (1 MB went to the App settings tab), invisible or reversing characters as the avatar letter. */
  for (const [inp, ini] of [["A".repeat(1 << 20), "A"], ["\u202Eevil\u202C Bob", "EB"], ["   \u200B  ", "M"], ["👨‍👩‍👧‍👦 Kyle", "👨‍👩‍👧‍👦K"], ["Z̸̢̛̛̝͍̺̟̗̬͍̗͓̹̥̟͖̤͓̥̝̫̼̏̓̈́ Smith", "Z̸̢S"]]) {
    const h = await open({ hash: "#me/profile" }); await set(h, "#pName", inp); await h.page.waitForTimeout(100);
    const r = await h.ev(`({ n: settings.name, ls: JSON.parse(localStorage.getItem("gl.settings")).name, i: initialsOf(settings.name, "M") })`);
    check(`name ${JSON.stringify(inp.slice(0, 12))}${inp.length > 12 ? "…" : ""} is cleaned and the avatar reads "${ini}"`, r.n.length <= 60 && (r.ls || "") === r.n && !/[\u200B\u202A-\u202E\u2066-\u2069]/.test(r.n) && [...r.n].filter(c => /\p{M}/u.test(c)).length <= 40 && r.i === ini, { len: r.n.length, i: r.i });
    await h.browser.close();
  }
  /* 9. Sheet ID: a pasted sheet link or garbage was saved as the ID, so every read and write went to a sheet that does not exist. */
  for (const [inp, want] of [["https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdEFGH/edit#gid=0", "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdEFGH"], ["  1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdEFGH \n", "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdEFGH"], ["none", null], ["", null], ["Z̸̢̛̛̝͍̺̟̗", null]]) {
    const h = await open({ hash: "#me/app", settings: { sheetId: "1OldOldOldOldOldOldOldOldOldOldOldOldOldOldO" } }); await set(h, "#pSheet", inp); await h.page.waitForTimeout(150);
    const r = await h.ev(`({ s: settings.sheetId, ls: JSON.parse(localStorage.getItem("gl.settings")).sheetId, msg: (document.getElementById("pSheet").closest(".f").querySelector(".fx") || {}).textContent || "" })`);
    check(`sheet ID ${JSON.stringify(inp.slice(0, 30))} -> ${want ? "the ID" : "refused, old ID kept"}`, want ? r.s === want && r.ls === want : r.s === "1OldOldOldOldOldOldOldOldOldOldOldOldOldOldO" && r.msg.length > 10, r);
    await h.browser.close();
  }
  /* 10. "Sign out and clear" wiped the phone at one tap, with an unsent feedback note waiting. */
  { const h = await open({ hash: "#me/app", token: true }); let asked = ""; h.page.on("dialog", d => { asked = d.message(); d.dismiss(); });
    await h.ev(`ls.set("gl.fbq", [["t", "v", "w", "k", "unsent note"]])`);
    await h.page.evaluate(() => document.querySelector("[data-act=signoutall]").click()); await h.page.waitForTimeout(600);
    const left = await h.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("gl.")).length);
    check("Sign out and clear asks first, names the unsent note, and a No keeps everything", /1 /.test(asked) && left > 5, { asked, left });
    await h.browser.close(); }
  /* 11. Exports. Daily CSV: a value with a comma opened a quote that never closed. Sets CSV: a note starting with = ran as a formula in Excel. */
  { const h = await open({ hash: "#me/import" });
    const r = await h.ev(`(async () => { const i = 0; D.daily[i] = D.daily[i] || []; D.daily[i][colIdx("BK")] = 'sore, tired "really"';
      const x = rows.find(y => y.s && y.s.length); x.s[0].reps = 8; x.s[0].rir = 2; x.notes = '=HYPERLINK("http://evil","x")';
      await impApiLoad(); return { daily: __imp("dailyCsv()"), sets: __imp("setsCsv()") }; })()`).catch(e => ({ err: String(e) }));
    if (r.err) check("export check ran", false, r.err); else {
      const parse = t => { const out = []; let row = [], cell = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; } else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell); out.push(row); row = []; cell = ""; } else cell += c; } row.push(cell); out.push(row); return out; };
      const d = parse(r.daily), w = d[0].length;
      check("daily CSV: a value with a comma and quotes stays in its own cell", d.every(x => x.length === w) && d.some(x => x.includes('sore, tired "really"')), { cols: d.map(x => x.length) });
      const s = parse(r.sets), cell = s.flat().find(c => /HYPERLINK/.test(c));
      check("sets CSV: a note starting with = cannot run as a formula", cell && !/^[=+\-@]/.test(cell), cell);
    }
    await h.browser.close(); }
  /* 12. History import: impossible sets (29 Feb 2026, 1969, a future year, reps 2147483648, reps -8, weight 1e9) went into History. */
  { const h = await open({ hash: "#me/import" });
    const csv = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps,Notes\n2026-12-15 10:00:00,W1,Bench Press,1,80,8,\n2026-02-29 10:00:00,W1,Bench Press,1,80,8,\n1969-12-31 10:00:00,W1,Bench Press,1,80,8,\n2039-01-20 10:00:00,W1,Bench Press,1,80,8,\n2026-12-14 10:00:00,W1,Bench Press,1,80,2147483648,\n2026-12-14 10:00:00,W1,Bench Press,2,80,-8,\n2026-12-14 10:00:00,W1,Bench Press,3,1e9,8,\n';
    const csv2 = 'Date,Exercise,Weight,Reps,RPE\n2026-12-15,Squat,100,5,8/10\n';
    const r = await h.imp(`histClean(histRows(${JSON.stringify(csv)}, "kg").rows)`).catch(e => ({ err: String(e) }));
    check("history import keeps the real set and drops 6 impossible ones", r.rows && r.rows.length === 1 && r.rows[0][0] === "2026-12-15" && r.dropped === 6, r);
    const r2 = await h.imp(`histClean(histRows(${JSON.stringify(csv2)}, "kg").rows)`);
    check("review: an RPE written as 8/10 is blanked and the set is kept", r2.rows.length === 1 && r2.rows[0][9] === "", r2);
    await h.browser.close(); }
  /* 13. Wearable zip bomb: a 300 MB file packed in a small zip was unpacked in full on the phone. */
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gnbomb-")), z = path.join(dir, "bomb.zip");
    execSync(`head -c 300000000 /dev/zero > "${dir}/sleeps.csv" && cd "${dir}" && zip -q -9 bomb.zip sleeps.csv && rm sleeps.csv`);
    const h = await open({ hash: "#me/wear", token: true, settings: { source: "Whoop" } });
    await h.page.setInputFiles("#whoopFile", z);
    let st = ""; for (let i = 0; i < 30; i++) { await h.page.waitForTimeout(300); st = await h.page.evaluate(() => document.getElementById("whoopStatus").textContent); if (st && !/Reading/.test(st)) break; }
    const mem = await h.page.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
    check("a zip that unpacks to 300 MB is refused before it is unpacked", /too big/i.test(st) && mem < 150e6, { st, mb: Math.round(mem / 1e6) });
    await h.browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  /* 14. Birth date out of range was put back with no word. (Week 1 start is checked by PR 385's test.) */
  for (const [inp, re] of [["2030-01-01", /future/], ["2016-01-01", /13/], ["1800-01-01", /year/]]) {
    const h = await open({ hash: "#me/profile", now: "2026-12-22T10:00:00" }); await set(h, "#pAge", inp); await h.page.waitForTimeout(100);
    const msg = await h.page.evaluate(() => (document.getElementById("pAge").closest(".f").querySelector(".fx") || {}).textContent || "");
    check(`birth date ${inp} is refused with a reason`, re.test(msg) && !(await h.ev("settings.dob")), msg);
    await h.browser.close();
  }
  /* 15. Settings search: a question typed as a sentence found nothing. */
  for (const [q, want] of [["how do I change my weight unit", "Weight unit"], ["where can i delete all my data", "Delete my Gym Nut data"], ["make it dark please", "Light or dark"]]) {
    const h = await open({ hash: "#me" }); await set(h, "#meQ", q); await h.page.waitForTimeout(100);
    const seen = await h.page.evaluate(() => [...document.querySelectorAll("details.msec:not([hidden]) .secbody > :not(.mhide) label")].map(l => l.textContent));
    check(`settings search "${q}" finds ${want}`, seen.some(t => t.startsWith(want)), seen.slice(0, 4));
    await h.browser.close();
  }
  /* 16. Light / Dark tapped twice fast: the skipped page wipe threw an error, which went out as an error report. */
  { const h = await open({ hash: "#me/look", settings: { errReports: "1" } });
    await h.page.evaluate(() => { const c = [...document.querySelectorAll('[data-act=theme], .chips button')].filter(b => /^(Light|Dark)$/.test(b.textContent.trim())); for (let i = 0; i < 6; i++) c[i % 2].click(); });
    await h.page.waitForTimeout(800);
    check("Light and Dark tapped 6 times fast throw no error", h.errs.length === 0, h.errs);
    await h.browser.close(); }
  /* Review findings (hq:review, 22 Dec). */
  { // a load typed as "1e20" (now read as 1e20, not 120) must not loop for ever over plates
    const h = await open({ hash: "#me" });
    const t0 = Date.now(), r = await h.ev(`(() => { const x = rows.find(y => machOf(mk(y)).bar != null) || rows[0]; machOf(mk(x)).bar = machOf(mk(x)).bar ?? 20; return platesLine(x, 1e20); })()`);
    check("review: a load of 1e20 draws no plate line and returns at once", r === "" && Date.now() - t0 < 3000, { ms: Date.now() - t0 });
    await h.browser.close(); }
  { // Send while the mic still listens: the last speech result must not bring the note back as a draft
    const h = await open({ hash: "#today", token: true });
    await h.page.evaluate(() => { class SR { constructor() { window.__sr = this; } start() {} stop() { const r = this.onresult; setTimeout(() => { r && r({ resultIndex: 0, results: [Object.assign([{ transcript: "late words" }], { isFinal: true })] }); this.onend && this.onend(); }, 5); } } window.SpeechRecognition = SR; });
    await fbOpen(h); await h.page.evaluate(() => document.querySelector("[data-a=fbmic]").click());
    await h.page.evaluate(() => window.__sr.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: "the timer froze" }], { isFinal: true })] }));
    await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); await h.page.waitForTimeout(1200); await fbOpen(h);
    const v = await h.page.evaluate(() => document.getElementById("fbtext").value);
    check("review: a note sent while the mic listens is not kept as a draft", v === "" && fbRows(h).filter(r => /timer froze/.test(r[4])).length === 1, { v, n: fbRows(h).length });
    await h.browser.close(); }
  { // a hung send ends after 15 s, so a later note is not stuck behind it
    const h = await open({ hash: "#today", token: true, sheet: true }); h.state.mode = "hang";   // the sheet answers reads: after a send with no answer the app reads the Feedback tab first
    await h.ev(`sendFeedback(["t", "v", "w", "k", "n1"]); 1`); await h.page.waitForTimeout(300); h.state.mode = "ok";
    await h.page.waitForTimeout(16000); await h.ev(`sendFeedback(["t", "v", "w", "k", "n2"]).then(ok => window.__ok = ok); 1`); await h.page.waitForTimeout(800);
    const r = await h.ev(`({ ok: window.__ok, q: ls.get("gl.fbq", []).length })`);
    check("review: after a hung send, the next note and the waiting one both send", r.ok === true && r.q === 0 && fbRows(h).map(x => x[4]).join() === "n1,n2", { r, rows: fbRows(h).map(x => x[4]) });
    await h.browser.close(); }
  { // coach view sends nothing, so it must not empty the queue and say "sent"
    const h = await open({ hash: "#today", token: true, ls: { "gl.cview": "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdEFGH" } });
    const r = await h.ev(`sendFeedback(["t", "v", "w", "k", "coach note"]).then(ok => ({ ok, q: ls.get("gl.fbq", []).length }))`);
    check("review: in coach view a note stays queued", r.ok === false && r.q === 1, r);
    await h.browser.close(); }
  { // a new sheet ID while changes for the old sheet still wait: they must not land in the new sheet
    const h = await open({ hash: "#me/app", token: true, settings: { sheetId: "1OldOldOldOldOldOldOldOldOldOldOldOldOldOldO" } }); h.state.mode = "offline";
    const urls = []; h.page.on("request", q => { if (/sheets\.googleapis/.test(q.url()) && q.method() !== "GET") urls.push(q.url()); });
    let asked = ""; h.page.on("dialog", d => { asked = d.message(); d.dismiss(); });
    await h.ev(`enqueue([{ range: "Daily!B5", values: [["old sheet value"]] }]); 1`); await h.page.waitForTimeout(300); h.state.mode = "offline";
    await set(h, "#pSheet", "https://docs.google.com/spreadsheets/d/1NewNewNewNewNewNewNewNewNewNewNewNewNewNewN/edit"); await h.page.waitForTimeout(600);
    h.state.mode = "ok"; await h.ev(`flush().catch(() => 0)`); await h.page.waitForTimeout(400);
    const r = await h.ev(`({ s: settings.sheetId, q: queue.length })`);
    check("review: changes waiting for the old sheet are never written into a new sheet", /not in your old sheet/.test(asked) && r.s.startsWith("1Old") && !urls.some(u => /1New/.test(u)), { asked, r, urls });
    await h.browser.close(); }
  { // CSV: leading spaces before = and a name-less header
    const h = await open({ hash: "#me", settings: { name: "" }, ls: { "gl.email": "" } });
    const c = await h.imp(`[csvCell(" =1+1"), csvCell("\\u00a0=1+1"), csvCell("-5"), csvCell("8")]`);
    check("review: a formula after leading spaces is kept as text in CSV", c[0].startsWith("'") && c[1].startsWith("'") && c[2] === "-5" && c[3] === "8", c);
    const sub = await h.page.evaluate(() => document.querySelector("#top .sub").textContent);
    check("PC hunter: with no name, the Me header has no leading dot", !/^\s*·/.test(sub), sub);
    await h.browser.close(); }
  { // gym name in Me: invisible marks only, and Zalgo with RTL override
    const h = await open({ hash: "#me/gyms" });
    const add = v => h.page.evaluate(v => { const i = document.getElementById("meGym"); i.value = v; document.querySelector("[data-act=gymaddme]").click(); }, v).then(() => h.page.waitForTimeout(150));
    await add("\u200B\u202E \u2060"); const n0 = await h.ev("gyms().length");
    await add("\u202EZ̸̢̛̛̝͍̺̟̗̬ Gym"); const g = await h.ev("gyms().map(x => x.name)");
    check("Me gyms: an invisible name adds no gym; marks are taken out of a real one", n0 === 0 && g.length === 1 && !/[\u202E\u200B]/.test(g[0]) && [...g[0]].filter(c => /\p{M}/u.test(c)).length <= 2, { n0, g });
    await h.browser.close(); }
  { // CI review: "1e9" typed as a Train load must not log a billion kg (num() reads scientific notation as no number)
    const h = await open({ hash: "#me" });
    const r = await h.ev(`[num("1e9"), num("1E+05"), num("80"), num("80,5"), num("£50")]`);
    check("review: num() refuses 1e9 and 1E+05 and still reads 80, 80,5 and £50", r[0] === null && r[1] === null && r[2] === 80 && r[3] === 80.5 && r[4] === 50, r);
    await h.browser.close(); }
})();
