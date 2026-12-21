/* Training type colours and routes (Kyle 19 Dec 21:31-21:32): the six app colours he picked, in light and dark, in every
   colour-vision mode and in setup, and every button of the hold menus, the PC type bar and the setup style pages goes
   where it should. Phone 390 and 320, PC 1400. */
const fs = require("fs"), path = require("path");
const { open, check } = require("../lib.js");
const HEX = { lift: ["#FF5A1F", "#FF5A1F"], str: ["#D61F35", "#FF3B4E"], cardio: ["#0B8A90", "#19D3DA"], body: ["#1E8E3E", "#3CCB5A"], iron: ["#9A6B00", "#FFC23D"], grind: ["#8B3FE6", "#A45CFF"] };   // [light, dark]
const STY = { power: "str", pump: "lift", engine: "cardio", body: "body", iron: "iron", grind: "grind" };   // setup style -> the Train type with the same colour
const NAME = { lift: "Muscle", str: "Strength", cardio: "Cardio", body: "Calisthenics", iron: "Hybrid", grind: "Conditioning" };
const rgb = h => `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(", ")})`;
const STD = "power,pump,engine,body,iron,grind", CVO = "power,pump,iron,body,engine,grind";

// ---- 1. the numbers: Machado 2009 (severity 1), CIE Lab, dE76, on the --sc and --se values in app.css
const css = fs.readFileSync(path.join(__dirname, "../../../app.css"), "utf8");
const sc = {}, se = {};
for (const k of STD.split(",")) { const m = css.match(new RegExp(`\\.sty-${k}\\{--sc:([^;]+);--se:(#[0-9A-Fa-f]{6})\\}`)); if (m) { const v = m[1].match(/#[0-9A-Fa-f]{6}/g); sc[k] = [v[0], v[v.length - 1]]; se[k] = m[2]; } }
check("app.css has a colour and a gradient end for all six styles", Object.keys(sc).length === 6, sc);
check("setup colours are Kyle's picks (light and dark)", Object.entries(STY).every(([k, t]) => sc[k] && sc[k][0].toUpperCase() === HEX[t][0] && sc[k][1].toUpperCase() === HEX[t][1]), sc);
const MX = { protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]] };
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lab = (h, t) => { let l = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)); if (t) l = MX[t].map(r => Math.min(1, Math.max(0, r[0] * l[0] + r[1] * l[1] + r[2] * l[2])));
  const f = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116, X = f((0.4124 * l[0] + 0.3576 * l[1] + 0.1805 * l[2]) / 0.95047), Y = f(0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]), Z = f((0.0193 * l[0] + 0.1192 * l[1] + 0.9505 * l[2]) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ks = STD.split(","), close = [];
for (const t of [null, "protan", "deutan", "tritan"]) for (const th of [0, 1]) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
  const a = ks[i], b = ks[j], d0 = dE(lab(sc[a][th], t), lab(sc[b][th], t)), d1 = dE(lab(se[a], t), lab(se[b], t));
  if ((t ? Math.max(d0, d1) : d0) < 20) close.push([t || "standard", th ? "dark" : "light", a, b, d0.toFixed(1), d1.toFixed(1)]); }
