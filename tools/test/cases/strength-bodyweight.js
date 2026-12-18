/* B10: strength score for bodyweight, assisted and band lifts. */
const { open, check } = require("../lib.js");
const put = name => D => { const v = D.log.find(r => r[0] === "1" && r[26] === "Leg press (feet low)"); while (v.length < 32) v.push(""); v[26] = name; v[7] = "20"; [8, 10, 12].forEach(k => { v[k] = "8"; v[k + 1] = "1"; }); for (let k = 29; k < 32; k++) v[k] = "20"; };
const best = (h, name) => h.ev(`(() => { const y = rows.find(r => r.week === 1 && r.plain === ${JSON.stringify(name)}); const st = stdOf(y.plain); if (!st) return { st: null }; const ss = rowSets(y, st, 80, null); return { bw: st.bw, n: ss.length, w: ss.length ? Math.round(Math.max(...ss.map(s => s.e)) * 10) / 10 : null, assist: isAssist(mk(y)), tags: tagsOf(mk(y)) }; })()`);
(async () => {
  let h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01" }, mut: put("Pull-up") });
  const a = await best(h, "Pull-up"); check("pull-up: bodyweight is added (80 + 20)", a.bw && a.n === 3 && a.w > 100 && !a.assist, a);
  await h.ev(`setAssist("Pull-up", true)`); const b = await best(h, "Pull-up");
  check("switch on: bodyweight minus the stack (80 - 20)", b.assist && b.n === 3 && b.w < a.w && Math.abs(b.w / a.w - 60 / 100) < 0.02, b);
  const mw = () => h.writes.map(x => JSON.stringify(x)).filter(t => /Machines!A\d+/.test(t));
  for (let i = 0; i < 30 && !/assist/.test(mw().slice(-1)[0] || ""); i++) await h.page.waitForTimeout(100);   // the write is queued, so wait for it to be sent (was a CI race)
  const w = mw(); check("the switch is saved with the tags", /assist/.test(w[w.length - 1] || ""), (w[w.length - 1] || "").slice(0, 200));
  await h.ev(`setAssist("Pull-up", false)`); const c = await best(h, "Pull-up"); check("switch off: back to bodyweight + load", !c.assist && c.w === a.w, c);
  await h.ev(`setTag("Pull-up", "band")`); const d = await best(h, "Pull-up"); check("band tag: no score", d.n === 0, d);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01" }, mut: D => { D.log.find(r => r[0] === "1" && r[26] === "Leg press (feet low)")[26] = "Pull-up"; } }); await h.ev(`setAssist("Pull-up", true)`);
  await h.ev(`week = 1; curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === "Pull-up")); eqOpen.add("Pull-up"); render()`); await h.page.waitForTimeout(300);
  const box = await h.page.evaluate(() => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => /pull.?up/i.test(c.innerText)); const s = c && c.querySelector("[data-a=assisttog]"); return { sw: !!s, on: s && s.getAttribute("aria-checked"), sum: c && c.querySelector(".eqbox summary").innerText, txt: c ? c.querySelector(".eqbox").innerText : "" }; });
  check("the Equipment box shows the switch, on", box.sw && box.on === "true" && /bodyweight minus that number/.test(box.txt), box.sum);
  check("the hidden tag is not shown as kit", !/assist/i.test(box.sum.replace(/Bodyweight \/ assisted/i, "")), box.sum);
  check("no page errors in the box", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: put("Assisted pull-up") });
  const e = await best(h, "Assisted pull-up"); check("a name with 'assisted' starts with the switch on", e.assist && e.n === 3 && Math.abs(e.w / a.w - 0.6) < 0.02, e);
  await h.ev(`setAssist("Assisted pull-up", false)`); const f = await best(h, "Assisted pull-up"); check("and it can be switched off", !f.assist && f.w === a.w, f);
  const g = await h.ev(`(() => { const y = rows.find(r => r.week === 1 && r.plain === "Assisted pull-up"); y.s.forEach(s => { s.load = "90"; }); y.load = "90"; setAssist("Assisted pull-up", true); return rowSets(y, stdOf(y.plain), 80, null).length; })()`); check("help above bodyweight: no score, no error", g === 0, g);
  await h.browser.close();
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: put("Push-up") });
  check("push-up: no score", (await best(h, "Push-up")).st === null); const S = await h.ev("(() => { try { const s = strength(); return s ? 'ok' : 'none'; } catch (e) { return 'ERR ' + e.message; } })()"); check("the strength page still works", !/ERR/.test(S), S); await h.browser.close();
})();
