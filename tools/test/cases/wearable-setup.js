// Kyle 19 Dec 18:53: setup asks "Do you use a wearable?" with buttons (No wearable, Whoop, Garmin, Fitbit, Apple Watch, Other with a name box),
// then shows a tip. The answer sets Me › Wearable, so a person who said no never sees wearable boxes and never has to turn them off.
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = () => Object.assign({}, PROFILES.find(p => p.name === "new-friend").opt);
const W = (h, ms = 400) => h.page.waitForTimeout(ms);
(async () => {
  // the page itself, on the smallest phone
  let h = await open(Object.assign(nf(), { vp: [320, 568] }));
  await h.ev(`ob.name = "Sam"; ob.step = OB.indexOf("wear"); obShow(true); obFoot(); 1`); await W(h, 700);
  const pg = () => h.ev(`(() => { const p = document.querySelector("#onboard .obpage:last-child") || document; const t = document.getElementById("obWearTip"), o = document.getElementById("obWearO");
    return { h1: (document.querySelector("#onboard h1") || {}).textContent, opts: [...document.querySelectorAll("[data-obwear] button")].map(b => b.textContent.trim()),
      go: document.getElementById("obGo").disabled || document.getElementById("obGo").hidden, tip: t && !t.classList.contains("hide") ? t.textContent : "", other: !!o && !o.classList.contains("hide"),
      wide: [...document.querySelectorAll("#onboard [data-obwear] button, #obWearTip")].filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).length,
      small: [...document.querySelectorAll("[data-obwear] button")].filter(e => e.getBoundingClientRect().height < 44).length }; })()`);
  let s = await pg();
  check("setup asks Do you use a wearable?", /Do you use a wearable/.test(s.h1), s.h1);
  check("the buttons are No wearable, Whoop, Garmin, Fitbit, Apple Watch and Other", s.opts.map(t => t.split(/\s{2,}|I don|Type/)[0].trim()).join("|").startsWith("No wearable|Whoop|Garmin|Fitbit|Apple Watch|Other"), s.opts);
  check("Continue waits for an answer, and no tip shows yet", s.go && !s.tip, s);
  await h.page.click('[data-obwear] button[data-v="Whoop"]'); await W(h, 300); s = await pg();
  check("Whoop: the tip says how to import Whoop data, and Continue is on", /import your Whoop data in Me › Wearable/.test(s.tip) && !s.go && !s.other, s);
  await h.page.click('[data-obwear] button[data-v="Other"]'); await W(h, 300); s = await pg();
  check("Other: a box for its name opens", s.other && /wearable's app/.test(s.tip), s);
  await h.page.fill("#obWearO", "Oura Ring"); await W(h, 200); s = await pg();
  check("the tip names what they typed", /Oura Ring app/.test(s.tip), s.tip);
  await h.page.click('[data-obwear] button[data-v="None"]'); await W(h, 300); s = await pg();
  check("No wearable: the name box closes and the tip says how to add one later", !s.other && /add it in Me › Wearable/.test(s.tip), s);
  check("320 px phone: no button or tip runs past the screen", !s.wide, s.wide);
  check("every answer button is at least 44 px tall", !s.small, s.small);
  check("page: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // whole setup: the answer reaches Me › Wearable and Today
  for (const [wear, want, tile] of [["None", "None", false], ["Garmin", "Garmin", true], ["Other", "Other", true]]) {
    h = await open(nf());
    const seen = await onboard(h, { wear, wearOther: wear === "Other" ? "Oura Ring" : "", ageOk: undefined });
    await h.ev(`settings.ageOk = { band: "adult" }; document.getElementById("agegate")?.remove(); location.hash = "#today"; render(); 1`); await W(h, 700);
    const r = await h.ev(`({ src: settings.source, name: settings.sourceName || "", has: hasWearable(), tile: !!document.querySelector(".pastetile") })`);
    check(`${wear}: setup shows the wearable page after the gym page`, seen.indexOf("wear") === seen.indexOf("gym") + 1, seen);
    check(`${wear}: Me › Wearable is set to ${want}${wear === "Other" ? " (Oura Ring)" : ""}`, r.src === want && (wear !== "Other" || r.name === "Oura Ring"), r);
    check(`${wear}: Today ${tile ? "shows" : "has no"} Paste stats tile`, r.tile === tile && r.has === tile, r);
    check(`${wear}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // PC setup: the same question on the page "Start, gym and wearable"
  h = await open(Object.assign(nf(), { vp: [1440, 900] }));
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  const pc = await h.ev(`typeof obpApi !== "undefined" && !!obpApi`);
  if (pc) {
    await h.ev(`Object.assign(ob, { name: "Sam", gender: "male", age: 24, act: "desk", goals: ["muscle"], exp: "new", wdays: [0, 2, 4], mins: 60, split: "fb3", wear: "" }); ob.pc = 7; obpApi.obpShow(true); 1`); await W(h, 900);
    const q = () => h.ev(`(() => { const p = document.querySelector("#onboard .op-page:not(.leaving)"), t = p.querySelector("#obpWearTip");
      return { h1: p.querySelector("h1").textContent, n: p.querySelectorAll("[data-pk=wear]").length, go: p.querySelector("#obpGo").disabled, tip: t && !t.classList.contains("hide") ? t.textContent : "" }; })()`);
    let r = await q();
    check("PC: the page is Start, gym and wearable, with 6 wearable buttons, and Continue waits for an answer", /wearable/.test(r.h1) && r.n === 6 && r.go, r);
    await h.page.click('#onboard .op-page:not(.leaving) [data-pk=wear][data-v="Fitbit"]'); await W(h, 300); r = await q();
    check("PC: a pick shows the tip and turns Continue on", /import your Fitbit data/.test(r.tip) && !r.go, r);
  } else check("PC: the PC setup opens on a wide screen with a mouse", false, "obpApi missing");
  check("PC: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
