/* T17-T19 (22 Dec date hunt), typed on a real keyboard: every date box redrew or refused on the first key that made a date
   (year 2 on the way to 2027), so a date could not be typed on a PC, and changing a saved meet date saved a wrong day or wiped it.
   Then the meet date (29 Feb in a non-leap year, before 1970) and a birth date after 2038 on all six checks: screen, phone copy,
   sheet, later use, reload, second phone. */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const seed = () => JSON.parse(JSON.stringify(require("../seed.json")));
const fill = (v, plain, load) => { while (v.length < 47) v.push(""); v[26] = plain; v[7] = load; v[8] = "3"; v[9] = "2"; v[29] = load; };
const lifts = D => { [["D1", "Squat", 150], ["D2", "Competition bench press", 100], ["D3", "Deadlift", 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * w)); } }); };
const NOW = "2027-01-14T19:00:00", ADULT = { band: "adult", guardian: false, at: "2026-12-18" };
const us = iso => iso.slice(5, 7) + iso.slice(8, 10) + iso.slice(0, 4);   // the test browser is en-US: month, day, year
const type = async (h, sel, keys, end = "blur") => { await h.page.focus(sel); for (const k of keys) { await h.page.keyboard.press(k); await h.page.waitForTimeout(30); }
  if (end === "Enter") await h.page.keyboard.press("Enter"); else await h.page.evaluate(() => document.activeElement.blur()); await h.page.waitForTimeout(250); };
