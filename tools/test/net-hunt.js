/* Network hunt (T33-T36, T39): each save flow and the app start, run under one network fault, then followed through the
   6 checks: screen, phone copy, sheet, later use, reload, second phone. One JSON line per cell.
   node tools/test/net-hunt.js [code] [flow]     e.g. node tools/test/net-hunt.js T39 feedback
   Slow (about 1 to 2 minutes a cell); not part of all.js. */
const { logSet } = require("./lib.js"), { sheet, netOpen } = require("./net.js"), { OWN_PLAN } = require("./friends.js");
const NOW = "2026-12-14T09:00:00", wait = ms => new Promise(r => setTimeout(r, ms));
const txt = h => h.page.evaluate(() => document.getElementById("banner").innerText + " | " + (document.getElementById("view").innerText || "").slice(0, 300));

/* faults: on(S, h) starts it, off(S, h) ends it; hold = ms it lasts after the action starts */
const CODES = {
  T0: { name: "control: no fault", hold: 1000, on: async () => {}, off: async () => {} },
  T33: { name: "elevator: 5G, 2G, offline and back mid-request", hold: 4000,
    on: async (S, h) => { S.net.latency = 2000; setTimeout(async () => { S.net.offline = true; await h.page.context().setOffline(true).catch(() => {}); }, 700); },
    off: async (S, h) => { S.net.offline = false; S.net.latency = 0; await h.page.context().setOffline(false).catch(() => {}); } },
  T34: { name: "10 kbps", hold: 45000, on: async S => { S.net.kbps = 10; }, off: async S => { S.net.kbps = 0; } },
  T35: { name: "3500 ms latency", hold: 20000, on: async S => { S.net.latency = 3500; }, off: async S => { S.net.latency = 0; } },
  T36: { name: "80% packet loss", hold: 40000, on: async S => { S.net.loss = 0.8; }, off: async S => { S.net.loss = 0; } },
  T39: { name: "captive portal (HTML instead of JSON)", hold: 5000, on: async S => { S.net.portal = true; }, off: async S => { S.net.portal = false; } },
};

/* flows: act(h, S) does the save; want(S) = the sheet holds it (count of copies for appends); seen(h) = the phone shows it */
const FB = "net hunt note " + Date.now();
const FLOWS = {
  finish: { hash: "#train",
    act: async h => { const i0 = await h.ev("rows.indexOf(dayRows(week, day)[0])"); h.r = await h.ev(`rows[${i0}].r`); h.i0 = i0;
      await logSet(h, i0, 0, 8, 2, 102.5); await wait(400); await h.page.evaluate(() => { const b = document.querySelector(".lastfin"); if (b) b.click(); }); },
    want: (S, h) => (S.get("Log", `H${h.r}:J${h.r}`)[0] || []).join() === "102.5,8,2" ? 1 : 0,
    seen: (h) => h.ev(`(() => { const x = rows.find(y => y.r === ${h.r}); return !!x && x.s[0].reps === "8" && x.s[0].load === "102.5"; })()`),
    later: (h) => h.ev(`(() => { const x = rows.find(y => y.r === ${h.r}); return loggedSets(x) >= 1; })()`) },
  checkin: { hash: "#today",
    act: async h => { h.di = await h.ev("tDay = dailyIndexFor(today0())"); await h.ev(`queueCell("I", "81.4")`); },
    want: (S, h) => (S.get("Daily", `I${6 + h.di}`)[0] || [])[0] === "81.4" ? 1 : 0,
    seen: h => h.ev(`dval(${h.di}, "I") === "81.4"`),
    later: h => h.ev(`(() => { digest(); return num(dval(${h.di}, "I")) === 81.4; })()`) },
  plan: { hash: "#plan",
    act: async h => { h.res = await h.ev(`writePlan(${JSON.stringify(OWN_PLAN)}).then(() => "ok", e => "err: " + (e.msg || e.code || e.message))`); },
    want: S => (S.get("Program", "D5")[0] || [])[0] === OWN_PLAN.weeks[0].sessions[0].ex[0].name ? 1 : 0,
    seen: h => h.ev(`(D.prog[0] || [])[3] === ${JSON.stringify(OWN_PLAN.weeks[0].sessions[0].ex[0].name)}`),
    later: h => h.ev(`rows.some(x => x.name === ${JSON.stringify(OWN_PLAN.weeks[0].sessions[0].ex[0].name)} || x.orig === ${JSON.stringify(OWN_PLAN.weeks[0].sessions[0].ex[0].name)})`) },
  tape: { hash: "#progress",
    act: async h => { await h.ev("openTape()"); await wait(300);
      h.tr = await h.page.evaluate(() => { const r = document.querySelector("#tapesheet .tape"); const i = r.querySelector("input"); i.value = "37.5"; i.dispatchEvent(new Event("input", { bubbles: true })); return +r.dataset.tr; });
      await h.page.evaluate(() => document.querySelector("[data-act=tapesave]").click()); },
    want: (S, h) => (S.get("Tape", `D${h.tr}`)[0] || [])[0] === "37.5" ? 1 : 0,
    seen: h => h.ev(`String((D.tape[${h.tr} - TAPE0] || [])[3]) === "37.5"`),
    later: h => h.ev(`String((D.tape[${h.tr} - TAPE0] || [])[3]) === "37.5"`) },
  profile: { hash: "#me",
    act: async h => { await h.ev(`(async () => { if (setTab === undefined) setTab = true; settings.height = "183"; saveSettings(); await setSync(true); })()`); },
    want: S => S.get("App settings", "A1:C300").some(r => r[0] === "height" && r[1] === '"183"') ? 1 : 0,
    seen: h => h.ev(`settings.height === "183"`), later: h => h.ev(`ls.get("gl.settings").height === "183"`) },
  import: { hash: "#me",
    act: async h => { h.res = await h.imp(`saveHistory([["2026-11-02", "18:00", "Test", "Upper", "Bench press", "1", "", "80", "5", "", "", "", "", "", ""], ["2026-11-02", "18:00", "Test", "Upper", "Bench press", "2", "", "80", "5", "", "", "", "", "", ""]], "Test file", () => {}).then(x => x, e => "err: " + (e.msg || e.code || e.message))`); },
    want: S => S.get("History", "A2:O50").filter(r => r[0] === "2026-11-02").length / 2,
    seen: h => Promise.resolve(!/^err/.test(h.res || "")), later: () => Promise.resolve(true) },
  feedback: { hash: "#today",
    act: async h => { await h.ev("openFeedback()"); await wait(300); await h.page.fill("#fbtext", FB); await h.page.evaluate(() => document.querySelector("[data-act=fbsend]").click()); },
    want: S => S.get("Feedback", "A1:E200").filter(r => r[4] === FB).length,
    seen: h => h.page.evaluate(() => /Sent|Saved/.test(document.querySelector("[data-act=fbsend]")?.textContent || "") || !document.querySelector("#fbsheet.on")),
    later: h => h.ev(`ls.get("gl.fbq", []).length === 0`) },
  setup: { hash: "#today",
    act: async h => { h.res = await h.ev(`(() => { settings.sheetId = ""; settings.sheetReady = false; setupSteps = { list: ["Making your sheet", "Adding your plan", "Opening Today"] }; return setupSheet("").then(x => String(x), e => "err: " + (e.msg || e.code || e.message)); })()`); },
    want: S => S.created || 0,
    seen: h => h.ev(`settings.sheetId === "x" && settings.sheetReady === true`), later: h => h.ev(`ls.get("gl.settings").sheetReady === true`) },
  start: { hash: "#today", act: async h => { await h.page.reload(); },
    want: () => 1, seen: h => h.page.evaluate(() => !!document.querySelector("#view .card, #view section")), later: h => h.ev("!!D && rows.length > 0") },
};

