// QA round 2 (19 Dec): setup body answers at the edges.
// 1. A weight left at its default (phone wheel not moved) is saved, so the food targets work on Today.
// 2. PC: a typed height or weight outside the wheel limits blocks Continue and Enter and says the limit.
// 3. Every unit keeps to 100-250 cm and 25-350 kg (ft/in, lb, st/lb), on the phone wheels and the PC boxes (widened 22 Dec
//    from 120-230 cm and 35-250 kg so the extreme bodies of the nutrition hunt, 30 kg, 300 kg, 100 cm and 250 cm, can set up).
// 4. PC: a decimal age is refused. 5. PC: "1 day" and "1 session", not "1 days". 6. Avatar initials keep a whole emoji.
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
const W = (h, ms) => h.page.waitForTimeout(ms || 450);
const wheel = (h, id, v) => h.page.evaluate(async ([id, v]) => {   // a flick of one wheel to a value
  const w = document.getElementById("wh_" + id), items = [...w.querySelectorAll(".wi")].map(x => +x.textContent); let k = items.indexOf(v); if (k < 0) k = v < items[0] ? 0 : items.length - 1;
  w.scrollTop = k * 44; w.dispatchEvent(new Event("scroll")); await new Promise(r => setTimeout(r, 150)); }, [id, v]);
const on = (h, id) => h.page.evaluate(id => +document.querySelector(`#wh_${id} .wi.on`)?.textContent, id);
const read = h => h.page.evaluate(() => document.getElementById("obRead").textContent);

