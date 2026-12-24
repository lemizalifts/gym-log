/* Training styles (Kyle 19 Dec 19:46-19:56): six one-word styles matched to the card types, a cardio page in setup,
   Train in the main style's colour with a Muscle/Cardio switch, and a bodyweight plan for Calisthenics. Phone and PC. */
const { open, check, lines } = require("../lib.js");
(async () => {
  const st = { styles: ["pump", "engine"], goals: ["muscle"], trMode: "lift" };
  // ---- phone setup: the two new pages after goals
  const h = await open({ ls: { "gl.onboarded": false } });
  check("setup asks the style, then cardio, right after the goals", await h.ev('OB.slice(OB.indexOf("goals"), OB.indexOf("goals") + 3).join()') === "goals,style,cardio");
  check("six styles, one word each", await h.ev('STYLES.map(s => s[1]).join()') === "Strength,Muscle,Cardio,Calisthenics,Hybrid,Conditioning");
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
  const look = () => t.page.evaluate(() => ({ menu: [...document.querySelectorAll(".holdm a")].map(b => b.textContent.trim() + (b.classList.contains("on") ? "*" : "")).join(), bar: !!document.getElementById("trsw"), acc: document.documentElement.style.getPropertyValue("--orange").trim(), cd: document.documentElement.classList.contains("trcardio"), h1: document.querySelector("#top h1")?.textContent }));
  const hold = async () => { const r = await t.page.evaluate(() => { const b = document.querySelector('#tabs a[data-r=train]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await t.page.mouse.move(r[0], r[1]); await t.page.mouse.down(); await t.page.waitForTimeout(650); await t.page.mouse.up(); await t.page.waitForTimeout(400); };
  const a = await look();
  check("Train has no type bar on the screen, Muscle in the app orange whatever the style", !a.bar && (!a.acc || a.acc.toUpperCase() === "#FF5A1F"), a);
  check("a one-time hint says to hold Train", await t.page.evaluate(() => /Hold Train/.test(document.querySelector(".holdn")?.textContent || "")));
  await hold(); const m = await look();
  check("holding Train opens all six types, Muscle ringed", m.menu === "Muscle*,Strength,Cardio,Calisthenics,Hybrid,Conditioning", m);
  check("the other icons in the menu are ink, as on the other tabs (Kyle 21 Dec); the open type is a filled circle in its colour", await t.page.evaluate(() => { const ink = getComputedStyle(document.querySelector(".holdm")).getPropertyValue("--ink").trim(), d = document.createElement("i"); d.style.color = ink; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return [...document.querySelectorAll(".holdm a:not(.on) b")].every(b => getComputedStyle(b).color === c) && getComputedStyle(document.querySelector(".holdm a.on b")).backgroundColor === "rgb(255, 90, 31)"; }));
  await t.page.click('.holdm [data-trsw=cardio]'); await t.page.waitForTimeout(600);
  const b = await look();
  check("Cardio turns Train the Morning cyan and shows the cardio plan; the menu closes", b.cd && /#19D3DA/i.test(b.acc) && b.h1 === "Cardio" && !b.menu, b);
  check("the choice is kept", await t.ev("settings.trMode") === "cardio");
  await hold(); await t.page.click('.holdm [data-trsw=lift]'); await t.page.waitForTimeout(600);
  check("Muscle comes back", !(await look()).cd && await t.page.evaluate(() => !!document.querySelector("#deck, .sessdone, .fkbar")));
  await t.ev('location.hash = "#today"'); await t.page.waitForTimeout(500);
  check("other tabs keep the theme accent", await t.page.evaluate(() => document.documentElement.style.getPropertyValue("--orange").trim().toUpperCase() === "#FF5A1F"));
  check("no page errors (Train)", !t.errs.length, t.errs.slice(0, 3)); await t.browser.close();
  const pt = await open({ settings: st, hash: "#train", vp: [1400, 900] }); await pt.page.waitForTimeout(700);
  check("PC: the side rail has no hold menu, so Train shows the slim bar with all six types", await pt.page.evaluate(() => [...document.querySelectorAll("#trsw button")].map(b => b.textContent.trim()).join()) === "Muscle,Strength,Cardio,Calisthenics,Hybrid,Conditioning");
  await pt.page.click('#trsw [data-trsw=cardio]'); await pt.page.waitForTimeout(500);
  check("PC: Cardio from the bar works", await pt.ev("settings.trMode") === "cardio" && await pt.page.evaluate(() => document.documentElement.classList.contains("trcardio")));
  check("no page errors (PC Train)", !pt.errs.length, pt.errs.slice(0, 3)); await pt.browser.close();
  const n = await open({ settings: { styles: ["power"], goals: ["strength"], cardioPlan: false }, hash: "#train" }); await n.page.waitForTimeout(600);
  check("no cardio plan: holding Train still shows the types, Train keeps the orange", await n.ev('(holdOpen(document.querySelector("#tabs a[data-r=train]")), document.querySelectorAll(".holdm a[data-trsw]").length)') === 6 && (await n.ev('(holdClose(), 1)')) && await n.page.evaluate(() => document.documentElement.style.getPropertyValue("--orange").trim().toUpperCase() === "#FF5A1F"));
  await n.ev('(settings.trMode = "str", render(), 1)'); await n.page.waitForTimeout(300);
  check("Strength tints Train the World Class red and names the type in the header", /FF3B4E/i.test(await n.page.evaluate(() => document.documentElement.style.getPropertyValue("--orange"))) && await n.page.evaluate(() => /Strength/.test(document.querySelector("#top .trchip")?.textContent || "")));
  await n.ev('(trainHeader(), 1)'); await n.page.waitForTimeout(100);
  check("the type name stays when the header redraws on its own, as after logging a set", await n.page.evaluate(() => /Strength/.test(document.querySelector("#top .trchip")?.textContent || "")));
  await n.ev('location.hash = "#plan/cardio"'); await n.page.waitForTimeout(500);
  await n.ev('(settings.cardioPlan = true, render(), 1)'); await n.page.waitForTimeout(300); await lines(n);
  await n.page.click('[data-act=cdplan][data-v="0"]'); await n.page.waitForTimeout(300);
  check("removing the cardio plan keeps a Strength pick (only Cardio goes back to Muscle)", await n.ev("settings.trMode") === "str");
  await n.ev('(delete settings.cardioPlan, settings.cardioPlan = false, settings.trMode = "lift", location.hash = "#train", render(), 1)'); await n.page.waitForTimeout(300);
  await n.ev('location.hash = "#plan/cardio"'); await n.page.waitForTimeout(500);
  await lines(n); const addB = await n.page.$('[data-act=cdplan][data-v="1"]'); check("Plan › Cardio offers 'Add a cardio plan' after 'Not now'", !!addB);
  if (addB) { await addB.click(); await n.page.waitForTimeout(400); await lines(n); }
  check("adding it there gives a plan and a Remove button", await n.ev("cardioGoal()") === "fitness" && !!(await n.page.$('[data-act=cdplan][data-v="0"]')));
  await n.page.click('[data-act=cdplan][data-v="0"]'); await n.page.waitForTimeout(400);
  check("removing it there turns the plan off", await n.ev("settings.cardioPlan") === false && await n.ev("cardioGoal()") === undefined);
  check("no page errors (no plan)", !n.errs.length, n.errs.slice(0, 3)); await n.browser.close();

  // ---- Train in cardio mode before the Cardio tab has loaded: it redraws once the data comes
  const L = await open({ settings: Object.assign({}, st, { trMode: "cardio" }), hash: "#train" }); await L.page.waitForTimeout(400);
  await L.ev('(D.cardio = undefined, render(), 1)'); await L.page.waitForTimeout(1500);
  check("Train cardio leaves 'Loading' once the cardio data loads", await L.page.evaluate(() => !/Loading…/.test(document.getElementById("view").innerText) && !!document.querySelector("[data-cd=t]")));
  await L.browser.close();

  // ---- setup and the app agree on the plan; a cardio goal added later wins over 'Not now'
  const k = await open({});
  check("Hybrid + Stay healthy: setup page and the app show the same plan", await k.ev('(settings.styles = ["iron"], settings.goals = ["health"], delete settings.cardioPlan, cardioKeyFor(["iron"], ["health"], true) === cardioGoal() && cardioGoal())') === "health");
  await k.ev('(settings.goals = ["muscle"], settings.styles = ["pump"], settings.cardioPlan = false, saveSettings(), location.hash = "#me", 1)'); await k.page.waitForTimeout(500);
  const gb = await k.page.$('[data-act=goaltog][data-v=fitness]'); if (gb) { await gb.evaluate(e => e.click()); await k.page.waitForTimeout(300); }
  check("adding a cardio goal in Me after 'Not now' brings the plan back", !!gb && await k.ev("cardioGoal()") === "fitness");
  await k.browser.close();

  // ---- setup again after Calisthenics: the plan goes back to the gym kit; no cardio tap = no saved answer
  const r = await open({ ls: { "gl.onboarded": false, "gl.pb": { kit: "bw", style: "body" } }, settings: { cardioPlan: false } }); await r.page.waitForTimeout(400);
  await r.ev('(ob.goals = ["muscle"], ob.styles = ["pump"], ob.cardio = null, ob.split = Object.keys(SPLITS).find(x => x !== "own"), obFinish().then(() => 1))'); await r.page.waitForTimeout(300);
  const rr = JSON.parse(await r.ev('JSON.stringify({ kit: ls.get("gl.pb", {}).kit, style: ls.get("gl.pb", {}).style, cp: "cardioPlan" in settings })'));
  check("setup again after Calisthenics: Muscle goes back to the full gym kit", rr.kit === "full" && rr.style === "pump", rr);
  check("an untapped cardio page saves no answer, so the plan follows the goals", rr.cp === false, rr);
  check("no page errors (setup again)", !r.errs.length, r.errs.slice(0, 3));
  await r.browser.close();

  // ---- Calisthenics: a bodyweight plan; TT14A (Training Types 4.2) took the skill hold out of every session (skill block only for a picked skill)
  const p = await open({});
  const plan = JSON.parse(await p.ev('JSON.stringify((pl => ({ ses: pl.ses.map(s => s.ex.map(x => [x.name, eqOf(x.name), !!x.skill])), notes: pl.notes }))(pbBuild(Object.assign(pbDefaults(), { days: 4, exp: "int", mins: 60, kit: "bw", style: "body", lay: "" }))))'));
  check("no Calisthenics day opens with a forced skill hold", plan.ses.every(s => !s.some(x => x[2])), plan.ses.map(s => s[0][0]));
  check("every exercise is bodyweight", plan.ses.every(s => s.every(x => x[1] === "bw")), plan.ses.flat().filter(x => x[1] !== "bw").map(x => x[0]));
  check("each day has real work", plan.ses.every(s => s.length >= 3), plan.ses.map(s => s.length));
  check("the plan points to the skill ladders on Train", plan.notes.some(x => /ladder step/.test(x)));
  const lift = JSON.parse(await p.ev('JSON.stringify((pl => pl.ses.map(s => [s.mins, s.ex.some(x => x.skill)]))(pbBuild(Object.assign(pbDefaults(), { days: 4, exp: "int", mins: 60, kit: "full", style: "power", lay: "" }))))'));
  check("other styles get no skill hold and no extra 8 minutes", lift.every(([m, sk]) => !sk && m <= 60), lift);
  await p.browser.close();

  // ---- PC setup asks the same
  const d = await open({ ls: { "gl.onboarded": false }, vp: [1833, 1000] });
  await d.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  await d.ev('ob.goals = ["fitness"]; ob.styles = []; ob.pc = 3; obpApi.obpShow(); 1');
  await d.page.waitForTimeout(600);
  const pc = await d.page.evaluate(() => ({ n: document.querySelectorAll("#onboard .op-page:not(.leaving) .op-sty").length, on: [...document.querySelectorAll("#onboard .op-page:not(.leaving) .op-sty.on")].map(b => b.dataset.psty).join(), cd: document.querySelector("#onboard .op-page:not(.leaving) #obpCd")?.innerText || "" }));
  check("PC goals page shows the 6 styles, one picked from the goals, and its cardio line (Get fitter = Hybrid, which has a plan)", pc.n === 6 && pc.on === "iron" && /comes with a cardio plan/.test(pc.cd), pc);
  await d.page.evaluate(() => document.querySelector('#onboard .op-page:not(.leaving) [data-goal=strength]').click()); await d.page.waitForTimeout(150);
  check("PC: a goal tap before any style tap moves the picked style with it (Get stronger = Strength)", await d.ev("ob.styles.join()") === "power" && /not need cardio|Add/i.test(await d.page.evaluate(() => document.getElementById("obpCd").innerText)), await d.ev("ob.styles.join()"));
  await d.page.evaluate(() => document.querySelector('#onboard .op-page:not(.leaving) [data-goal=strength]').click()); await d.page.waitForTimeout(150);
  await d.page.click('#onboard .op-page:not(.leaving) [data-psty=engine]'); await d.page.waitForTimeout(150);
  check("PC: picking Endurance adds it and says the plan comes with it", await d.ev("ob.styles.join()") === "iron,engine" && /comes with a cardio plan/.test(await d.page.evaluate(() => document.getElementById("obpCd").innerText)));
  check("no page errors (PC)", !d.errs.length, d.errs.slice(0, 3)); await d.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
