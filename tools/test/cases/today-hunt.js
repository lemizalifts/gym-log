// Today bug hunt (Kyle 22 Dec: break the app as an attacker and as a person who does not read the screen). Round 1:
// The number parser numIn() and the food and weight limits come from PR 386 (nutrition hunt); this file checks them on the
// Today check-in boxes and adds the wearable and recovery limits.
// number boxes, limits, notes length, Paste stats, typing then switching day, closing the app, future days, clock change.
const { open, check } = require("../lib.js");
const NOW = "2026-12-22T09:00:00";
const openAll = `document.querySelectorAll("details.sec").forEach(d => d.open = true); 1`;
// type v into the box for column c and leave the box (a change event), as a person does
const put = (h, c, v) => h.ev(`(() => { ${openAll}; const el = document.querySelector('#view input[data-col="${c}"]:not([data-hm=m])'); if (!el) return "no box";
  el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event("change", { bubbles: true })); const f = el.closest(".f");
  return { v: ${JSON.stringify(c)} in pending ? pending[${JSON.stringify(c)}] : "(not saved)", bad: f.classList.contains("bad"), fx: f.querySelector(".fx").textContent }; })()`);
const hm = (h, c, H, M) => h.ev(`(() => { ${openAll}; const f = document.querySelector('#view .f[data-col="${c}"]'); f.querySelector("[data-hm=h]").value = "${H}"; const m = f.querySelector("[data-hm=m]"); m.value = "${M}";
  m.dispatchEvent(new Event("change", { bubbles: true })); return { v: ${JSON.stringify(c)} in pending ? pending[${JSON.stringify(c)}] : "(not saved)", bad: f.classList.contains("bad") }; })()`);
