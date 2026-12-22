// AF19 exercise evidence labels, AF89 private profile, AF87 invite with a starter plan, AF93 shout-out card
// (Kyle 21 Dec 23:56; App Feature Evidence 2026, Part 1 and Part 3).
const { open, check } = require("../lib.js");
const page = async (h, n) => { await h.ev(`exPage = ${JSON.stringify(n)}; location.hash = "#plan/ex"; render(); 1`); await h.page.waitForFunction(() => document.querySelector(".selcard") || document.querySelector(".expage") && window.GN_FR, null, { timeout: 5000 }); await h.page.waitForTimeout(300);
  return h.page.evaluate(() => { const c = document.querySelector(".selcard"); return c ? { chips: [...c.querySelectorAll(".selchip")].map(e => e.textContent), text: c.innerText, bg: [...c.querySelectorAll(".selchip")].map(e => getComputedStyle(e).backgroundColor) } : null; }); };
(async () => {
  let h = await open({ hash: "#today", settings: { name: "Sam" } }); await h.page.waitForTimeout(600);

  // AF19
  let p = await page(h, "Overhead rope extension");
  check("AF19: overhead extension is Tested best for triceps, with its reason", p && p.chips.includes("Tested best for triceps") && /1\.4 times more than pushdowns/.test(p.text), p);
  p = await page(h, "Seated EZ overhead extension");
  check("AF19: a close variant keeps the label and says its grade is one lower", p && p.chips.includes("Tested best for triceps") && /one grade lower/.test(await h.ev(`frApi.selRows("Seated EZ overhead extension")[0].detail`)), p);
  p = await page(h, "Lat pulldown (wide overhand)");
  check("AF19: an untested back exercise shows No direct test, not a warning", p && p.chips.join() === "No direct test" && /lats/.test(p.text) && !/warning|avoid|worse|bad/i.test(p.text), p);
  check("AF19: chips are neutral grey, never red or green", p && p.bg.every(c => { const m = c.match(/\d+/g).map(Number); return Math.abs(m[0] - m[1]) < 8 && Math.abs(m[1] - m[2]) < 8; }), p && p.bg);
  const audit = await h.ev(`(() => { const F = frApi, names = new Set(CAT.map(e => e.name.toLowerCase())), bad = [], long = [], tiers = new Set();
    for (const e of CAT) for (const r of F.selRows(e.name, e.cred)) { tiers.add(r.label.replace(/ for .*/, "")); if (r.reason.length > 90) long.push(r.reason); }
    const src = String(window.GN_FR); for (const m of src.matchAll(/\\[\\[("[^\\]]+")\\], \\[([^\\]]*)\\]/g)) for (const n of JSON.parse("[" + m[1] + (m[2] ? "," + m[2] : "") + "]")) if (!names.has(n.toLowerCase())) bad.push(n);
    return { bad, long, tiers: [...tiers], emg: /EMG/.test(CAT.map(e => F.selRows(e.name, e.cred).map(r => r.reason).join()).join()) }; })()`);
  check("AF19: every labelled name is in the catalogue", !audit.bad.length, audit.bad);
  check("AF19: every reason line is 90 characters or less", !audit.long.length, audit.long);
  check("AF19: only the three labels exist", audit.tiers.every(t => ["Tested best", "Tested good", "No direct test"].includes(t)), audit.tiers);
  check("AF19: no reason line uses muscle activity (EMG)", !audit.emg);

  // AF89
  check("AF89: private by default: a shared session link has no name", await h.ev(`isPriv() && workoutData(1, "D1").by === ""`));
  await h.page.evaluate(() => location.hash = "#me/share"); await h.page.waitForTimeout(500);
  check("AF89: Me › Friends and sharing has the switch, On", await h.ev(`document.querySelector('[data-set="priv"] .on')?.dataset.v === "on"`));
  await h.page.click('[data-set="priv"] button[data-v="off"]'); await h.page.waitForTimeout(300);
  check("AF89: switched Off by an adult: the name goes on shares", await h.ev(`!isPriv() && workoutData(1, "D1").by === "Sam"`));

  // AF87
  const inv = await h.ev(`(() => { const d = frApi.inviteData(); return { d, s: JSON.stringify(d) }; })()`);
  check("AF87: the invite holds the plan", inv.d && inv.d.s.length >= 3 && inv.d.s.every(z => z[1].length), inv.d && inv.d.s.length);
  check("AF87: the invite holds no name and no loads", !/Sam/.test(inv.s) && !/"by"|kg|load/i.test(inv.s), inv.s.slice(0, 200));
  const evil = await h.ev(`(() => { const t = b64u(JSON.stringify({ v: 1, s: [["=IMPORTXML(1)", [["=HYPERLINK(1)", 5000, "-1+IMAGE(2)", "9"]]]] })), p = frApi.inviteRead(t); const x = p.weeks[0].sessions[0].ex[0];
    return { sets: x.sets, reps: x.reps, rir: x.rir, cell: textSafe(x.name), broken: frApi.inviteRead("not-json") }; })()`);
  check("AF87: someone else's link is cleaned: sets capped, odd reps and RIR replaced, formulas quoted", evil.sets === 5 && evil.reps === "8-12" && evil.rir === "1-2" && evil.cell.startsWith("'") && evil.broken === null, evil);
  const url = await h.ev(`location.href.split("#")[0] + "#invite=" + b64u(JSON.stringify(frApi.inviteData()))`);
  await h.browser.close();

  h = await open({ hash: "#invite=" + url.split("#invite=")[1] }); await h.page.waitForTimeout(1500);
  const got = await h.page.evaluate(() => ({ hash: location.hash, text: document.querySelector("#view").innerText }));
  check("AF87: opening the link offers the plan on Plan › Import", got.hash === "#plan/import" && /A starter plan from a friend/.test(got.text) && /Nobody|No name, loads or history/.test(got.text), got.hash);
  check("AF87: no reward or count of invites anywhere", !/reward|points|bonus|unlock/i.test(got.text));

  // AF93
  check("AF93: no numbers from an exercise name reach the card", await h.ev(`frApi.liftTxt("Incline DB press (30 deg)") === "Incline DB press" && !/\\d/.test(frApi.liftTxt("21s (barbell curl partials)"))`), await h.ev(`frApi.liftTxt("21s (barbell curl partials)")`));
  await h.ev(`frApi.sh.name = "Alex"; frApi.sh.lift = "Barbell bench press"; 1`);
  const shot = await h.ev(`frApi.shoutCanvas().then(c => ({ w: c.width, h: c.height, url: c.toDataURL().length }))`);
  check("AF93: the shout-out is a 1080 x 1350 picture", shot.w === 1080 && shot.h === 1350 && shot.url > 5000, shot);
  await h.page.evaluate(() => location.hash = "#me/share"); await h.page.waitForTimeout(400);
  await h.page.click('[data-act="frshout"]'); await h.page.waitForTimeout(800);
  const sheet = await h.page.evaluate(() => { const s = document.getElementById("frshout"); return s && { on: s.classList.contains("on"), text: s.innerText }; });
  check("AF93: Me › Send a shout-out opens the card with preset words, name and exercise only", sheet && sheet.on && /Huge lift/.test(sheet.text) && /no numbers, body data or gym/.test(sheet.text) && !/\bkg\b|body ?weight|sleep/i.test(sheet.text.replace(/no numbers, body data or gym/, "")), sheet);
  check("AF93: private profile leaves the sender's name off", /Your name is left off/.test(sheet.text));
  await h.page.fill("#frName", "Alex<script>1"); await h.page.dispatchEvent("#frName", "change"); await h.page.waitForTimeout(500);
  check("AF93: the name keeps letters only", await h.ev(`frApi.sh.name === "Alexscript"`), await h.ev(`frApi.sh.name`));
  await h.page.evaluate(() => { const i = document.getElementById("frName"); i.value = "Alex Smith"; i.dispatchEvent(new Event("change", { bubbles: true })); }); await h.page.waitForTimeout(500);
  check("AF93: first name only", await h.ev(`frApi.sh.name === "Alex"`), await h.ev(`frApi.sh.name`));
  await h.page.evaluate(() => document.querySelector("[data-fr=close]")?.click());
  await h.ev(`imp = { plan: frApi.inviteRead(b64u(JSON.stringify(frApi.inviteData()))), msg: "", inv: 1 }; location.hash = "#plan/import"; 1`); await h.page.waitForTimeout(500);
  check("AF87: a friend's plan has a Keep my own plan button", await h.ev(`!!document.querySelector("[data-act=invkeep]")`));
  await h.page.click("[data-act=invkeep]"); await h.page.waitForTimeout(400);
  check("AF87: Keep my own plan leaves the plan as it was", await h.ev(`location.hash === "#plan/week" && imp === null`));
  await h.ev(`frLoad(); ls.set("gl.invite", b64u(JSON.stringify(frApi.inviteData()))); location.hash = "#today"; 1`); await h.page.waitForTimeout(800);
  check("AF87: a link opened after fr.js has loaded still opens", await h.ev(`location.hash === "#plan/import" && !ls.get("gl.invite", "")`), await h.ev(`location.hash`));
  check("AF93: changing the name keeps the same Share button (no rebuild)", await h.ev(`(() => { const b = document.querySelector("[data-fr=shsend]"), i = document.getElementById("frName"); i.value = "Kim"; i.dispatchEvent(new Event("change", { bubbles: true })); return document.querySelector("[data-fr=shsend]") === b; })()`));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // teen: the switch stays on and is not offered
  h = await open({ hash: "#me/share", settings: { name: "Jo", age: 16, dob: "2010-06-01", ageOk: { band: "teen", guardian: true }, privOff: true } }); await h.page.waitForTimeout(800);
  check("AF89 teen: private stays on even with an old Off", await h.ev(`isPriv() && shareName() === ""`));
  check("AF89 teen: no Off button", await h.ev(`!document.querySelector('[data-set="priv"]') && /Under 18, this stays on/.test(document.querySelector("#view").innerText)`));
  check("teen: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