check("no two styles look alike (dE 20) in standard, red-weak, green-weak or blue-yellow, light or dark", !close.length, close);
const lum = h => { const l = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
check("the gradient ends run light to dark in colour order", CVO.split(",").every((k, i, a) => !i || lum(se[a[i - 1]]) > lum(se[k])), CVO.split(",").map(k => se[k]));

(async () => {
  // ---- 2. the hold menu on the phone: every type, from Today, light and dark
  for (const [th, ti] of [["light", 0], ["dark", 1]]) {
    const h = await open({ settings: { styles: ["pump"], goals: ["muscle"], trMode: "lift", theme: th }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" }, hash: "#today" }); await h.page.waitForTimeout(600);
    const bad = [];
    for (const t of Object.keys(HEX)) {
      await h.ev('(location.hash = "#today", 1)'); await h.page.waitForTimeout(300);
      await h.ev('(holdOpen(document.querySelector("#tabs a[data-r=train]")), 1)'); await h.page.waitForTimeout(450);
      await h.page.click(`.holdm [data-trsw=${t}]`); await h.page.waitForTimeout(500);
      const s = await h.page.evaluate(() => ({ hash: location.hash, menu: !!document.querySelector(".holdm"), acc: getComputedStyle(document.documentElement).getPropertyValue("--orange").trim(), h1: document.querySelector("#top h1")?.textContent, tag: document.querySelector("#top .trchip .nm")?.textContent || "", tagC: document.querySelector("#top .trchip i") ? getComputedStyle(document.querySelector("#top .trchip i")).backgroundColor : "" }));
      await h.ev('(holdOpen(document.querySelector("#tabs a[data-r=train]")), 1)'); await h.page.waitForTimeout(450);
      const m = await h.page.evaluate(() => ({ ic: [...new Set([...document.querySelectorAll(".holdm a[data-trsw]:not(.on) b")].map(b => getComputedStyle(b).color))], on: document.querySelector(".holdm a.on")?.dataset.trsw, fill: document.querySelector(".holdm a.on b") ? getComputedStyle(document.querySelector(".holdm a.on b")).backgroundColor : "", ink: (() => { const d = document.createElement("i"); d.style.color = "var(--ink)"; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })() }));   // Kyle 21 Dec: the other icons are ink, as on the other tabs' hold menus
      await h.ev('(holdClose(), 1)');
      const want = rgb(HEX[t][ti]), ok = s.hash === "#train" && !s.menu && await h.ev("settings.trMode") === t && m.on === t && m.ic.length === 1 && m.ic[0] === m.ink && m.fill === want
        && s.tag === NAME[t] && s.tagC === want && (t !== "cardio" || s.h1 === "Cardio");
      if (!ok) bad.push([t, s, m, want]);
    }
    check(`${th}: each of the six hold-menu types opens Train in its colour, shows its name in the type chip, fills the open type in its colour and keeps the other icons ink`, !bad.length, bad);
    check(`${th}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // ---- 3. the other tabs' hold menus still go where they say (RW120: a Wednesday in week 1, so Plan has today's session)
  const o = await open({ ls: { "gl.holdDone": 1, "gl.privacySeen": "2099-01-01" }, hash: "#today", now: "2026-12-16T09:00:00" }); await o.page.waitForTimeout(600);
  const want = { today: ["#today", "#today", "#train"], progress: ["#progress/body", "#progress/review"], plan: ["#train", "#today", "#plan"] }, got = {};
  for (const r of Object.keys(want)) { got[r] = [];
    for (const i of want[r].keys()) { await o.ev(`(holdOpen(document.querySelector("#tabs a[data-r=${r}]")), 1)`); await o.page.waitForTimeout(450); await o.page.locator(".holdm a").nth(i).click(); await o.page.waitForTimeout(450); got[r].push(await o.page.evaluate(() => location.hash));
      await o.page.evaluate(() => document.querySelectorAll(".sheet.on").forEach(e => e.classList.remove("on"))); } }
  check("Today, Progress and Plan hold menus: all eight shortcuts go to their screen", JSON.stringify(got) === JSON.stringify(want), got);
  await o.ev('(location.hash = "#train", 1)'); await o.page.waitForTimeout(400);
  const ar = await o.page.evaluate(() => [...document.querySelectorAll("#tabs a[data-r]")].map(a => a.dataset.r + ":" + (a.getAttribute("aria-haspopup") || "")).join());
  check("tabs with a hold menu say so to screen readers", /train:menu/.test(ar) && /today:menu/.test(ar), ar);
  await o.page.focus("#tabs a[data-r=train]"); await o.page.keyboard.press("Shift+F10"); await o.page.waitForTimeout(450);
  const kf = await o.page.evaluate(() => ({ n: document.querySelectorAll(".holdm a[data-trsw]").length, f: document.activeElement?.dataset.trsw }));
  check("keyboard: Shift+F10 on Train opens the types and puts focus on the open type", kf.n === 6 && kf.f === "lift", kf);
  await o.page.keyboard.press("Escape"); await o.page.waitForTimeout(200);
  check("keyboard: Escape closes it and focus goes back to the Train tab", await o.page.evaluate(() => !document.querySelector(".holdm") && document.activeElement?.dataset.r === "train"));
  check("no page errors (other menus)", !o.errs.length, o.errs.slice(0, 3)); await o.browser.close();

  // ---- 4. 320 px: six buttons on screen, 44 px or more, closer than before but not touching
  const w = await open({ ls: { "gl.holdDone": 1 }, hash: "#train", vp: [320, 640] }); await w.page.waitForTimeout(500);
  await w.ev('(holdOpen(document.querySelector("#tabs a[data-r=train]")), 1)'); await w.page.waitForTimeout(600);
  const geo = await w.page.evaluate(() => { const a = [...document.querySelectorAll(".holdm a")].map(x => x.getBoundingClientRect()), b = [...document.querySelectorAll(".holdm a b")].map(x => x.getBoundingClientRect());
    let gap = 99; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const dx = Math.max(b[j].left - b[i].right, b[i].left - b[j].right), dy = Math.max(b[j].top - b[i].bottom, b[i].top - b[j].bottom); gap = Math.min(gap, Math.max(dx, dy)); }
    return { in: a.every(r => r.left >= 0 && r.right <= innerWidth), big: a.every(r => r.width >= 44 && r.height >= 44), gap: Math.round(gap), step: Math.round(b[1].left - b[0].left) }; });
  check("320 px: all six inside the screen and at least 44 px", geo.in && geo.big, geo);
  check("the circles are closer than before (76 px apart since RW119, was 80) and still do not touch", geo.step === 76 && geo.gap >= 8, geo);
  await w.browser.close();

  // ---- 5. PC: the type bar, every button
  const pc = await open({ settings: { styles: ["pump"], trMode: "lift" }, hash: "#train", vp: [1400, 900] }); await pc.page.waitForTimeout(700);
  const seen = async () => pc.page.evaluate(() => { const r = document.getElementById("trsw")?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= 400 && r.width > 600; });
  check("PC: the type bar is on screen at the top of Train, full width (it was below the exercise card)", await seen());
  await pc.ev("(trainHeader(), 1)"); check("PC: the bar stays when the header redraws, as after logging a set", await seen());
  const pbad = [];
  for (const t of Object.keys(HEX)) { await pc.page.click(`#trsw [data-trsw=${t}]`); await pc.page.waitForTimeout(400);
    const s = await pc.page.evaluate(() => ({ on: document.querySelector("#trsw .on")?.dataset.trsw, cd: document.documentElement.classList.contains("trcardio") }));
    if (await pc.ev("settings.trMode") !== t || s.on !== t || s.cd !== (t === "cardio")) pbad.push([t, s]); }
  check("PC: each of the six bar buttons switches Train to its type", !pbad.length, pbad);
  check("no page errors (PC bar)", !pc.errs.length, pc.errs.slice(0, 3)); await pc.browser.close();

  // ---- 6. setup, phone and PC: colours in light and dark, order and gradients in every colour-vision mode, every button picks
  for (const cv of ["", "protan", "deutan", "tritan", "safe", "grey"]) for (const [th, ti] of [["light", 0], ["dark", 1]]) {
    const s = await open({ ls: { "gl.onboarded": false }, settings: { cv, theme: th } }); await s.page.waitForTimeout(300);
    await s.ev('(ob.goals = ["muscle"], ob.styles = [], ob.dir = 1, ob.step = OB.indexOf("style"), obShow(), 1)'); await s.page.waitForTimeout(500);
    const r = await s.page.evaluate(() => [...document.querySelectorAll(".obpage:last-child .obsty")].map(b => ({ k: b.dataset.sty, c: getComputedStyle(b.querySelector(".stic")).color, sc: getComputedStyle(b).getPropertyValue("--sc").trim(), g: getComputedStyle(b.querySelector(".stband")).backgroundImage })));
    const order = r.map(x => x.k).join(), grad = r.every(x => cv ? /gradient/.test(x.g) : x.g === "none");
    check(`setup ${cv || "standard"} ${th}: order ${cv ? "by colour" : "standard"}, ${cv ? "gradient" : "solid"} bands`, order === (cv ? CVO : STD) && grad, { order, g: r[0] && r[0].g.slice(0, 40) });
    if (!cv) { const cbad = r.filter(x => !new RegExp(HEX[STY[x.k]][ti], "i").test(x.sc)); check(`setup ${th}: each style has Kyle's colour`, !cbad.length, cbad); }
    if (cv === "" && th === "dark") { const picked = [];
      for (const k of STD.split(",")) { await s.ev('(ob.styles = [], ob.styAuto = false, 1)'); await s.page.click(`.obsty[data-sty=${k}]`); await s.page.waitForTimeout(80); picked.push((await s.ev("ob.styles.join()")).split(",").includes(k)); }
      check("setup: every style button can be picked", picked.every(Boolean), picked); }
    check(`setup ${cv || "standard"} ${th}: no page errors`, !s.errs.length, s.errs.slice(0, 3)); await s.browser.close();
  }
  for (const cv of ["", "deutan"]) {
    const d = await open({ ls: { "gl.onboarded": false }, settings: { cv }, vp: [1400, 900] });
    await d.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
    await d.ev('ob.goals = ["muscle"]; ob.styles = []; ob.pc = 3; obpApi.obpShow(); 1'); await d.page.waitForTimeout(600);
    const order = await d.page.evaluate(() => [...document.querySelectorAll("#onboard .op-page:not(.leaving) .op-sty")].map(b => b.dataset.psty).join());
    check(`PC setup ${cv || "standard"}: styles in ${cv ? "colour" : "standard"} order`, order === (cv ? CVO : STD), order);
    if (!cv) { const picked = []; for (const k of STD.split(",")) { await d.ev('(ob.styles = [], ob.styAuto = false, 1)'); await d.page.click(`#onboard .op-page:not(.leaving) [data-psty=${k}]`); await d.page.waitForTimeout(80); picked.push((await d.ev("ob.styles.join()")).split(",").includes(k)); }
      check("PC setup: every style button can be picked", picked.every(Boolean), picked); }
    check(`PC setup ${cv || "standard"}: no page errors`, !d.errs.length, d.errs.slice(0, 3)); await d.browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