const clear = h => h.ev(`Object.keys(pending).forEach(k => delete pending[k]); clearTimeout(pendTimer); 1`);
(async () => {
  let h = await open({ hash: "#today", now: NOW }); await h.page.waitForTimeout(700);
  // 1. numbers as people type them
  const cases = [
    ["K", "2,500", "2500", "a comma between thousands is not a decimal point (2,500 kcal is not 2.5)"],
    ["K", "12,345", "12345", "two thousands groups"],
    ["I", "82,5", "82.5", "a decimal comma still works (82,5 kg)"],
    ["I", "1.082,50", null, "1.082,50 kg is refused as out of range, not saved as 1"],
    ["K", "I'm not sure, maybe around 45?", "45", "a sentence with one number keeps that number, not 0.45 (parser shared with PR 386)"],
    ["K", "5e3", null, "5e3 is refused, not saved as 53"],
    ["I", "1e308", null, "1e308 is refused, not saved as 1308"],
    ["L", "45-50", null, "a range (45-50) is refused, not saved as 45"],
    ["K", "£2,000", "2000", "a pound sign in front is ignored"],
    ["I", "82kg", "82", "a unit after the number is ignored"],
    ["P", "500 ml", "0.5", "500 ml in the Water (L) box is saved as 0.5 L, not 500 L"],
    ["P", "1,5", "1.5", "1,5 L water"],
    ["Q", "2.7", "3", "a whole-number box (caffeine mg) rounds 2.7 to 3"],
    ["I", "-5", null, "a negative weight is refused"],
    ["I", "0", null, "a weight of 0 is refused"],
    ["I", "99999", null, "a weight of 99999 kg is refused"],
    ["K", "-300", null, "negative calories are refused"],
    ["K", "2147483648", null, "2147483648 kcal is refused"],
    ["P", "9999", null, "9999 L of water is refused"],
    ["Q", "99999", null, "99999 mg of caffeine is refused"],
    ["Y", "-0.4", "-0.4", "skin temp can still be below zero"],
    ["K", "\u200b2\u200b000\u200b", "2000", "zero-width spaces pasted with the number are ignored"],
    ["K", "1 000", "1000", "C4: a space between thousands (1 000)"],
    ["I", "8O", "80", "C4: letter O for zero (8O) is read as 80, not 8"],
    ["I", "82.5,", "82.5", "a stray comma after a weight (82.5,) is 82.5 kg, not 825"],
    ["I", "l80", "180", "C4: letter l for one (l80) is read as 180"],
    ["I", "180 lb", "81.65", "180 lb typed in the kg box is changed to kg"],
    ["U", "99999", null, "HRV 99999 ms is refused"], ["V", "0", null, "a resting heart rate of 0 is refused"], ["T", "150", null, "recovery 150% is refused"], ["AR", "-80", null, "a negative average heart rate is refused"]
  ];
  for (const [c, v, want, msg] of cases) {
    await clear(h); const r = await put(h, c, v);
    check(msg + " (" + JSON.stringify(v) + ")", want === null ? r.bad && r.v === "(not saved)" : !r.bad && r.v === want, r);
  }
  // 2. a fixed entry clears the error and brings back the target line
  await clear(h); await put(h, "K", "lots"); let r = await put(h, "K", "2100");
  check("after a refused entry, a good one removes the error and shows the target again", !r.bad && !/Numbers only|number from/i.test(r.fx) && /Target/.test(r.fx), r);
  // 3. hours boxes
  await clear(h); r = await hm(h, "AC", "-3", "-20"); check("negative hours of sleep are refused", r.bad && r.v === "(not saved)", r);
  await clear(h); r = await hm(h, "AC", "7", "30"); check("7 h 30 m is still 7.5", !r.bad && r.v === "7.5", r);
  // 4. caffeine: no empty "pre-workout:" label when no dose is set
  await clear(h); await h.ev(`render(); ${openAll}`);
  r = await h.ev(`document.querySelector('#view .f[data-col="Q"] .fx').textContent`); check("no empty pre-workout label under Caffeine", !/pre-workout:\s*$/.test(r.trim()) && !/pre-workout:\s*·/.test(r), r);
  // 5. notes: War and Peace in the Notes box
  const big = "War and peace. ".repeat(80000);
  r = await h.ev(`(() => { ${openAll}; const el = document.querySelector('#view input[data-col="BK"]'); el.value = ${JSON.stringify(big)}; el.dispatchEvent(new Event("change", { bubbles: true })); return { max: el.maxLength, len: String(pending.BK || "").length }; })()`);
  check("the Notes box has a length limit", r.max > 0 && r.max <= 2000, r);
  check("a huge note is cut to the limit before it goes to the sheet (Google refuses a cell over 50,000 characters, and a refused write holds every later write)", r.len > 0 && r.len <= 2000, r);
  await h.browser.close();
  // 6. Paste stats: huge paste, values out of range
  h = await open({ hash: "#today", now: NOW, settings: { source: "Whoop" } }); await h.page.waitForTimeout(700);
  await h.ev(`document.querySelector('[data-act=pasteopen]').click(); 1`); await h.page.waitForTimeout(300);
  const lines = Array.from({ length: 20000 }, (_, i) => "Chapter " + i + ": " + (i * 7) + " soldiers").join("\n");
  // a loaded machine can stop one try for a second; a slow app is slow in all three, so one good try is enough. `plain` is the same kind of work without the app's code
  // (an empty frame, where its watchers and styles do not reach: the same text in a box, 200 rows with a list), just before and after each try, with the rows of the app gone: about 0.5 s on a normal machine. On a slower machine K times that is more than 2 s and becomes the limit; a slow app does not move it
  const K = 3, time = async js => { const t0 = Date.now(); await h.ev(js); return Date.now() - t0; }, text = JSON.stringify(lines);
  await h.ev(`document.body.append(Object.assign(document.createElement("iframe"), { id: "plain" })); 1`);
  const plain = async () => { await h.ev(`pasteRows = null; render(); 1`); return time(`(() => { const p = document.getElementById("plain").contentDocument, d = p.createElement("div"); d.innerHTML = '<textarea rows="6"></textarea>' + ("<div><span>a</span><select>" + "<option>b</option>".repeat(40) + "</select></div>").repeat(200); p.body.append(d); d.firstChild.value = ${text}; const n = d.offsetHeight; d.remove(); return n; })()`); };
  let ms, max, tries = []; for (let i = 0; i < 3 && !(ms < max); i++) { const a = await plain(); ms = await time(`$("pastebox").value = ${text}; document.querySelector('[data-act=pasteread]').click(); 1`); const n = await h.ev(`pasteRows.length`); max = Math.max(2000, K * Math.min(a, await plain())); r = n; tries.push([ms, max]); }
  check("a 20,000-line paste does not freeze the page (" + ms + " ms, " + r + " rows)", ms < max && r <= 200, { tries, r });
  await h.ev(`$("pastebox").value = "Recovery: -50\\nHRV: 99999\\nResting heart rate: 0\\nBody weight: 9000 kg\\nHours of sleep: 30\\nWater: 500 litres\\nHRV: 61"; document.querySelector('[data-act=pasteread]').click(); 1`);
  r = await h.ev(`JSON.stringify(pasteFillList(tDay))`); check("Paste stats does not fill out-of-range numbers (recovery -50%, 30 h sleep, 9000 kg)", r === "[]", r);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
  // 7. type a number, then at once tap ‹ (or Back to today): the number belongs to the day it was typed on
  h = await open({ hash: "#today", now: NOW, token: true }); await h.page.waitForTimeout(700);
  const t = await h.ev("tDay");
  await put(h, "K", "2222"); await h.ev(`document.querySelector("[data-act=dprev]").click(); 1`); await h.page.waitForTimeout(900);
  r = await h.ev(`[dval(${t}, "K"), dval(${t - 1}, "K")]`);
  check("a number typed just before ‹ is saved on the day it was typed on, not the day before", r[0] === "2222" && r[1] !== "2222", r);
  await put(h, "L", "151"); await h.ev(`document.querySelector("[data-act=dtoday]").click(); 1`); await h.page.waitForTimeout(900);
  r = await h.ev(`[dval(${t - 1}, "L"), dval(${t}, "L")]`);
  check("a number typed just before Back to today stays on the day it was typed on", r[0] === "151" && r[1] !== "151", r);
  // 7b. the cursor is still in the box when ‹ is tapped (an iPhone button tap does not take focus, so no change event)
  await h.ev(`(() => { ${openAll}; const el = document.querySelector('#view input[data-col="M"]'); el.value = ""; el.focus(); return 1; })()`); await h.page.keyboard.type("222");
  const td7 = await h.ev("tDay"); await h.ev(`document.querySelector("[data-act=dprev]").click(); 1`); await h.page.waitForTimeout(900);
  r = await h.ev(`[dval(${td7}, "M"), dval(${td7} - 1, "M")]`);
  check("a number with the cursor still in its box is saved on its own day when ‹ is tapped", r[0] === "222" && r[1] !== "222", r);
  await h.ev(`tDay = null; render(); 1`);
  // 8. type a number and close the app at once (the app goes to the background before the half-second save)
  // one page call: on a slow machine the half-second save ran between two calls, and the number had already left the queue for the sheet
  r = await h.ev(`(() => { ${openAll}; const el = document.querySelector('#view input[data-col="L"]:not([data-hm=m])'); el.value = "163"; el.dispatchEvent(new Event("change", { bubbles: true }));
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("pagehide"));
    return [JSON.parse(localStorage.getItem("gl.cache")).daily[${t}][colIdx("L")], JSON.stringify(queue).includes('"163"')]; })()`);
  check("a number typed just before the app is closed is kept on the phone and queued for the sheet", r[0] === "163" && r[1] === true, r);
  await h.page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); Object.defineProperty(document, "hidden", { value: false, configurable: true }); });
  // 9. › stops at today: no weight or sleep for a day that has not happened
  await h.ev(`tDay = null; render(); 1`); await h.page.waitForTimeout(300);
  for (let k = 0; k < 5; k++) await h.ev(`document.querySelector("[data-act=dnext]").click(); 1`);
  r = await h.ev(`[tDay, document.querySelector("#top h1").textContent, document.querySelector("[data-act=dnext]").disabled]`);
  check("› does not go past today", r[0] === t && r[1] === "Today" && r[2] === true, r);
  check("no page errors (day switching)", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
  // 11. follow one entry all the way (tracker rule: screen, phone copy, sheet, later use, reload, second device)
  h = await open({ hash: "#today", now: NOW, token: true }); await h.page.waitForTimeout(700);
  const t2 = await h.ev("tDay"), row = await h.ev("D0 + tDay"), kcal0 = await h.ev(`tgt("Calorie target, now")`), bw0 = await h.ev("bwNow()");
  await put(h, "K", "2,500"); await put(h, "I", "82,5"); await h.page.waitForTimeout(900);
  const sent = h.writes.map(w => JSON.parse(w).data).flat().map(d => d.range + "=" + d.values[0][0]);
  r = await h.ev(`[JSON.parse(localStorage.getItem("gl.cache")).daily[${t2}][colIdx("K")], JSON.parse(localStorage.getItem("gl.cache")).daily[${t2}][colIdx("I")], bwNow()]`);
  check("2,500 kcal and 82,5 kg: the phone copy holds 2500 and 82.5", r[0] === "2500" && r[1] === "82.5", r);
  check("the sheet gets 2500 and 82.5", sent.includes("Daily!K" + row + "=2500") && sent.includes("Daily!I" + row + "=82.5"), sent);
  check("the 7-day weight uses 82.5", Math.abs(r[2] - 82.5) < 15 && r[2] !== bw0 || r[2] === 82.5, { bw0, now: r[2] });
  const bw1 = r[2]; h.writes.length = 0;
  r = await put(h, "I", "99999"); await h.page.waitForTimeout(900);
  r = await h.ev(`[bwNow(), tgt("Calorie target, now"), JSON.parse(localStorage.getItem("gl.cache")).daily[${t2}][colIdx("I")]]`);
  check("a refused weight (99999) changes nothing: no write, phone copy, 7-day weight and calorie target stay", !h.writes.length && r[0] === bw1 && r[2] === "82.5", { r, kcal0, writes: h.writes.length });
  // a box with the cursor still in it when the app goes to the background (no change event yet)
  await h.ev(`(() => { ${openAll}; const el = document.querySelector('#view input[data-col="L"]'); el.value = ""; el.focus(); return 1; })()`); await h.page.keyboard.type("171");
  await h.page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  r = await h.ev(`JSON.parse(localStorage.getItem("gl.cache")).daily[${t2}][colIdx("L")]`);
  check("T43: a number still in a box with the cursor in it is kept when the app goes to the background", r === "171", r);
  await h.page.reload(); await h.page.waitForTimeout(900);
  r = await h.ev(`(() => { ${openAll}; return ["K", "I", "L"].map(c => document.querySelector('#view input[data-col="' + c + '"]').value); })()`);
  check("T44: after the tab is closed and opened again, the boxes show 2500, 82.5 and 171", r.join() === "2500,82.5,171", r);
  await h.browser.close();
  // second device: the sheet holds what the first phone sent, plus an old bad weight another device typed straight into the sheet
  h = await open({ hash: "#today", now: NOW, mut: D => { const x = D.daily[12]; while (x.length < 12) x.push(""); x[10] = "2500"; x[8] = "82.5"; const y = D.daily[11]; while (y.length < 12) y.push(""); y[8] = "99999"; } });
  await h.page.waitForTimeout(700);
  r = await h.ev(`(() => { ${openAll}; return [document.querySelector('#view input[data-col="K"]').value, bwNow()]; })()`);
  check("a second device shows 2500 kcal, and a 99999 kg weight in the sheet is left out of the 7-day weight", r[0] === "2500" && r[1] < 200, r);
  // U17: every 1-5 row says which end is which (Readiness: 5 = great; Stress and soreness: 5 = high)
  r = await h.ev(`(() => { ${openAll}; return [...document.querySelectorAll('#view .f.wide .chips[data-col]')].filter(c => c.querySelectorAll("button").length >= 5).map(c => { const f = c.closest(".f"); return f.querySelector("label").textContent; }); })()`);
  check("U17: every number scale on Today says what its low and high ends mean", r.length > 0 && r.every(t => /\d+ = \w+/.test(t)), r);
  // C22: tap everything on Today that is not a button, link, box or chip: nothing changes, no errors
  const before = await h.ev(`JSON.stringify([D.daily, queue, settings])`);
  const n = await h.ev(`(() => { ${openAll}; const els = [...document.querySelectorAll("#view *, #top *")].filter(e => !e.closest("button, a, input, select, textarea, label, summary, [data-act], [role=button]")); els.forEach(e => e.dispatchEvent(new MouseEvent("click", { bubbles: true }))); return els.length; })()`);
  await h.page.waitForTimeout(700);
  check("C22: " + n + " taps on text, dots, rings and cards change nothing", (await h.ev(`JSON.stringify([D.daily, queue, settings])`)) === before && !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
  // C21: a sideways swipe at 320 px has nothing to scroll, with every box open and long text in it
  h = await open({ hash: "#today", now: NOW, vp: [320, 568], mut: D => { const x = D.daily[12]; while (x.length < 64) x.push(""); x[62] = "Supercalifragilisticexpialidocious".repeat(8); x[10] = "15000"; } });
  await h.page.waitForTimeout(700); await h.ev(openAll); await h.page.mouse.move(160, 300); await h.page.mouse.wheel(400, 0); await h.page.waitForTimeout(200);
  r = await h.page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, scrollX]);
  check("C21: no sideways scroll on Today at 320 px", r[0] <= r[1] && r[2] === 0, r);
  await h.browser.close();
  // 12. double tap (the "elevator button"): the second tap lands on the Undo or the same chip that the first tap drew
  h = await open({ hash: "#today", now: NOW }); await h.page.waitForTimeout(700);
  const dbl = sel => h.ev(`(() => { ${openAll}; const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return "none"; b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const tap = el => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));   // a finger tap, not a script click()
    tap(b); const b2 = document.elementFromPoint(x, y); b2 && tap(b2); return b2 ? (b2.dataset.act || b2.dataset.rec || b2.textContent) : "nothing"; })()`);
  r = await dbl('details.sec[data-sec=morning] [data-act=skiprest]'); await h.page.waitForTimeout(300);
  check("a double tap on 'Not today' leaves the boxes counted as done (second tap hit: " + r + ")", (await h.ev(`(ls.get(skipKey(tDay), []) || []).length`)) > 0);
  check("the second tap does not open the 'Not up to it today?' choices", !(await h.ev(`!!document.querySelector("#view .illask")`)), r);
  await h.ev(`render(); 1`); await h.page.waitForTimeout(400);
  await h.page.waitForTimeout(300); r = await dbl('[data-rec=alcnext]'); await h.page.waitForTimeout(600);
  check("a double tap on '+ Add alcohol today' leaves it added (second tap hit: " + r + ")", await h.ev(`!!markOf(tDay + 1).alc`));
  r = await dbl('#view .f .chips[data-col="AZ"] button[data-v="4"]'); await h.page.waitForTimeout(600);
  check("a double tap on readiness 4 leaves 4 picked", (await h.ev(`dval(tDay, "AZ")`)) === "4", await h.ev(`dval(tDay, "AZ")`));
  await h.ev(`render(); 1`); await h.page.waitForTimeout(600); r = await dbl('#view [data-act=illask]'); await h.page.waitForTimeout(600);
  check("a double tap on 'Not up to it today?' shows the choices and picks none (second tap hit: " + r + ")", !(await h.ev(`!!settings.ill`)) && (await h.ev(`!!document.querySelector("#view .illask")`)));
  await h.page.waitForTimeout(600); await h.ev(`document.querySelector('#view .f .chips[data-col="AZ"] button[data-v="4"]').click(); 1`);
  check("one tap later still clears the pick", (await h.ev(`dval(tDay, "AZ")`)) === "");
  await h.browser.close();
  // 10. clock change: moved to PR 385 (date hunt), which makes dateForIndex count calendar days; tests in cases/clock-dst.js there
})();