(async () => {
  // 1. phone: the weight wheel is never moved
  let h = await open(Object.assign({}, nf.opt, { vp: [390, 844] }));
  await onboard(h, { split: "own" }); await W(h, 3600);
  const sw = await h.ev("settings.weight"), np = await h.ev("JSON.stringify(nutriPlan())");
  check("phone, weight left at 72 kg: the weight is saved", sw === 72, sw);
  check("phone, weight left at 72 kg: food targets exist (kcal and protein)", np !== "null" && /"prot":\d/.test(np), np.slice(0, 80));
  check("phone: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 3. phone wheels: 8'11", 4 st 0 lb, 55 st 13 lb and 50 lb stay inside 100-250 cm and 25-350 kg, and the wheel agrees
  h = await open(Object.assign({}, nf.opt, { vp: [390, 844] }));
  const unit = async (k, u) => { await h.page.evaluate(([k, u]) => document.querySelector(`[data-obu=${k}] [data-v="${u}"]`).click(), [k, u]); await W(h, 500); };
  await h.ev("ob.step = OB.indexOf('height'); obShow()"); await W(h, 600);
  await unit("hu", "ftin"); await wheel(h, "hft", 8); await wheel(h, "hin", 11); await W(h, 900);
  // the wheel snaps back to the limit with a smooth scroll; on a slow runner that can take more than 900 ms
  let hcm, r, wf, wi; for (let t = 0; t < 10; t++) { hcm = await h.ev("ob.hcm"); r = await read(h); wf = await on(h, "hft"); wi = await on(h, "hin"); if (r === `${wf}′ ${wi}″`) break; await W(h, 300); }
  check("phone 8′ 11″: height kept at 250 cm or less", hcm <= 250, hcm);
  check("phone 8′ 11″: the wheels and the readout agree", r === `${wf}′ ${wi}″`, `${r} vs ${wf}′ ${wi}″`);
  await unit("hu", "cm"); r = await read(h); check("phone 8′ 11″ then cm: the cm wheel matches the readout", r === (await on(h, "hcm")) + " cm", r + " vs " + await on(h, "hcm"));
  await h.ev("ob.step = OB.indexOf('weight'); obShow()"); await W(h, 600);
  for (const [s, l] of [[4, 0], [55, 13]]) {
    await unit("wu", "st"); await wheel(h, "wst", s); await wheel(h, "wsl", l); await W(h, 900);
    const kg = await h.ev("ob.wkg"); r = await read(h);
    check(`phone ${s} st ${l} lb: weight kept within 25 to 350 kg`, kg >= 25 && kg <= 350, kg);
    check(`phone ${s} st ${l} lb: the wheels and the readout agree`, r === `${await on(h, "wst")} st ${await on(h, "wsl")} lb`, r);
    await unit("wu", "kg"); r = await read(h); check(`phone ${s} st ${l} lb then kg: the kg wheel matches the readout`, r === (await on(h, "wkg")) + " kg", r + " vs " + await on(h, "wkg"));
  }
  await unit("wu", "lb"); await wheel(h, "wlb", 50); await W(h, 500);
  check("phone 50 lb (23 kg): the lb wheel starts at 25 kg or more", (await h.ev("ob.wkg")) >= 25, await h.ev("ob.wkg"));
  check("phone wheels: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 2, 3, 4. PC: typed values out of range
  h = await open(Object.assign({}, nf.opt, { vp: [1440, 900] })); const p = h.page;
  await p.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  const cur = "#onboard .op-page:not(.leaving) ";
  const dis = () => p.evaluate(s => document.querySelector(s + "#obpGo").disabled, cur);
  const kick = () => p.evaluate(s => document.querySelector(s + ".op-kick")?.textContent || "", cur);
  const type = async (id, v) => { await p.fill(cur + `[data-tn=${id}]`, String(v)); await p.dispatchEvent(cur + `[data-tn=${id}]`, "input"); await W(h, 80); };
  const msg = () => p.evaluate(s => [...document.querySelectorAll(s + "[role=alert]")].filter(m => !m.hidden).map(m => m.textContent).join(" "), cur);
  await p.click(cur + "#obpGo"); await W(h);
  await p.fill("#obpName", "Sam"); await p.dispatchEvent("#obpName", "input"); await p.click(cur + "[data-pk=gender][data-v=male]");
  await type("bd", "1.5");   // SG8: a birth date, not an age
  check("PC birth day 1.5: Continue is off", await dis(), await h.ev("ob.age"));
  check("PC birth day 1.5: the reason shows", /Enter a real date/.test(await msg()), await msg());
  await type("bd", "1"); await p.click(cur + "#obpGo"); await W(h);
  check("PC: on page 2", /Step 2/.test(await kick()), await kick());
  await p.click(cur + "[data-pk=act][data-v=desk]");
  const seg = async (k, u) => { await p.click(cur + `[data-pseg=${k}] [data-v=${u}]`); await W(h, 100); };
  const bad = [["hu", "cm", [["cm", 50]], /100 to 250 cm/], ["hu", "cm", [["cm", 300]], /100 to 250 cm/],
    ["hu", "ftin", [["ft", 3], ["in", 0]], /3′ 4″ to 8′ 2″/], ["hu", "ftin", [["ft", 8], ["in", 11]], /3′ 4″ to 8′ 2″/], ["hu", "ftin", [["ft", 0], ["in", 13]], /3′ 4″ to 8′ 2″/], ["hu", "ftin", [["ft", 8], ["in", 3]], /3′ 4″ to 8′ 2″/],
    ["wu", "kg", [["kg", -10]], /25 to 350 kg/], ["wu", "kg", [["kg", 0]], /25 to 350 kg/], ["wu", "kg", [["kg", 20]], /25 to 350 kg/], ["wu", "kg", [["kg", 500]], /25 to 350 kg/],
    ["wu", "lb", [["lb", 1000]], /56 to 771 lb/], ["wu", "lb", [["lb", 50]], /56 to 771 lb/],
    ["wu", "st", [["st", 3], ["sl", 13]], /4 st 0 lb to 55 st 1 lb/], ["wu", "st", [["st", 55], ["sl", 13]], /4 st 0 lb to 55 st 1 lb/]];
  for (const [k, u, vals, re] of bad) {
    const tag = `PC ${vals.map(v => v[1] + " " + v[0]).join(" ")}`;
    await seg(k, u); for (const [id, v] of vals) await type(id, v);
    const before = [await h.ev("ob.hcm"), await h.ev("ob.wkg")];
    check(`${tag}: Continue is off`, await dis());
    check(`${tag}: the limit shows`, re.test(await msg()), await msg());
    await p.focus(cur + `[data-tn=${vals[0][0]}]`); await p.keyboard.press("Enter"); await W(h);
    check(`${tag}: Enter stays on page 2`, /Step 2/.test(await kick()), await kick());
    if (!/Step 2/.test(await kick())) { await p.click(cur + "[data-pa=back]"); await W(h); }
    const after = [await h.ev("ob.hcm"), await h.ev("ob.wkg")];
    check(`${tag}: height and weight stay within limits`, after[0] >= 100 && after[0] <= 250 && after[1] >= 25 && after[1] <= 350, JSON.stringify([before, after]));
    await seg(k, u === "cm" || u === "ftin" ? (u === "cm" ? "ftin" : "cm") : (u === "kg" ? "lb" : "kg"));   // a unit switch clears the bad box
  }
  await seg("hu", "cm"); await type("cm", 180); await seg("wu", "kg"); await type("kg", 80);
  check("PC 180 cm, 80 kg: Continue is on and no limit shows", !(await dis()) && !(await msg()), await msg());

  // 5. PC plurals on the Done page: 1 training day, 45 min
  await h.ev(`Object.assign(ob, { goals: ["muscle"], exp: "new", wdays: [0], mins: 45, split: "fb1", start: "2026-12-14", focus: "balanced" }); ob.pc = 10; obpApi.obpShow(true); 1`); await W(h, 800);
  const done = await p.evaluate(() => document.getElementById("onboard").textContent);
  check("PC Done: '1 day', not '1 days'", /Full body.*1 day(?!s)/.test(done) && !/1 days/.test(done), (done.match(/.{0,30}1 days?.{0,10}/) || [""])[0]);
  check("PC Done: '1 session of 45 min', not '1 sessions'", /1 session of 45 min/.test(done) && !/1 sessions/.test(done), (done.match(/.{0,20}1 sessions?.{0,20}/) || [""])[0]);
  check("PC: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 6. avatar initials from an emoji name
  h = await open(nf.opt);
  const ini = await h.ev(`(() => { settings.name = "💪🔥🏋️"; return initialsOf(settings.name, "M"); })()`), ini2 = await h.ev(`(() => { settings.name = "Sam Lee"; return initialsOf(settings.name, "M"); })()`);
  check("emoji name: initials are whole characters", ini.length && !/[\uD800-\uDFFF]/.test(ini.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, "")), JSON.stringify(ini));
  check("Sam Lee: initials SL", ini2 === "SL", ini2);
  await h.browser.close();
})();
