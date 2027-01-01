/* TT13 A-C (Kyle 19 Dec 22:00, no new tab): the training type changes Train, Progress and Plan. A chip at the top of Train
   shows the type and opens the type menu; Strength puts the SBD numbers on Train and opens Progress on SBD; Cardio is Train,
   leaves Plan and gets its own part in Progress. Phone 320 and PC 1400. */
const { open, check, until } = require("../lib.js");
const LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" };
const segs = p => p.evaluate(() => [...document.querySelectorAll("#top .seg a")].map(a => a.textContent.trim() + (a.classList.contains("on") ? "*" : "")).join());
const rail = p => p.evaluate(() => [...document.querySelectorAll("#side a[href^='#progress/'], #side a[href^='#plan/']")].map(a => a.getAttribute("href")).join());
(async () => {
  // ---- phone 320: Muscle
  const a = await open({ settings: { styles: ["pump"], trMode: "lift" }, ls: LS, hash: "#train", vp: [320, 640] }); await a.page.waitForTimeout(800);
  const c = await a.page.evaluate(() => { const b = document.querySelector("#top .trchip"), r = b && b.getBoundingClientRect(); return b && { t: b.querySelector(".nm").textContent, x: r.left, r: r.right, h: r.height, hp: b.getAttribute("aria-haspopup") }; });
  check("phone: the chip at the top of Train names the open type", c && c.t === "Muscle" && c.hp === "menu" && c.x >= 0 && c.r <= 320, c);
  await a.page.click("#top .trchip"); await a.page.waitForTimeout(500);
  check("phone: tapping the chip opens the six training types", await a.page.evaluate(() => document.querySelectorAll(".holdm.on a[data-trsw]").length) === 6);
  await a.page.click('.holdm [data-trsw=str]'); await a.page.waitForTimeout(600);
  check("phone: picking Strength from the chip's menu changes the chip", await a.ev("settings.trMode") === "str" && await a.page.evaluate(() => document.querySelector("#top .trchip .nm")?.textContent) === "Strength");
  await a.ev('(settings.trMode = "lift", saveSettings(), location.hash = "#progress", 1)'); await until(a, 'document.querySelector("#view .ovcols")'); await a.page.waitForTimeout(600);
  check("Muscle: Progress keeps its order and opens on Overview", await segs(a.page) === "Overview*,Strength,SBD,Body,Review", await segs(a.page));
  await a.ev('(location.hash = "#plan/week", 1)'); await a.page.waitForTimeout(500);
  check("Muscle: Plan keeps the Cardio part", /Cardio/.test(await segs(a.page)), await segs(a.page));
  check("no page errors (Muscle)", !a.errs.length, a.errs.slice(0, 3)); await a.browser.close();

  // ---- phone 320: Strength
  const s = await open({ settings: { styles: ["power"], goals: ["strength"], trMode: "str", gymSkip: "2099-01-01", pl: { date: "", name: "", goal: {}, start: { squat: 140, bench: 100, deadlift: 180 } } }, ls: LS, hash: "#train", vp: [320, 640] }); await s.page.waitForTimeout(800);
  const sb = await s.page.evaluate(() => { const e = document.querySelector(".sbdnow"); if (!e) return null; const n = [...e.querySelectorAll(".g b")].map(b => parseFloat(b.textContent.replace(/,/g, ""))), r = e.getBoundingClientRect(); return { n, href: e.getAttribute("href"), top: e.querySelector(".tst")?.textContent, fit: r.left >= 0 && r.right <= 320 }; });
  check("Strength: Train shows squat, bench, deadlift and their total, with today's top set", sb && sb.n.length === 4 && Math.abs(sb.n[0] + sb.n[1] + sb.n[2] - sb.n[3]) < 1.5 && /^Next \w+ top set: [\d.]+ kg × \d$/.test(sb.top) && sb.fit, sb);
  await s.ev("(trainHeader(), 1)");
  check("Strength: the SBD card stays when the header redraws, as after logging a set", await s.page.evaluate(() => !!document.querySelector(".sbdnow")));
  await s.page.click(".sbdnow"); await until(s, 'document.querySelector(".plhome")'); await s.page.waitForTimeout(700);
  check("Strength: the SBD card opens Progress › SBD", await s.page.evaluate(() => location.hash) === "#progress/pl" && /SBD\*/.test(await segs(s.page)));
  await s.ev('(location.hash = "#progress", 1)'); await until(s, 'location.hash === "#progress" && document.querySelector(".plhome")'); await s.page.waitForTimeout(600);
  check("Strength: Progress opens on SBD, and SBD comes first", await segs(s.page) === "SBD*,Overview,Strength,Body,Review", await segs(s.page));
  check("no page errors (Strength)", !s.errs.length, s.errs.slice(0, 3)); await s.browser.close();
  const s0 = await open({ settings: { styles: ["power"], goals: ["strength"], trMode: "str" }, ls: Object.assign({ "gl.cache": { log: [], daily: [] } }, LS), hash: "#train", vp: [320, 640] }); await s0.page.waitForTimeout(800);
  const e0 = await s0.page.evaluate(() => { const e = document.querySelector(".sbdnow"); return e && { none: e.classList.contains("none"), t: e.textContent }; });
  check("Strength with no SBD numbers yet: Train says where to type them", !e0 || (e0.none && /Progress › SBD/.test(e0.t)), e0);
  check("no page errors (Strength, no numbers)", !s0.errs.length, s0.errs.slice(0, 3)); await s0.browser.close();

  // ---- phone 320: Cardio
  const k = await open({ settings: { styles: ["engine"], goals: ["cardio"], trMode: "cardio" }, ls: LS, hash: "#train", vp: [320, 640] }); await k.page.waitForTimeout(1000);
  check("Cardio: Train is the cardio screen with the chip", await k.page.evaluate(() => document.querySelector("#top h1")?.textContent === "Cardio" && document.querySelector("#top .trchip .nm")?.textContent === "Cardio" && !!document.querySelector("[data-cd=t]")));
  await k.ev('(location.hash = "#plan/week", 1)'); await k.page.waitForTimeout(500);
  check("Cardio: the Cardio part leaves Plan", !/Cardio/.test(await segs(k.page)), await segs(k.page));
  await k.ev('(location.hash = "#plan/cardio", 1)'); await k.page.waitForTimeout(500);
  check("Cardio: an old Plan › Cardio link opens Train", await k.page.evaluate(() => location.hash) === "#train");
  await k.ev('(location.hash = "#progress", 1)'); await until(k, 'document.querySelector(".cdwk")'); await k.page.waitForTimeout(1200);
  const kp = await k.page.evaluate(() => ({ bars: document.querySelectorAll(".cdwk span").length, txt: document.getElementById("view").innerText.replace(/\s+/g, " ") }));
  check("Cardio: Progress opens on a Cardio part with 8 weeks of minutes and the steps", /^Cardio\*/.test(await segs(k.page)) && kp.bars === 8 && /Cardio minutes/.test(kp.txt) && /Steps/.test(kp.txt), kp.txt.slice(0, 160));
  await k.page.click('#view a[href="#train"]'); await k.page.waitForTimeout(600);
  check("Cardio: the Progress button goes to Train to log", await k.page.evaluate(() => location.hash) === "#train");
  check("no page errors (Cardio)", !k.errs.length, k.errs.slice(0, 3)); await k.browser.close();

  // ---- PC: the side rail follows the type, the chip moves to the type bar
  for (const [t, want] of [["str", "#progress/pl"], ["cardio", "#progress/cardio"], ["lift", "#progress/overview"]]) {
    const d = await open({ settings: { styles: ["pump"], trMode: t }, ls: LS, hash: "#progress", vp: [1400, 900] }); await d.page.waitForTimeout(900);
    const r = await rail(d.page);
    check(`PC ${t}: the side rail lists ${want.split("/")[1]} first under Progress${t === "cardio" ? " and has no Cardio under Plan" : ""}`, r.split(",")[0] === want && (t !== "cardio" || !/#plan\/cardio/.test(r)), r);
    if (t === "str") { await d.ev('(location.hash = "#train", 1)'); await d.page.waitForTimeout(700); await d.page.click("#top .trchip"); await d.page.waitForTimeout(200);
      check("PC: the chip moves focus to the open type in the type bar", await d.page.evaluate(() => document.activeElement?.closest("#trsw") && document.activeElement.dataset.trsw === "str")); }
    check(`no page errors (PC ${t})`, !d.errs.length, d.errs.slice(0, 3)); await d.browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