const show = async h => { await h.page.evaluate(() => { for (const id of ["pAge", "pStart"]) { const d = document.getElementById(id).closest("details"); d.hidden = false; d.open = true; } }); await h.page.waitForTimeout(50); };   // the Me sections that hold a date box
const until = async f => { for (let i = 0; i < 40; i++) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const saved = (S, k) => { const r = (S.tabs["App settings"].rows || []).find(r => r && r[0] === k); return r ? JSON.parse(String(r[1]).replace(/^'/, "")) : undefined; };
const done = async (h, tag) => { check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
const MEET = `(() => { const m = plMeet(); return { saved: plCfg().date, on: m && isoDay(m.date), days: m && m.days, home: document.querySelector(".plhome")?.innerText.replace(/\\s+/g, " ").slice(0, 60), form: document.querySelector(".plhome .plform")?.innerText.replace(/\\s+/g, " ").slice(0, 120), road: document.querySelectorAll(".plroad .plbar button").length, box: document.querySelector("[data-plf=date]")?.value }; })()`;
const MEETLS = h => h.page.evaluate(() => JSON.parse(localStorage.getItem("gl.settings")).pl.date);

const boxes = async () => {
  const base = { now: NOW, mut: lifts }; let h, r;
  h = await open({ ...base, hash: "#me" }); await show(h);
  await type(h, "#pAge", us("1990-04-02")); r = await h.ev(`[settings.dob, ageNow()]`); check("Me: a typed birth date is kept", r.join() === "1990-04-02,36", r);
  await show(h);
  await type(h, "#pAge", us("2040-05-05")); r = await h.ev(`[settings.dob, document.querySelector("#pAge").value, /in the future/.test(document.querySelector("#pAge").closest(".f").innerText)]`);
  check("Me: a birth date in 2040, typed in 2027, is refused with the reason and the old one stays", r.join() === "1990-04-02,1990-04-02,true", r);
  const w = await h.ev(`tgt("Week 1 start")`); await show(h);
  await type(h, "#pStart", us("2027-01-11")); r = await h.ev(`tgt("Week 1 start")`); check("Me: a typed block start is kept", r === "2027-01-11" && r !== w, { w, r }); await done(h, "Me");
  h = await open({ ...base, hash: "#today", vp: [320, 700], ls: { "gl.dobAsked": 0 }, settings: { ageOk: ADULT } });
  const geo = () => h.page.evaluate(() => { const a = document.querySelector("#dobIn").getBoundingClientRect(), x = document.querySelector("[data-dobx]").getBoundingClientRect(), m = document.querySelector(".dobline .datemsg")?.getBoundingClientRect(); return { box: Math.round(a.width), gap: Math.round(x.top - a.top), under: !!m && m.top >= a.bottom }; }), g0 = await geo();
  await type(h, "#dobIn", us("2021-02-29")); r = await geo(); check("Today, 320 px: the refusal sits under the birth date box, which keeps its width beside the × button", r.box === g0.box && r.gap === g0.gap && r.under, { g0, r });
  await type(h, "#dobIn", us("1990-04-02"), "Enter"); r = await h.ev(`settings.dob`); check("Today: the birth date line takes a typed date on Enter", r === "1990-04-02", r); await done(h, "Today");
  h = await open({ ...base, hash: "#today", settings: { ageOk: null } }); await h.page.click('[data-age="teen"]'); await h.page.waitForTimeout(150);
  await type(h, "#ageDob", us("2011-05-01")); r = await h.page.evaluate(() => document.querySelector("#ageDob")?.value); check("Age check: a typed birth date stays in the box", r === "2011-05-01", r); await done(h, "Age check");
};

// a mouse press right after typing: the button works on the first click, and never uses a date that was refused
const click = async (h, sel) => { const el = h.page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); await h.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await h.page.mouse.down(); await h.page.waitForTimeout(40); await h.page.mouse.up(); await h.page.waitForTimeout(250); };
const keys = (h, sel, k) => h.page.focus(sel).then(async () => { for (const c of k) { await h.page.keyboard.press(c); await h.page.waitForTimeout(25); } });
const mouse = async () => {
  let h = await open({ now: NOW, hash: "#today", settings: { ageOk: null } }), r;
  await h.page.click('[data-age="teen"]'); await h.page.waitForTimeout(150); await keys(h, "#ageDob", us("2011-05-01")); await click(h, "[data-age=guard]");
  r = await h.ev(`[ageDob, ageGuard]`); check("Age check: the first click on the guardian tick counts after typing the date", r.join() === "2011-05-01,true", r);
  await keys(h, "#ageDob", us("2011-02-29")); await click(h, "[data-age=go]"); r = await h.ev(`[settings.dob || "", ageDob, !!document.querySelector("#agegate"), /does not exist/.test(document.querySelector("#agegate").innerText)]`);
  check("Age check: 29 Feb 2011 then Continue saves nothing and says why", r.join() === ",,true,true", r); await done(h, "Age check, mouse");
  h = await open({ now: NOW, hash: "#progress/pl", mut: lifts, settings: { std: "m", pl: { date: "2027-04-24", goal: {} } } });
  await h.page.click("[data-pl=edit]"); await keys(h, "[data-plf=date]", us("2027-05-01")); await click(h, "[data-pl=edit]"); r = await h.ev(`[plCfg().date, plEdit]`); check("Meet: Close works on the first click and the typed date is kept", r.join() === "2027-05-01,false", r);
  await h.page.click("[data-pl=edit]"); await keys(h, "[data-plf=date]", us("2027-06-01")); await h.page.reload(); await h.page.waitForTimeout(700); r = await h.ev(`plCfg().date`); check("Meet: a typed date is kept when the page reloads before the box is left", r === "2027-06-01", r); await done(h, "Meet, mouse");
  h = await open({ now: NOW, hash: "#plan/build", token: true, settings: { wdays: [1, 3, 5], days: 3 } }); const set = () => h.ev(`(nb.plan = pbBuild(pbDefaults()), nb.have = false, nb.n = 1, nb.st = "", nb.msg = "", nb.date = "2027-01-18", window.__go = "none", plApi.nbGo = async () => { window.__go = nb.date; }, render(), !!document.querySelector("#nbDate"))`);
  check("Next block: the date box is on the page", await set()); await keys(h, "#nbDate", us("2027-02-29")); await click(h, "[data-act=nbgo]"); r = await h.ev(`[nb.st, window.__go, /does not exist/.test(document.querySelector("#nbcard").innerText)]`); check("Next block: 29 Feb 2027 then Archive and start does not start, and says why", r.join() === ",none,true", r);
  await set(); await keys(h, "#nbDate", us("2027-01-25")); await click(h, "[data-act=nbgo]"); r = await h.ev(`window.__go`); check("Next block: a typed date is used on the first click", r === "2027-01-25", r); await done(h, "Next block");
  h = await open({ now: NOW, hash: "#train", settings: { styles: ["pump", "iron"], trMode: "iron", ttIron: { prio: "lift", days: 5, longDay: 5, run30: "yes", race: { dist: "10k", d: "2027-04-24", goal: 0 }, start: "2026-12-14" } } }); await h.page.waitForTimeout(400);
  await keys(h, "#tt-rd", us("2027-02-29")); await h.page.focus("[data-tt=isave]"); await h.page.keyboard.press("Enter"); await h.page.waitForTimeout(250); r = await h.ev(`[!!settings.ttIron.set, document.querySelector("#tt-rd")?.value, /does not exist/.test(document.querySelector("#tt-rf").innerText)]`);
  check("Hybrid race date: 29 Feb 2027 then Save is refused with the reason", r.join() === "false,,true", r);
  await keys(h, "#tt-rd", us("2027-05-02")); await click(h, "[data-tt=isave]"); r = await h.ev(`[!!settings.ttIron.set, settings.ttIron.race.d]`); check("Hybrid race date: a typed date saves on the first click", r.join() === "true,2027-05-02", r); await done(h, "Hybrid");
};

const meet = async () => {
  const D = seed(); lifts(D); const S = F.make(D), opt = { tz: "Europe/London", now: NOW, hash: "#progress/pl", mut: lifts, token: true, google: S.handler };
  let h = await open({ ...opt, settings: { std: "m", pl: { date: "", goal: {} } } }), r; await h.page.waitForTimeout(900);
  await h.page.click("[data-pl=edit]"); await type(h, "[data-plf=date]", us("2027-03-20"));
  r = await h.ev(MEET); check("Meet: a date typed in an empty box is kept and counts down", r.saved === "2027-03-20" && r.days === 65 && /65 days/.test(r.home), r);
  await type(h, "[data-plf=date]", us("2027-04-24")); r = await h.ev(MEET); check("Meet: typing over a saved date keeps the new one", r.saved === "2027-04-24" && r.days === 100, r);
  for (const [code, iso, why] of [["T17", "2027-02-29", /does not exist/], ["T18", "1965-06-15", /has passed/]]) {
    await type(h, "[data-plf=date]", us(iso)); r = await h.ev(MEET);
    check(`${code} meet, screen: ${iso} is refused with the reason, and the 100-day countdown stays`, r.saved === "2027-04-24" && /100 days/.test(r.home) && why.test(r.form) && r.box === "2027-04-24", r);
    check(`${code} meet, phone copy: 24 April stays`, await MEETLS(h) === "2027-04-24");
    check(`${code} meet, sheet: App settings holds 24 April`, await until(() => (saved(S, "pl") || {}).date === "2027-04-24") && !JSON.stringify(S.writes).includes(iso), saved(S, "pl"));
    check(`${code} meet, later use: the road is 15 weeks and week 1 is the same on Train's reader`, r.road === 15 && await h.ev(`plThisWk(plData().bench, plMeet().weeks).kg > 0`), r.road);
  }
  await h.page.reload(); await h.page.waitForTimeout(1200); r = await h.ev(MEET); check("T17 T18 meet, reload: 24 April, 100 days", r.saved === "2027-04-24" && r.days === 100, r); await done(h, "Meet");
  h = await open(opt); await until(async () => (await h.ev(`plCfg().date`)) === "2027-04-24"); await h.page.waitForTimeout(300);
  r = await h.ev(MEET); check("T17 T18 meet, second phone: 24 April, 100 days", r.saved === "2027-04-24" && /100 days/.test(r.home), r);
  await h.ev(`(plCfg().date = "2027-02-29", render())`); r = await h.ev(MEET); check("T17 meet: 29 Feb 2027 written in the sheet by hand is no meet, not 1 March", r.on === null && /No meet date/i.test(r.home), r); await done(h, "Meet, second phone");
  // a real 29 Feb, and a phone clock before 1970
  for (const [now, iso, days] of [["2028-01-14T19:00:00", "2028-02-29", 46], ["1969-12-20T19:00:00", "1970-01-10", 21]]) {
    h = await open({ ...opt, google: undefined, token: false, now, settings: { std: "m", pl: { date: "", goal: {} } } }); await h.page.click("[data-pl=edit]"); await type(h, "[data-plf=date]", us(iso));
    r = await h.ev(MEET); check(`Meet: ${iso} typed on ${now.slice(0, 10)} is ${days} days away`, r.saved === iso && r.days === days, r); await done(h, iso); }
};

const born = async () => {
  // born 1 Feb 2039, the day before an 18th birthday in 2057
  const S = F.make((() => { const D = seed(); lifts(D); return D; })()), opt = { tz: "Europe/London", now: "2057-01-31T19:00:00", hash: "#me", mut: lifts, token: true, google: S.handler };
  let h = await open({ ...opt, settings: { std: "m", ageOk: { band: "teen", guardian: true, at: "2057-01-01" }, dob: "2040-06-01" } }), r; await h.page.waitForTimeout(900);
  await show(h); await type(h, "#pAge", us("2039-02-01"));
  const AGE = `({ dob: settings.dob, age: ageNow(), u18: u18(), place: !!compLadder("pl_total", 83) && !u18(), box: document.querySelector("#pAge")?.value, lab: document.querySelector('label[for=pAge]')?.innerText })`;
  r = await h.ev(AGE); check("T19 birth date, screen: 1 Feb 2039 typed on 31 Jan 2057 shows age 17", r.dob === "2039-02-01" && r.age === 17 && r.u18 && /age 17/i.test(r.lab), r);
  check("T19 birth date, phone copy", await h.page.evaluate(() => JSON.parse(localStorage.getItem("gl.settings")).dob) === "2039-02-01");
  check("T19 birth date, sheet: App settings holds it", await until(() => saved(S, "dob") === "2039-02-01"), saved(S, "dob"));
  const tabs = h => h.ev(`(location.hash = "#progress/strength", 1)`).then(() => until(() => h.ev(`!!document.querySelector(".sttabs button")`))).then(() => h.page.evaluate(() => [...document.querySelectorAll(".sttabs button")].map(b => b.innerText.trim()).join()));
  r = await tabs(h); check("T19 birth date, later use at 17: Strength has no Compete tab", r === "Lifts,Records,Totals", r);
  await h.page.reload(); await h.page.waitForTimeout(1200); r = await h.ev(AGE); check("T19 birth date, reload: still 17", r.dob === "2039-02-01" && r.age === 17, r); await done(h, "Born 2039");
  h = await open({ ...opt, now: "2057-02-01T09:00:00", settings: { std: "m" } }); await until(async () => (await h.ev(`settings.dob`)) === "2039-02-01"); await h.page.waitForTimeout(300);
  r = await h.ev(`({ dob: settings.dob, age: ageNow(), u18: u18(), gate: !!document.querySelector("#agegate") })`); check("T19 birth date, second phone on the birthday: 18, and no age check in the way", r.age === 18 && !r.u18 && !r.gate, r);
  r = await tabs(h); check("T19 birth date, later use at 18: the Compete tab is there", /Compete/.test(r), r); await done(h, "Born 2039, second phone");
};
(async () => { await Promise.all([boxes(), mouse(), meet(), born()].map(p => p.catch(e => check("the run finished", false, String(e).slice(0, 300))))); })();
