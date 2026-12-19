/* Training styles (Kyle 19 Dec 19:46-19:56): six one-word styles matched to the card types, a cardio page in setup,
   Train in the main style's colour with a Lifting/Cardio switch, and a bodyweight plan for Calisthenics. Phone and PC. */
const { open, check } = require("../lib.js");
(async () => {
  const st = { styles: ["pump", "engine"], goals: ["muscle"], trMode: "lift" };
  // ---- phone setup: the two new pages after goals
  const h = await open({ ls: { "gl.onboarded": false } });
  check("setup asks the style, then cardio, right after the goals", await h.ev('OB.slice(OB.indexOf("goals"), OB.indexOf("goals") + 3).join()') === "goals,style,cardio");
  check("six styles, one word each", await h.ev('STYLES.map(s => s[1]).join()') === "Strength,Muscle,Endurance,Calisthenics,Hybrid,Conditioning");
  check("each style has its card type and a badge", await h.ev('STYLES.map(s => s[2]).join() === "Power,Pump,Engine,Body,Iron,Grind" && STYLES.every(s => /^<svg/.test(STYLE_ICON[s[0]]))'));
  await h.ev('ob.goals = ["strength"]; ob.styles = []; ob.dir = 1; ob.step = OB.indexOf("style"); obShow(); 1'); await h.page.waitForTimeout(500);
  check("the page opens with a pick from the goals (Get stronger = Strength)", await h.ev('ob.styles.join()') === "power" && await h.page.evaluate(() => document.querySelector(".obsty.on")?.dataset.sty) === "power");
  await h.page.click('.obsty[data-sty=engine]'); await h.page.click('.obsty[data-sty=body]'); await h.page.waitForTimeout(100);
  const lab = await h.page.evaluate(() => [...document.querySelectorAll(".obsty.on")].map(b => b.dataset.sty + ":" + b.querySelector("em").textContent).join());
  check("pick 1 or 2: a third pick replaces the oldest, labels Main and Second", await h.ev('ob.styles.join()') === "engine,body" && lab === "engine:Main,body:Second", lab);
  const page = async (goals, styles) => { await h.ev(`ob.goals = ${JSON.stringify(goals)}; ob.styles = ${JSON.stringify(styles)}; ob.cardio = null; ob.step = OB.indexOf("cardio"); obShow(); 1`); await h.page.waitForTimeout(450);
    return h.page.evaluate(() => document.querySelector(".obpage:last-child").innerText.replace(/\s+/g, " ")); };
  const t1 = await page(["muscle"], ["engine"]);
  check("Endurance comes with its cardio plan (Better cardio: 90 min, building to 240)", /Your cardio plan/i.test(t1) && /90 min, building to 240/.test(t1) && !/Not now/.test(t1), t1.slice(0, 160));
  const t2 = await page(["fitness"], ["pump"]);
  check("a cardio goal gets the plan as an offer that is not required", /not required/i.test(t2) && /Add the cardio plan/.test(t2) && /Not now/.test(t2), t2.slice(0, 160));
  const t3 = await page(["muscle"], ["pump"]);
  check("Build muscle is told it does not need cardio, with the step rule (Conditioning 12.15)", /do not need cardio/.test(t3) && /5,000/.test(t3) && /7,000/.test(t3) && !/10,000/.test(t3), t3.slice(0, 200));
  await h.page.click('[data-obcd] [data-v="1"]'); check("Add cardio anyway is kept", await h.ev("ob.cardio") === true);
  check("no page errors (phone setup)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- cardio plan follows the style and the setup answer
  const c = await open({ settings: st });
  check("Endurance style sets the Better cardio plan", await c.ev('cardioGoal()') === "cardio");
  check("'Not now' means no cardio plan", await c.ev('(settings.styles = ["pump"], settings.goals = ["fitness"], settings.cardioPlan = false, cardioGoal())') === undefined);
  check("Hybrid alone gets the Get fitter plan", await c.ev('(settings.styles = ["iron"], settings.goals = ["muscle"], settings.cardioPlan = true, cardioGoal())') === "fitness");
  await c.browser.close();

  // ---- Train: colour and switch
  const t = await open({ settings: st, hash: "#train" }); await t.page.waitForTimeout(600);
  const look = () => t.page.evaluate(() => ({ sw: [...document.querySelectorAll("#trsw button")].map(b => b.textContent.trim() + (b.classList.contains("on") ? "*" : "")).join(), acc: document.documentElement.style.getPropertyValue("--orange").trim(), sty: document.documentElement.dataset.sty, cd: document.documentElement.classList.contains("trcardio"), h1: document.querySelector("#top h1")?.textContent }));
  const a = await look();
  check("Train shows the switch, Lifting on, in the Muscle colour (Pump pink)", a.sw === "Lifting*,Cardio" && a.acc.toUpperCase() === "#FF2E7E" && a.sty === "pump", a);
  await t.page.click('#trsw [data-trsw=cardio]'); await t.page.waitForTimeout(500);
  const b = await look();
  check("Cardio turns Train blue and shows the cardio plan", b.cd && b.sty === "engine" && b.acc.toUpperCase() === "#2F80FF" && b.h1 === "Cardio" && b.sw === "Lifting,Cardio*", b);
  check("the choice is kept", await t.ev("settings.trMode") === "cardio");
  await t.page.click('#trsw [data-trsw=lift]'); await t.page.waitForTimeout(500);
  check("Lifting comes back", !(await look()).cd && await t.page.evaluate(() => !!document.querySelector("#deck, .sessdone, .fkbar")));
  await t.ev('location.hash = "#today"'); await t.page.waitForTimeout(500);
  check("other tabs keep the theme accent", await t.page.evaluate(() => !document.documentElement.dataset.sty && document.documentElement.style.getPropertyValue("--orange").trim().toUpperCase() === "#FF5A1F"));
  check("no page errors (Train)", !t.errs.length, t.errs.slice(0, 3)); await t.browser.close();
  const n = await open({ settings: { styles: ["power"], goals: ["strength"], cardioPlan: false }, hash: "#train" }); await n.page.waitForTimeout(600);
  check("no cardio plan: no switch, Train keeps the orange", await n.page.evaluate(() => !document.getElementById("trsw") && document.documentElement.dataset.sty === "power"));
  await n.browser.close();

  // ---- Calisthenics: a bodyweight plan with one skill hold a day
  const p = await open({});
  const plan = JSON.parse(await p.ev('JSON.stringify((pl => ({ ses: pl.ses.map(s => s.ex.map(x => [x.name, eqOf(x.name), !!x.skill])), notes: pl.notes }))(pbBuild(Object.assign(pbDefaults(), { days: 4, exp: "int", mins: 60, kit: "bw", style: "body", lay: "" }))))'));
  check("every Calisthenics day opens with a skill hold", plan.ses.every(s => s[0][2]), plan.ses.map(s => s[0][0]));
  check("every exercise is bodyweight", plan.ses.every(s => s.every(x => x[1] === "bw")), plan.ses.flat().filter(x => x[1] !== "bw").map(x => x[0]));
  check("each day has real work after the hold", plan.ses.every(s => s.length >= 4), plan.ses.map(s => s.length));
  check("the plan says the hold reps are seconds", plan.notes.some(x => /seconds per hold/.test(x)));
  await p.browser.close();

  // ---- PC setup asks the same
  const d = await open({ ls: { "gl.onboarded": false }, vp: [1833, 1000] });
  await d.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  await d.ev('ob.goals = ["fitness"]; ob.styles = []; ob.pc = 3; obpApi.obpShow(); 1');
  await d.page.waitForTimeout(600);
  const pc = await d.page.evaluate(() => ({ n: document.querySelectorAll("#onboard .op-page:not(.leaving) .op-sty").length, on: [...document.querySelectorAll("#onboard .op-page:not(.leaving) .op-sty.on")].map(b => b.dataset.psty).join(), cd: document.querySelector("#onboard .op-page:not(.leaving) #obpCd")?.innerText || "" }));
  check("PC goals page shows the 6 styles, one picked from the goals, and its cardio line (Get fitter = Hybrid, which has a plan)", pc.n === 6 && pc.on === "iron" && /comes with a cardio plan/.test(pc.cd), pc);
  await d.page.click('#onboard .op-page:not(.leaving) [data-psty=engine]'); await d.page.waitForTimeout(150);
  check("PC: picking Endurance adds it and says the plan comes with it", await d.ev("ob.styles.join()") === "iron,engine" && /comes with a cardio plan/.test(await d.page.evaluate(() => document.getElementById("obpCd").innerText)));
  check("no page errors (PC)", !d.errs.length, d.errs.slice(0, 3)); await d.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
