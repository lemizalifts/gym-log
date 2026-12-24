/* Friend personas: real new users of different ages, sexes, levels, goals, days and screens go through a first week.
   Each persona: setup (the real onboarding), the block builder with their answers, "Use as my plan", then every training
   day of week 1 on Train (sets logged through the card, one swap, Finish), the Sunday review, Progress, Me, Feedback, privacy.
   Per screen it records page errors, sideways overflow, items wider than the screen, cut text and owner-only words.
   Run: node tools/test/personas.js [name ...]   Output: /tmp/fr/<name>/*.jpg and /tmp/fr/results.json */
const { open } = require("./lib.js"), fs = require("fs");
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null };
const PHONE = { "iphone-se": [320, 568], "iphone-15": [393, 852], "pixel-7": [412, 915], "galaxy-a14": [360, 800], "ipad": [820, 1180] }, PC = { "laptop": [1280, 720], "pc-1080": [1920, 1080], "pc-1366": [1366, 768] };
// wd: 0 = Mon. start = first session date (a Monday or the next day picked)
// A first load that fits the person: bodyweight x a rough ratio for the lift x experience, to 2.5 kg.
// (Was 20 + 5 x exercise number for everyone: a 50 kg beginner then rated Intermediate, issue #267.)
const startLoad = (P, name) => {
  const n = String(name || "").toLowerCase();
  const r = /leg press/.test(n) ? 1.2 : /deadlift|hip thrust|rdl/.test(n) ? 0.8 : /squat|lunge|split/.test(n) ? 0.6
    : /bench|chest press|shoulder press|overhead/.test(n) ? 0.45 : /row|pulldown|pull-down|pull down/.test(n) ? 0.45
    : /curl|raise|extension|fly|flye|pushdown|kickback/.test(n) ? 0.12 : 0.3;
  const x = { start: 0.6, lt1: 0.8, "1to3": 1, "3plus": 1.2 }[P.exp] || 0.8, f = P.gender === "female" ? 0.75 : 1;
  return Math.max(2.5, Math.round((P.w || 70) * r * x * f / 2.5) * 2.5);
};
exports.PERSONAS = [
  { n: "mia-16", who: "Mia, 16, girl, school netball, first time in a gym, 3 days", age: 16, gender: "female", goals: ["fitness", "sport"], exp: "start", wd: [0, 2, 4], mins: 45, act: "some", dev: "iphone-se", h: 163, w: 55 },
  { n: "josh-13", who: "Josh, 13, boy, wants to get strong for rugby, 2 days", age: 13, gender: "male", goals: ["strength", "sport"], exp: "start", wd: [1, 4], mins: 45, act: "most", dev: "galaxy-a14", h: 158, w: 47 },
  { n: "priya-22", who: "Priya, 22, student, glutes and legs, 4 days, under a year", age: 22, gender: "female", goals: ["muscle"], exp: "lt1", wd: [0, 1, 3, 4], mins: 60, act: "some", dev: "iphone-15", h: 160, w: 58 },
  { n: "tom-25", who: "Tom, 25, 3+ years, wants size, 6 days, 90 min", age: 25, gender: "male", goals: ["muscle", "strength"], exp: "3plus", wd: [0, 1, 2, 3, 4, 5], mins: 90, act: "desk", dev: "pixel-7", h: 182, w: 86 },
  { n: "sara-31", who: "Sara, 31, wants to lose fat, 3 days, 45 min, desk job", age: 31, gender: "female", goals: ["fatloss", "health"], exp: "lt1", wd: [0, 2, 4], mins: 45, act: "desk", dev: "iphone-15", h: 168, w: 82 },
  { n: "dan-38", who: "Dan, 38, dad, 1 day a week only", age: 38, gender: "male", goals: ["health", "muscle"], exp: "1to3", wd: [5], mins: 60, act: "most", dev: "pixel-7", h: 178, w: 95 },
  { n: "alex-27", who: "Alex, 27, non-binary, 5 days, 1-3 years, mobility too", age: 27, gender: "nonbinary", goals: ["muscle", "mobility"], exp: "1to3", wd: [0, 1, 2, 4, 5], mins: 60, act: "some", dev: "galaxy-a14", h: 172, w: 68 },
  { n: "jo-45", who: "Jo, 45, prefers not to say, 2 days, cardio and health", age: 45, gender: "na", goals: ["cardio", "health"], exp: "start", wd: [1, 3], mins: 60, act: "some", dev: "iphone-se", h: 170, w: 74 },
  { n: "linda-58", who: "Linda, 58, menopause, strength for bones, 3 days", age: 58, gender: "female", goals: ["strength", "health"], exp: "start", wd: [0, 2, 4], mins: 45, act: "some", dev: "ipad", h: 162, w: 70 },
  { n: "ray-70", who: "Ray, 70, retired, 2 days, keep moving", age: 70, gender: "male", goals: ["health", "mobility"], exp: "start", wd: [1, 4], mins: 45, act: "some", dev: "ipad", h: 175, w: 80 },
  { n: "kev-34", who: "Kev, 34, 7 days a week, gym rat, 3+ years", age: 34, gender: "male", goals: ["muscle"], exp: "3plus", wd: [0, 1, 2, 3, 4, 5, 6], mins: 75, act: "hard", dev: "pixel-7", h: 180, w: 90 },
  { n: "nina-29", who: "Nina, 29, powerlifter, 4 days, strength first", age: 29, gender: "female", goals: ["strength"], exp: "3plus", wd: [0, 1, 3, 4], mins: 90, act: "desk", dev: "iphone-15", h: 165, w: 63 },
  { n: "omar-41", who: "Omar, 41, on a PC at work, 3 days, 1-3 years", age: 41, gender: "male", goals: ["muscle", "fatloss"], exp: "1to3", wd: [0, 2, 4], mins: 60, act: "desk", dev: "laptop", h: 176, w: 88, pc: true },
  { n: "ella-35", who: "Ella, 35, big screen at home, 4 days, under a year", age: 35, gender: "female", goals: ["muscle", "fatloss"], exp: "lt1", wd: [0, 1, 3, 4], mins: 60, act: "some", dev: "pc-1080", h: 170, w: 66, pc: true },
  { n: "ben-52", who: "Ben, 52, old laptop 1366x768, 3 days, health", age: 52, gender: "male", goals: ["health", "strength"], exp: "1to3", wd: [0, 2, 4], mins: 60, act: "desk", dev: "pc-1366", h: 183, w: 104, pc: true },
  { n: "zoe-19", who: "Zoe, 19, lifts 5 days, under a year, glutes", age: 19, gender: "female", goals: ["muscle"], exp: "lt1", wd: [0, 1, 2, 3, 4], mins: 75, act: "most", dev: "galaxy-a14", h: 155, w: 50 },
  { n: "sam-24-lb", who: "Sam, 24, uses lb and ft, 3 days", age: 24, gender: "male", goals: ["muscle"], exp: "lt1", wd: [0, 2, 4], mins: 60, act: "some", dev: "iphone-15", h: 185, w: 77, units: ["ftin", "lb"] },
  { n: "gwen-66", who: "Gwen, 66, stones and pounds, 2 days, mobility", age: 66, gender: "female", goals: ["mobility", "health"], exp: "start", wd: [2, 5], mins: 45, act: "desk", dev: "iphone-se", h: 158, w: 76, units: ["ftin", "st"] }
];
const OWNER_WORDS = /Kyle|Whoop|Hypertrophy Test Block|T-bar row|lemizalifts|Prime Extreme|linked sheet|your coach code|Strength Level/;
const STARTS = "2026-12-14";   // a Monday
async function audit(h, tag, dir, res) {
  const p = h.page; await p.waitForTimeout(350);
  const a = await p.evaluate(OW => {
    const W = innerWidth, de = document.scrollingElement, vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const wide = [...document.querySelectorAll("body *")].filter(e => vis(e) && !e.closest("svg,canvas,[hidden],.sheet:not(.on),#onboard.bye") && e.getBoundingClientRect().right > W + 2 && getComputedStyle(e).position !== "fixed")
      .filter(e => { let q = e.parentElement; while (q && q !== document.body) { const s = getComputedStyle(q); if (/auto|scroll|hidden|clip/.test(s.overflowX)) return false; q = q.parentElement; } return true; })
      .slice(0, 6).map(e => (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : e.tagName) + ":" + Math.round(e.getBoundingClientRect().right) + " " + (e.textContent || "").trim().slice(0, 40));
    const cut = [...document.querySelectorAll("button,h1,h2,h3,label,b,span,p,summary,a")].filter(e => vis(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && /hidden|clip/.test(getComputedStyle(e).overflow + getComputedStyle(e).overflowX) && e.textContent.trim().length > 2)
      .slice(0, 8).map(e => e.textContent.trim().slice(0, 50));
    const txt = [...document.body.children].filter(e => !e.matches(".sheet:not(.on)")).map(e => e.innerText || "").join("\n"), ow = (txt.match(new RegExp(OW, "g")) || []);
    const small = [...document.querySelectorAll("button,a,[role=button],input,select")].filter(e => vis(e) && !e.closest(".sheet:not(.on)")).filter(e => { const r = e.getBoundingClientRect(); return r.height < 24 || r.width < 24; }).length;
    const errTxt = (txt.match(/(undefined|NaN|\[object Object\]|null kg|Infinity)/g) || []);
    return { sx: de.scrollWidth > W + 1, wide, cut, owner: [...new Set(ow)], small, bad: [...new Set(errTxt)], words: txt.split(/\s+/).length };
  }, OWNER_WORDS.source);
  const f = `${dir}/${String(res.shots.length + 1).padStart(2, "0")}-${tag.replace(/[^a-z0-9]+/gi, "-")}.jpg`;
  await p.screenshot({ path: f, type: "jpeg", quality: 70, fullPage: false }).catch(() => {});
  res.shots.push(f); res.screens[tag] = a;
  return a;
}
async function runPersona(P) {
  const dir = "/tmp/fr/" + P.n; fs.mkdirSync(dir, { recursive: true }); fs.readdirSync(dir).forEach(f => fs.unlinkSync(dir + "/" + f));
  const vp = PHONE[P.dev] || PC[P.dev], res = { n: P.n, who: P.who, dev: P.dev, vp, screens: {}, shots: [], notes: [], errs: [], facts: {} };
  const h = await open({ now: STARTS + "T08:00:00", token: true, settings: FRIEND, ls: { "gl.onboarded": false }, vp, hash: "#today" });
  h.page.on("pageerror", e => res.errs.push("STACK " + String(e.stack || "").split("\n").slice(0, 3).join(" < ")));
  const p = h.page, ev = h.ev, wait = ms => p.waitForTimeout(ms || 400), note = s => res.notes.push(s);
  try {
    // 1. setup
    await wait(600);
    const pcSetup = await p.evaluate(() => !!document.querySelector("#onboard.obpc"));
    res.facts.setup = pcSetup ? "PC setup" : "phone setup";
    await audit(h, "setup-first", dir, res);
    const ans = { kit: "full", hurt: "no", name: P.who.split(",")[0], gender: P.gender, age: P.age, goals: P.goals, exp: P.exp, wdays: P.wd, mins: P.mins, act: P.act, hu: (P.units || ["cm"])[0], wu: (P.units || [0, "kg"])[1], hcm: P.h, wkg: P.w, wTouched: true, start: "", guard: P.age < 18, split: "", wear: P.wear || "None", std: P.gender === "female" ? "f" : P.gender === "male" ? "m" : (P.std || "m") };
    const steps = [];
    for (let i = 0; i < 45; i++) {
      const st = await ev("typeof ob !== 'undefined' && ob ? (ob.pc != null ? 'pc' + ob.pc : OB[ob.step]) : null"); if (!st) break; steps.push(st);
      await ev(`Object.assign(ob, ${JSON.stringify(ans)}, { goals: ${JSON.stringify(P.goals)},  start: ob.start || (ob.wdays.length && obStarts()[0] ? isoDay(obStarts()[0]) : ""), split: ob.split || "" })`);
      if (st === "focus") await ev(`ob.focus = obFocusList()[0][0]; ob.prio = obFocusList()[0][3].slice()`);   // a person taps the first (top) option
      if (st === "split" || /pc/.test(st)) await ev(`ob.split = ob.split || (splitRecs(ob.exp, ob.wdays.length, ob.mins, ob.prio)[0] || [])[0] || ""`);
      if (i === 3 || st === "split" || st === "done" || st === "age") await audit(h, "setup-" + st, dir, res);
      let go = await p.evaluate(() => { const b = document.querySelector("#onboard .op-page:not(.leaving) #obpGo") || document.getElementById("obGo"); if (!b) return "none"; if (b.disabled) return "disabled"; if (b.hidden) return "hidden"; b.click(); return "ok"; });
      if (go === "hidden") { await ev("obFoot(); obValid() && obGo(1)"); go = "ok"; }   // one-tap pages: the pick moves on
      if (go !== "ok") { note(`setup stuck on "${st}": Continue is ${go}`); await audit(h, "setup-stuck-" + st, dir, res); break; }
      await wait(st === "done" || st === "pc10" ? 4000 : 420);
      if (i > 2 && steps.slice(-4).every(x => x === st)) { note(`setup does not move past "${st}"`); break; }
    }
    res.facts.setupSteps = steps.length; res.facts.setupLast = steps[steps.length - 1];
    await wait(1500);
    const agegate = await p.evaluate(() => !!document.getElementById("agegate"));
    if (agegate) { note("age question shows again after setup"); await audit(h, "agegate", dir, res); }
    res.facts.hash = await p.evaluate(() => location.hash);
    res.facts.settings = await ev(`({ prio: settings.priority, focus: settings.focus, goals: settings.goals, split: settings.split, days: settings.days, wdays: settings.wdays, kcal: (typeof nutriPlan === "function" ? (() => { try { const n = nutriPlan(); return n && (n.kcal || n.cal || JSON.stringify(n).slice(0, 120)); } catch (e) { return "err " + e.message; } })() : null), nutri: settings.nutri, ageOk: settings.ageOk, std: settings.std, figure: settings.figure, start: settings.startDate })`);
    // 2. block builder
    if (!/plan\/build/.test(res.facts.hash)) { note("after setup the app went to " + res.facts.hash + ", not the plan builder"); await p.evaluate(() => location.hash = "#plan/build"); await wait(600); }
    await audit(h, "builder", dir, res);
    const pbo = await ev("pb ? JSON.stringify(pb.o) : null"); res.facts.pb = pbo;
    await p.evaluate(() => document.querySelector("[data-act=pbedit].btn")?.click()); await wait(400);
    await p.evaluate(() => document.querySelector("[data-act=pbbuild]")?.click()); await wait(800);
    const plan = await ev(`pb && pb.plan ? { warn: pb.plan.warn, ses: pb.plan.ses.map(s => ({ n: s.name, ex: s.ex.length, mins: s.mins, sets: s.ex.reduce((a, x) => a + x.peak, 0) })), peak: pbWeekly(pb.plan, Math.max(1, pb.plan.weeks.length - 1)), w1: pbWeekly(pb.plan, 1), weeks: pb.plan.weeks.length, first: pb.plan.weeks[0].sessions.map(s => s.ex.map(x => x.name + " " + x.sets + "x" + x.reps)) } : null`);
    res.facts.plan = plan; if (!plan) note("Build the block made no plan");
    await audit(h, "builder-plan", dir, res);
    // Use as my plan: the Sheets writes are put into the phone copy (no real sheet here), as friends.js importPlan does
    const used = await ev(`(async () => { const real = api;
      const put = (tab, r0, c0, vals) => { const k = { Program: "prog", Log: "log", Daily: "daily", Library: "lib" }[tab]; if (!k) return; const off = { prog: 5, log: 5, daily: 6, lib: 5 }[k];
        vals.forEach((v, i) => { const row = D[k][r0 - off + i] || (D[k][r0 - off + i] = []); v.forEach((x, j) => { while (row.length <= c0 + j) row.push(""); row[c0 + j] = x === "" || x == null ? "" : String(x); }); }); };
      const col = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const realApi = api; api = async (m, p, b) => { if (m === "GET") return realApi(m, p, b); for (const d of (b && b.data) || []) { const g = /^'?(\\w+)'?!([A-Z]+)(\\d+)/.exec(d.range); if (g) put(g[1], +g[3], col(g[2]), d.values); } return {}; };
      try { const w = await writePlan(pb.plan); return { ok: true, warn: w }; } catch (e) { return e.code === "offline" ? { ok: true, read: "skipped" } : { ok: false, e: e.msg || e.code || String(e) }; } finally { api = real; ls.set("gl.cache", D); digest(); render(); } })()`).catch(e => ({ ok: false, e: String(e) }));
    res.facts.use = used; if (!used.ok) note("Use as my plan failed: " + used.e);
    await wait(600);
    // 3. week 1: every training day
    res.facts.week = await ev(`({ week, day, today: isoOf(new Date()), days: [...new Set(rows.filter(r => r.week === 1).map(r => r.day))], rows1: rows.filter(r => r.week === 1).length })`);
    await p.evaluate(() => location.hash = "#today"); await wait(500); await audit(h, "today-day1", dir, res);
    const days = res.facts.week.days || [];
    let swapDone = false;
    for (let di = 0; di < days.length; di++) {
      const d = days[di];
      const date = await ev(`(() => { const i = (1 - 1) * 7 + 4 + DAYI["${d}"]; return start ? isoOf(dateForIndex(i)) : null; })()`).catch(() => null);
      if (date) { await p.clock.setSystemTime(new Date(date + "T18:00:00")); }
      await p.evaluate(() => location.hash = "#train"); await wait(300);
      await ev(`week = 1; day = "${d}"; curEx = 0; render()`).catch(() => {}); await wait(400);
      if (di === 0) await audit(h, "train-first", dir, res);
      const ids = await ev(`dayRows(1, "${d}").map(x => [rows.indexOf(x), x.sets, x.name])`).catch(() => []);
      if (!ids.length) { note(`Train has no exercises on ${d}`); continue; }
      for (let k = 0; k < ids.length; k++) {
        const [i, sets, name] = ids[k];
        await ev(`curEx = ${k}; render()`).catch(() => {}); await wait(250);
        if (!swapDone && di === 0 && k === 1) {   // one swap: open Swap on the 2nd exercise and take the first offer
          const sw = await p.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), sel = c && c.querySelector("select[data-a=swap]"); if (!sel) return "no swap menu";
            const opts = [...sel.options].map(o => o.value || o.textContent).filter(Boolean); sel.value = "__other"; sel.dispatchEvent(new Event("change", { bubbles: true })); return opts.join(" | "); }, i);
          await wait(700); await audit(h, "swap-open", dir, res);
          const took = await p.evaluate(() => { const s = document.querySelector("#picker.on, .sheet.on, #picker"); if (!s) return "no picker"; const b = s.querySelector("[data-pick]"); if (!b) return "no option"; const t = b.textContent.trim().slice(0, 40); b.click(); return t; });
          await wait(500); const took2 = await p.evaluate(() => { const s = document.querySelector("#picker"); const b = s && [...s.querySelectorAll("button")].find(b => /^(Swap|Use|Confirm|Swap for today|This session)/i.test(b.textContent.trim())); if (!b) return ""; const t = b.textContent.trim(); b.click(); return t; });
          await wait(700); res.facts.swap = { menu: sw, took, took2 }; if (/^no/.test(sw)) note("no Swap menu on the 2nd exercise card"); swapDone = true;
          await p.evaluate(() => document.querySelectorAll(".sheet.on [data-act$=close], .sheet.on .iconbtn").forEach(b => b.click())); await wait(300);
          await ev(`curEx = ${k}; render()`).catch(() => {}); await wait(250);
        }
        for (let s = 0; s < Math.min(sets || 2, 6); s++) {
          const r = await p.evaluate(([i, s, load]) => {
            const c = document.querySelector('.card[data-i="' + i + '"]'); if (!c) return "no card";
            const set = [...c.querySelectorAll("[data-a=reps],[data-a=repsL]")].map(r => r.closest("[data-k]"))[s]; if (!set) return "no set row " + s;
            const fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
            const ld = c.querySelector("[data-a=load]"); if (ld && !ld.value) { ld.value = String(load); fire(ld, "input"); fire(ld, "change"); }
            set.querySelectorAll("[data-a=reps],[data-a=repsL],[data-a=repsR]").forEach(r => { r.value = "10"; fire(r, "input"); });
            const q = set.querySelector('.rir button[data-v="2"]'); if (q) q.click(); const sv = set.querySelector("[data-a=save]"); if (!sv) return "no save"; sv.click(); return "ok";
          }, [i, s, startLoad(P, name)]);
          if (r !== "ok") { if (s === 0) note(`could not log a set on ${name} (${d}): ${r}`); break; }
          await wait(120);
        }
      }
      await wait(500);
      const fin = await p.evaluate(() => { if (document.querySelector(".sdone")) return "auto"; const b = document.querySelector(".lastfin,[data-act=finish]"); if (!b) return "none"; b.click(); return "clicked"; });
      await wait(1200);
      const done = await p.evaluate(() => !!document.querySelector(".sdone"));
      if (di === 0) await audit(h, "session-done", dir, res);
      if (!done) note(`no session-done screen after the last set on ${d} (finish: ${fin})`);
      await p.evaluate(() => document.querySelector("#nutshell [data-act=nutclose]")?.click()); await wait(500);
    }
    res.facts.logged = await ev(`rows.filter(r => r.week === 1 && loggedSets(r)).length + " of " + rows.filter(r => r.week === 1).length`).catch(e => String(e));
    // 4. other screens at the end of week 1 (Sunday)
    const sun = await ev(`start ? isoOf(dateForIndex(4 + 6)) : null`).catch(() => null);
    if (sun) await p.clock.setSystemTime(new Date(sun + "T19:00:00"));
    for (const r of ["today", "progress", "progress/review", "progress/strength", "progress/body", "plan", "plan/program", "plan/cardio", "me"]) {
      await p.evaluate(r => location.hash = "#" + r, r); await wait(500); await audit(h, r, dir, res);
    }
    // 5. feedback + privacy
    await p.evaluate(() => location.hash = "#today"); await wait(400);
    const fb = await p.evaluate(() => { const b = document.querySelector("[data-act=feedback]"); if (!b) return "no button"; const r = b.getBoundingClientRect(); b.click(); return r.width > 0 ? "ok" : "hidden"; });
    await wait(600); res.facts.feedback = fb; if (fb !== "ok") note("Feedback button: " + fb);
    if (fb !== "no button") { await audit(h, "feedback", dir, res);
      await p.evaluate(() => { const t = document.getElementById("fbtext"); if (t) { t.value = "Test note from a friend."; t.dispatchEvent(new Event("input", { bubbles: true })); } document.querySelector("[data-act=fbsend]")?.click(); }); await wait(900);
      res.facts.fbAfter = await p.evaluate(() => (document.getElementById("fbsheet")?.innerText || "closed").slice(0, 160)); }
  } catch (e) { res.errs.push("RUNNER: " + (e.message || e)); }
  res.errs.push(...h.errs.slice(0, 12));
  await h.browser.close(); return res;
}
exports.runPersona = runPersona;
if (require.main === module) (async () => {
  const want = process.argv.slice(2), list = exports.PERSONAS.filter(P => !want.length || want.includes(P.n)), out = [];
  for (const P of list) { const t = Date.now(); const r = await runPersona(P); r.secs = Math.round((Date.now() - t) / 1000); out.push(r);
    console.log(`${P.n} ${r.secs}s notes=${r.notes.length} errs=${r.errs.length} ` + r.notes.concat(r.errs).slice(0, 4).join(" | ")); }
  const f = "/tmp/fr/results" + (want.length ? "-" + want.join("_") : "") + ".json"; fs.writeFileSync(f, JSON.stringify(out, null, 1)); console.log("saved " + f);
})();