async function cell(code, flow) {
  const C = CODES[code], F = FLOWS[flow], S = sheet(), out = { code, flow, notes: [] }, t0 = Date.now();
  const h = await netOpen(S, { now: NOW, hash: F.hash }); await wait(1500);
  if (flow === "start") { S.tabs.Daily[6 + 10] = Object.assign([], S.tabs.Daily[6 + 10]); S.tabs.Daily[6 + 10][8] = "77.7"; S.ver++; }   // another phone changed the sheet
  await C.on(S, h); const act = F.act(h, S).catch(e => out.notes.push("act threw " + e)); await wait(C.hold); await C.off(S, h);
  await act;
  out.during = (await txt(h).catch(() => "")).replace(/\s+/g, " ").slice(0, 260);
  // no tap from the person: does it reach the sheet by itself? (up to 75 s)
  let n = 0; for (let k = 0; k < 75 && !(n = F.want(S, h)); k++) await wait(1000);
  out.alone = n; out.waitS = Math.round((Date.now() - t0) / 1000);
  out.queue = await h.ev("queue.length").catch(() => -1);
  if (!n && flow !== "start") { await h.page.evaluate(() => document.querySelector("[data-act=flush]")?.click()).catch(() => {}); await wait(4000); n = F.want(S, h); out.afterTap = n; }
  out.sheet = n; out.screen = await F.seen(h).catch(e => "err " + e); out.later = await F.later(h).catch(e => "err " + e);
  if (flow === "start") { await h.ev("refresh(true)"); await wait(2000); out.sheet = await h.ev(`dval(10, "I") === "77.7"`); }
  out.local = await h.ev(`JSON.stringify(ls.get("gl.queue", []).length)`).then(x => x === "0").catch(() => false);
  await h.page.reload(); await wait(4000); out.reload = await F.seen(h).catch(e => "err " + e); out.sheetAfterReload = F.want(S, h);
  out.errs = h.errs.slice(0, 3); const keep = { r: h.r, di: h.di, tr: h.tr, i0: h.i0 }; await h.browser.close();
  if (flow !== "setup") { const g = await netOpen(S, { now: "2026-12-14T09:30:00", hash: F.hash }); Object.assign(g, keep); await wait(500); await g.ev("refresh(true)").catch(() => {}); await wait(2500);
    out.device2 = await F.seen(g).catch(e => "err " + e); if (g.errs.length) out.errs.push(...g.errs.slice(0, 2)); await g.browser.close(); }
  if (h.res !== undefined) out.res = String(h.res).slice(0, 200); out.dupes = n > 1; out.s = Math.round((Date.now() - t0) / 1000);
  console.log(JSON.stringify(out));
}
(async () => { const [c, f] = process.argv.slice(2);
  for (const code of c ? [c] : Object.keys(CODES).filter(k => k !== "T0")) for (const flow of f ? [f] : Object.keys(FLOWS)) await cell(code, flow).catch(e => console.log(JSON.stringify({ code, flow, crash: String(e).slice(0, 300) }))); })();
