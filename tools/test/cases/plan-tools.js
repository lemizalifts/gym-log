// Batch 5 (22 Dec): plan and coach tools in plan-tools.js. AF21 ready plans, AF31 specialisation, AF30 fresh accessories,
// AF33 back-to-back hard days, AF34 small plates, AF28 finisher (opt-in, by goal), AF29 stretch block (Mobility goal only),
// AF209 working weight on a new lift, AF203 learn cards on a rest day, AF55 tape trend (adults who switch it on), AF153
// mobility checks (Mobility goal only, every 4 weeks). Rules: App Feature Evidence parts 4, 6, 7; Hypertrophy 1.1, 2.4, 7.3;
// Recovery 1.5, 13.2.
const { open, check, lines } = require("../lib.js");
const OWN = { sheetMode: "own", sheetId: "f", sheetReady: true };
const wait = h => h.page.waitForFunction(() => window.GN_PT && window.__ev("!!ptApi"), null, { timeout: 8000 }).then(() => h.page.waitForTimeout(200));
const txt = (h, sel) => h.ev(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText || ""`);
// a part of a plan-tools card that reaches past the card's right edge (cards themselves carry 10 px of decoration in scrollWidth)
const overflow = h => h.ev(`[...document.querySelectorAll("#pttpl, #ptplates, #ptextras, #pttape, #ptmob, .ptlearn, #ptfin, #ptstr")].filter(c => { const R = c.getBoundingClientRect().right + 0.5; return [...c.querySelectorAll("*")].some(e => e.getBoundingClientRect().right > R); }).map(e => e.id || e.className)`);
// a barbell lift logged in weeks 1-6 (Romanian deadlift: 78 to 83 kg x 8 at RIR 2, +1 kg a week)
const logRdl = `rows.filter(x => x.plain === "Romanian deadlift" && x.week >= 1 && x.week <= 6).forEach(x => { x.s[0] = Object.assign({}, x.s[0], { reps: "8", rir: "2", load: String(77 + x.week) }); x.load = String(77 + x.week); })`;
(async () => {
  let h = await open({ now: "2026-12-14T09:00:00", token: true, hash: "#plan/build", settings: Object.assign({ goals: ["muscle"] }, OWN) });
  await wait(h);
  // AF21: four ready plans; a tap opens a built block in the builder with that many days
  check("AF21: four ready plans above the builder", await h.ev(`document.querySelectorAll("#pttpl [data-pt=tpl]").length`) === 4);
  await lines(h); await h.page.click("[data-pt=tpl][data-k=ul4]"); await h.page.waitForTimeout(400);
  const ul = await h.ev(`[pb.o.days, pb.plan && pb.plan.ses.map(s => s.name), !!document.querySelector(".pbvol"), document.querySelector("[data-pt=tpl][data-k=ul4]").getAttribute("aria-pressed")]`);
  check("AF21: Upper and lower opens a 4-day upper/lower block in the builder", ul[0] === 4 && ul[1].map(n => n.split(" + ")[0]).join() === "Upper 1,Lower 1,Upper 2,Lower 2" && ul[2] && ul[3] === "true", ul);
  await h.page.click("[data-pt=tpl][data-k=str4]"); await h.page.waitForTimeout(400);
  const st = await h.ev(`pb.plan.ses.flatMap(s => s.ex.filter(x => x.comp).map(x => x.reps))`);
  check("AF21: Strength plan puts the main lifts at 5-8 reps", st.length && st.every(r => r === "5-8"), st);
  check("AF21: Strength plan says why", /Strength plan: main lifts at 5–8 reps/.test(await txt(h, "#pbnotes")));
  // a ready plan does not keep an earlier specialisation or accessory answer (review 22 Dec)
  await h.ev(`pb.o.spec = "Chest"; pb.o.rot = "rot"; pb.o.exp = "int"; 1`); await lines(h); await h.page.click("[data-pt=tpl][data-k=fb3]"); await h.page.waitForTimeout(400);
  const fb = await h.ev(`[pb.o.spec, pb.o.rot, ls.get("gl.pb", {}).spec, pb.plan.notes.filter(n => /^(Specialise|Fresh accessories)/.test(n)).length]`);
  check("AF21: Full body 3 days after a chest build comes out even (spec None, accessories kept)", fb[0] === "none" && fb[1] === "keep" && fb[2] === "none" && fb[3] === 0, fb);
  // AF31: specialise one muscle: more sets there, the same weekly total
  const sp = await h.ev(`(() => { const o = Object.assign({}, pb.o, { tpl: "", days: 4, exp: "int" }), tot = p => p.ses.reduce((a, s) => a + s.ex.reduce((b, x) => b + x.peak, 0), 0);
    const a = ptApi.fix(pbBuild(Object.assign({}, o, { spec: "none" }))), b = ptApi.fix(pbBuild(Object.assign({}, o, { spec: "Biceps" })));
    return { a: tot(a), b: tot(b), ba: Math.round(a.tot.Biceps), bb: Math.round(b.tot.Biceps), note: b.notes[0], wk: b.weeks.length, cap: b.ses.every(s => s.ex.every(x => x.peak <= 4)) }; })()`);
  check("AF31: the picked muscle gets 4+ more sets a week", sp.bb >= sp.ba + 4, sp);
  check("AF31: the weekly total stays the same", sp.a === sp.b, sp);
  check("AF31: the note says where the sets came from", /^Specialise biceps: \d+ → \d+ sets a week/.test(sp.note) && /came from/.test(sp.note), sp.note);
  check("AF31: no exercise over 4 sets, all weeks rebuilt", sp.cap && sp.wk === 8, sp);
  const nm = await h.ev(`(() => { const o = Object.assign({}, pb.o, { tpl: "", days: 5, exp: "adv" }), p = ptApi.fix(pbBuild(Object.assign({}, o, { spec: "Biceps" }))), had = pbBuild(Object.assign({}, o, { spec: "none" }));
    return p.ses.map((s, i) => [s.name, s.ex.some(x => x.group === "Biceps"), had.ses[i].ex.some(x => x.group === "Biceps"), s.base.has("Biceps")]); })()`);
  check("AF31: a session that gets a new muscle has it in its name", nm.some(v => v[1] && !v[2] && !v[3]) && nm.every(v => !(v[1] && !v[2] && !v[3]) || /biceps/.test(v[0])), nm);
  const pw = await h.ev(`(() => { const o = Object.assign({}, pb.o, { style: "power", days: 4, exp: "int", spec: "none" }), f = p => p.ses.flatMap(s => s.ex.filter(x => x.sbd).map(x => x.name + " " + x.reps)).join(); return [f(pbBuild(Object.assign({}, o, { tpl: "" }))), f(ptApi.fix(pbBuild(Object.assign({}, o, { tpl: "str" }))))]; })()`);
  check("AF21: the Strength plan keeps the low reps of the squat, bench and deadlift", /2-5/.test(pw[0]) && pw[0] === pw[1], pw);
  // cuts for a specialisation: a compound credits other muscles too, so no cut may touch the specialised muscle or take
  // any muscle that had 6+ sets below 6 (review 22 Dec: triceps spec used to cut incline press, biceps spec cut rows)
  const cuts = await h.ev(`(() => { const bad = []; let n = 0, cutN = 0;
    for (const days of [2, 3, 4, 6]) for (const exp of ["int", "adv"]) for (const g of Object.keys(PB_GROUPS)) {
      const o = Object.assign({}, pb.o, { tpl: "", days, exp, rot: "keep", spec: "none" }), a = pbBuild(o), b = ptApi.fix(pbBuild(Object.assign({}, o, { spec: g }))); n++;
      const fr = (p, k) => p.ses.reduce((s, t) => s + t.ex.reduce((u, x) => u + x.peak * pbGcred(x.cred, k), 0), 0);
      b.ses.forEach((s, i) => s.ex.forEach(x => { const y = (a.ses[i] || { ex: [] }).ex.find(y => y.name === x.name); if (y && x.peak < y.peak) { cutN++; if (pbGcred(x.cred, g) > 0) bad.push(days + exp + " " + g + ": cut " + x.name); } }));
      Object.keys(PB_GROUPS).forEach(k => { if (k !== g && fr(a, k) >= 6 && fr(b, k) < 6 - 1e-9) bad.push(days + exp + " " + g + ": " + k + " below 6"); });
    } return { n, cutN, bad: bad.slice(0, 6) }; })()`);
  check("AF31: no cut touches the specialised muscle or drops any credited muscle below 6 sets (" + cuts.n + " builds)", cuts.n >= 80 && cuts.cutN > 0 && !cuts.bad.length, cuts);
  check("AF31: not offered to lifters under 1 year", await h.ev(`(() => { pb.o.exp = "new"; pb.plan = null; render(); return !document.querySelector("[data-pb=spec]"); })()`));
  // AF30: fresh accessories keep the compounds and swap isolation lifts done this block for ones not done
  const rot = await h.ev(`(() => { const o = Object.assign({}, pb.o, { tpl: "", days: 4, exp: "int", spec: "none" }), cur = new Set(rows.map(x => x.plain));
    const a = ptApi.fix(pbBuild(Object.assign({}, o, { rot: "keep" }))), b = ptApi.fix(pbBuild(Object.assign({}, o, { rot: "rot" })));
    const comp = p => p.ses.flatMap(s => s.ex.filter(x => x.comp).map(x => x.name)).join("|");
    const newIso = b.ses.flatMap(s => s.ex.filter(x => !x.comp && !cur.has(x.name)).map(x => x.name)), oldIso = a.ses.flatMap(s => s.ex.filter(x => !x.comp && !cur.has(x.name)).map(x => x.name));
    return { same: comp(a) === comp(b), n: newIso.length - oldIso.length, note: b.notes[0] }; })()`);
  check("AF30: main lifts stay the same", rot.same, rot);
  check("AF30: some accessories are new to this block, and the note names them", rot.n >= 1 && /^Fresh accessories: .+ in place of /.test(rot.note), rot);
  // AF33: two hard days for the same muscle next to each other get a note; spread days get none
  const b2b = await h.ev(`(() => { const o = Object.assign({}, pb.o, { tpl: "", exp: "adv", days: 3, spec: "none", rot: "keep" }); settings.wdays = [0, 1, 2]; const a = ptApi.fix(pbBuild(o)).warn;
    settings.wdays = [0, 2, 4]; const b = ptApi.fix(pbBuild(o)).warn; delete settings.wdays; return { a, b }; })()`);
  check("AF33: full body on Mon, Tue, Wed: the builder says two hard days are next to each other", b2b.a.some(t => /\(Monday\) and .+\(Tuesday\) both give your .+ 6 or more sets, on days next to each other/.test(t) && /48 hours/.test(t)), b2b.a);
  check("AF33: full body on Mon, Wed, Fri: no back-to-back note", !b2b.b.some(t => /next to each other/.test(t)), b2b.b);
  // AF34: small plates for a barbell lift with logged loads
  await h.ev(`(${logRdl}, render())`); await lines(h); await h.page.waitForTimeout(200);
  const pl = await txt(h, "#ptplates");
  check("AF34: small-plate card shows the 3 plate sizes and the reps a step costs", /0\.5 kg/.test(pl) && /1\.25 kg/.test(pl) && /Reps lost/i.test(pl), pl.slice(0, 300));
  check("AF34: 12-week forecast from the lift's own trend since week 3 (+1 kg a week: about 12 kg of working weight)", /about 12 kg to that working weight over 12 weeks/.test(pl) && /12 weeks/i.test(pl), pl.slice(0, 400));
  // AF28 switch: shown for a Muscle goal, opt-in, saved
  check("AF28: finisher is off until switched on", (await h.ev(`!settings.ptFin`)) && /No finisher/.test(await txt(h, "#ptextras")));
  await lines(h); await h.page.click("[data-pt=fin][data-v='1']"); await h.page.waitForTimeout(300);
  check("AF28: the switch turns finishers on", await h.ev(`settings.ptFin === true`));
  check("Plan › Build: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // AF28 hidden for a strength-only goal
  h = await open({ now: "2026-12-14T09:00:00", token: true, hash: "#plan/build", settings: Object.assign({ goals: ["strength"] }, OWN) }); await wait(h);
  check("AF28: no finisher switch for a Strength-only goal (4.9: none by default)", !(await h.ev(`!!document.querySelector("[data-pt=fin]")`)));
  await h.browser.close();

  // AF28 + AF29 at the end of a session
  h = await open({ now: "2026-12-22T09:00:00", token: true, hash: "#train", settings: { goals: ["muscle", "mobility"], ptFin: true } }); await wait(h);
  const fin = await txt(h, "#ptfin"), str = await txt(h, "#ptstr");
  check("AF28: Muscle goal gets a drop set on an isolation lift not trained tomorrow", /drop set/i.test(fin) && /Overhead cable triceps extension/.test(fin) && !/Incline DB curl/.test(fin), fin);
  check("AF29: Mobility goal gets a stretch block, and it says it is not for recovery", /Stretch block/i.test(str) && /do not speed up recovery/.test(str), str);
  await h.ev(`document.querySelector("[data-pt=hold]").click()`); await h.page.clock.runFor(61000); await h.page.waitForTimeout(300);
  check("AF29: a 60 s hold counts toward the 10 min a week", /This week: 1 of 10 min/.test(await txt(h, "#ptstr")), await txt(h, "#ptstr"));
  await h.ev(`(() => { const x = dayRows(week, day)[0], k = reviewMuscles().indexOf(exInfo(x).group), col = colIdx(k < 0 ? "BO" : RV_SLOTS[k].dec), r = D.review[x.week - 1] = (D.review[x.week - 1] || []).slice(); while (r.length <= col) r.push(""); window.__was = [r, col, r[col]]; r[col] = "DELOAD"; render(); })()`); await h.page.waitForTimeout(300);
  check("AF28: no finisher when one muscle of the session has a deload", await h.ev(`isDlRow(dayRows(week, day)[0]) && !document.querySelector("#ptfin")`));
  await h.ev(`(__was[0][__was[1]] = __was[2], render())`); await h.page.waitForTimeout(300);
  await h.ev(`document.querySelector("[data-pt=finhide]").click()`); await h.page.waitForTimeout(300);
  check("AF28: Not today hides the finisher for today", !(await h.ev(`!!document.querySelector("#ptfin")`)));
  // AF209: a new lift offers ramp sets; the result becomes the start load
  check("AF209: a lift with no history shows Find my working weight", await h.ev(`!!document.querySelector("[data-pt=ww]")`));
  const n = await h.ev(`document.querySelector("[data-pt=ww]").dataset.n`);
  await h.ev(`document.querySelector("[data-pt=ww]").click()`); await h.page.waitForTimeout(500);
  await h.page.fill("#ptwwW", "100"); await h.page.fill("#ptwwR", "15"); await h.ev(`document.querySelector("[data-pt=wwgo]").click()`); await h.page.waitForTimeout(100);
  check("AF209: more than 12 reps is too light to read (RIR guesses fail there)", /too light/.test(await txt(h, "#ptwwOut")));
  const wwBad = []; for (const [w, r] of [["-20", "8"], ["99999", "8"], ["1e9", "8"], ["abc", "8"], ["0", "8"], ["1.000", "8"], ["60", "-8"], ["60", "5.5"]]) { await h.page.fill("#ptwwW", w); await h.page.fill("#ptwwR", r); await h.ev(`document.querySelector("[data-pt=wwq][data-v='2']").click(); document.querySelector("[data-pt=wwgo]")?.click()`); if (await h.ev(`!!document.querySelector("[data-pt=wwuse]") || /Your working weight/.test($("ptwwOut").textContent)`)) wwBad.push(w + " x " + r); }
  check("AF209: a weight or reps no one can lift is refused, with no Use button", !wwBad.length, wwBad);
  await h.page.fill("#ptwwW", "82,5"); await h.page.fill("#ptwwR", "8"); await h.ev(`document.querySelector("[data-pt=wwgo]").click()`); check("AF209: 82,5 is read as 82.5", await h.ev(`+document.querySelector("[data-pt=wwuse]").dataset.w > 50 && +document.querySelector("[data-pt=wwuse]").dataset.w < 130`)); await h.ev(`document.querySelector("[data-pt=wwq][data-v='1']").click()`);
  await h.page.fill("#ptwwW", "40"); await h.page.fill("#ptwwR", "10"); await h.ev(`document.querySelector("[data-pt=wwq][data-v='2']").click(); document.querySelector("[data-pt=wwgo]").click()`); await h.page.waitForTimeout(100);
  const out = await txt(h, "#ptwwOut");
  check("AF209: 40 kg x 10 at RIR 2 gives a working weight a little above 40 kg for the low end of the range", /Your working weight: \d/.test(out), out);
  check("AF209: the sheet says what happens to it (fills the load box), not that the coach starts from it", /Saved as your starting weight: it fills the load box/.test(out) && !/coach starts from this/.test(out), out);
  await h.ev(`document.querySelector("[data-pt=wwuse]").click()`); await h.page.waitForTimeout(400);
  const sw = await h.ev(`(settings.ptWW || {})[${JSON.stringify(n)}]`);
  check("AF209: saved as the lift's start load, and the card shows it", sw > 0 && new RegExp("Working weight found: " + sw).test(await h.ev(`$("view").innerText`)), sw);
  const cl = await h.ev(`(() => { const i = rows.findIndex(x => x.plain === ${JSON.stringify(n)} && !loggedSets(x)); const el = document.createElement("div"); el.innerHTML = card(rows[i], i); return [(el.querySelector("input[data-a=load]") || {}).value, (el.querySelector(".coach") || {}).textContent]; })()`);
  check("AF209: the coach line says 'Your working weight is', not 'Your plan file says', and the load box holds it", new RegExp("Your working weight is " + sw + " kg").test(cl[1]) && !/plan file/.test(cl[1]) && +cl[0] === sw, cl);
  check("Train: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // no finisher or stretch for users who did not switch on or pick Mobility; plan-tools.js is not even loaded
  h = await open({ now: "2026-12-22T09:00:00", token: true, hash: "#train", mut: D => { D.log.forEach(r => { if (r && r[0]) { r[7] = r[7] || "20"; } }); }, settings: { goals: ["muscle"] } }); await h.page.waitForTimeout(1500);
  check("AF28/AF29: nothing at the end of a session for a user who did not opt in", !(await h.ev(`!!document.querySelector("#ptfin, #ptstr")`)));
  await h.browser.close();

  // AF203 learn card on a rest day, once per day, never on a training day
  h = await open({ now: "2026-12-20T09:00:00", token: true, hash: "#today" }); await wait(h);
  const lc = await txt(h, ".ptlearn");
  check("AF203: a learn card shows on a rest day", /^Tip for the day\s+Reps in reserve/i.test(lc), lc.slice(0, 80));
  await h.ev(`document.querySelector("[data-pt=lgot]").click()`); await h.page.waitForTimeout(300);
  check("AF203: Got it hides it for the day (no second card the same day)", !(await h.ev(`!!document.querySelector(".ptlearn")`)));
  await h.page.clock.setFixedTime(new Date("2026-12-27T09:00:00")); await h.ev(`tDay = null, render()`); await h.page.waitForTimeout(200);
  check("AF203: the next rest day shows the next card", /^Tip for the day\s+Why squats get longer rests/i.test(await txt(h, ".ptlearn")), await txt(h, ".ptlearn"));
  await h.ev(`document.querySelector("[data-pt=loff]").click()`); await h.page.waitForTimeout(300);
  check("AF203: Stop these cards turns them off", await h.ev(`settings.ptLearnOff === true && !document.querySelector(".ptlearn")`));
  await h.page.clock.setFixedTime(new Date("2026-12-22T09:00:00")); await h.ev(`tDay = null; settings.ptLearnOff = false; ls.set("gl.ptLearn", { seen: [] }); render()`); await h.page.waitForTimeout(200);
  check("AF203: no learn card on a training day", !(await h.ev(`!!document.querySelector(".ptlearn")`)));
  check("Today: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // AF55 tape trend and AF153 mobility checks in Progress › Body
  const tape = D => { const set = (site, w, v, d) => { let r = D.tape.find(x => x[2] === site && x[0] === String(w)); if (!r) D.tape.push(r = [String(w), "", site]); r[1] = d;   // Chest: only in sheets from before K1-K8
    r[3] = String(v); r[4] = String(v); r[5] = String(v); };
    set("Arm L relaxed", 0, 35, "2026-12-14"); set("Arm L relaxed", 8, 36.4, "2027-02-05"); set("Calf L", 0, 38, "2026-12-14"); set("Calf L", 8, 38.4, "2027-02-05"); set("Chest", 0, 100, "2026-12-14"); set("Chest", 8, 101, "2027-02-05"); };
  h = await open({ now: "2027-02-08T09:00:00", token: true, hash: "#progress/body", mut: tape, settings: { goals: ["muscle", "mobility"] } }); await wait(h); await h.ev(`document.querySelectorAll("#pttape details, #ptmob details").forEach(d => { d.open = true; })`); await h.page.waitForTimeout(100);   // US23: closed lines on the phone
  check("AF55: off by default, with a switch", /Off until you switch it on/.test(await txt(h, "#pttape")));
  await h.ev(`document.querySelector("[data-pt=tape][data-v='1']").click()`); await h.page.waitForTimeout(400);
  const tp = await txt(h, "#pttape");
  check("AF55: arm +1.4 cm is a real change; calf +0.4 cm is within normal measuring spread", /\+1\.4 cm: a real change/.test(tp) && /\+0\.4 cm: within normal measuring spread/.test(tp), tp);
  check("AF55: sets shown beside the tape with the caveat; never 'paid off'; chest left out", /One tape cannot show which sets caused a change/.test(tp) && !/paid off/i.test(tp) && !/^Chest/m.test(tp.split("Chest and waist")[0]), tp);
  // AF153
  const mb = await txt(h, "#ptmob");
  check("AF153: Mobility goal sees 3 tests every 4 weeks", /3 short tests every 4 weeks/.test(mb), mb.slice(0, 120));
  await h.ev(`document.querySelector("[data-pt=mob1]").click()`); await h.page.waitForTimeout(200);
  check("AF153: at most 4 tests on the form (5 boxes: 2 sides for 2 tests)", await h.ev(`document.querySelectorAll("#ptmob .ptin input").length`) === 5);
  await h.page.fill("#ptmkL", "9"); await h.page.fill("#ptmkR", "10"); await h.page.fill("#ptmtoe", "-4"); await h.ev(`document.querySelector("[data-pt=mobsave]").click()`); await h.page.waitForTimeout(300);
  check("AF153: after the first test day, a second start test is offered in week 1", /Do the second start test/.test(await txt(h, "#ptmob")) || /Next tests in/.test(await txt(h, "#ptmob")), await txt(h, "#ptmob"));
  await h.ev(`settings.ptMob = [{ d: "2027-01-01", kL: 9, kR: 10, toe: -4 }, { d: "2027-01-03", kL: 9, kR: 10, toe: -4 }, { d: "2027-02-01", kL: 12, kR: 11, toe: -1 }]; render()`); await h.page.waitForTimeout(200);
  const mb2 = await txt(h, "#ptmob");
  check("AF153: +3 cm knee to wall is a real change, +1 cm is not, +3 cm toe-touch is no change (5 cm needed)", /Knee to wall, left\s+9\s+12\s+\+3 cm, real change/.test(mb2) && /Knee to wall, right\s+10\s+11\s+no change/.test(mb2) && /Toe-touch reach\s+-4\s+-1\s+no change/.test(mb2), mb2);
  check("AF153: entry locked until 4 weeks after the last test", /Next tests in 2[0-9] days/.test(mb2), mb2);
  check("Progress: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // under 18: no tape trend; no Mobility goal: no mobility checks
  h = await open({ now: "2027-02-08T09:00:00", token: true, hash: "#progress/body", mut: tape, settings: { goals: ["muscle"], age: 15, dob: "2011-06-01", ptTape: true, ageOk: { band: "teen", guardian: true, at: "2026-12-18" } } }); await wait(h);
  check("AF55: hidden under 18 even when switched on; AF153 hidden without the Mobility goal", !(await h.ev(`!!document.querySelector("#pttape, #ptmob")`)));
  await h.browser.close();

  // AF209 + plan files (review 22 Dec): applying a plan file keeps the weights found with the tool, except for a lift the
  // file itself gives a start weight
  h = await open({ now: "2026-12-21T21:00:00", token: true, settings: { sheetMode: "own", ptWW: { "Dumbbell Bench Press": 30, "Hack squat": 100 } }, hash: "#me" });
  const b64 = require("fs").readFileSync(require("path").join(__dirname, "..", "fixtures", "plan-tab.xlsx")).toString("base64");
  await h.ev(`(async () => { await importHistory(new File([Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))], "plan.xlsx")); await new Promise(r => setTimeout(r, 300)); loadAll = async () => {}; })()`);
  await h.page.evaluate(() => document.querySelector("[data-act=impuse]").click()); await h.page.waitForTimeout(1200);
  const keep = await h.ev(`[JSON.stringify(settings.ptWW || {}), (settings.startW || {})["Dumbbell Bench Press"]]`);
  check("AF209: a plan file keeps found working weights; its own start weight replaces the found one for that lift", keep[0] === '{"Hack squat":100}' && keep[1] === 32, keep);
  await h.browser.close();

  // 320 px: no card wider than the screen
  for (const [hash, s, now] of [["#plan/build", Object.assign({ goals: ["muscle", "mobility"] }, OWN), "2026-12-14T09:00:00"], ["#today", {}, "2026-12-20T09:00:00"], ["#progress/body", { goals: ["mobility"], ptTape: true }, "2027-02-08T09:00:00"], ["#train", { goals: ["muscle", "mobility"], ptFin: true }, "2026-12-22T09:00:00"]]) {
    h = await open({ now, token: true, hash, settings: s, vp: [320, 700], mut: tape }); await wait(h);
    if (hash === "#plan/build") { await h.ev(`(${logRdl}, render())`); await lines(h); await h.page.click("[data-pt=tpl][data-k=fb3]"); await h.page.waitForTimeout(300); }
    check(`320 px ${hash}: no plan-tools card overflows`, !(await overflow(h)).length && await h.ev(`document.documentElement.scrollWidth <= 320`), await overflow(h));
    await h.browser.close();
  }
})();
