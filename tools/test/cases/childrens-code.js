// Children's code audit (22 Dec): high privacy by default for 13 to 17 (ICO Age appropriate design code, standard 7).
// Under 18: no coach role (a coach's clip is shared by public link), no name in a shared session link, and a 13-17 answer with no
// birth date still counts as under 18. For everyone: a clip that the demo library did not take does not stay public.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt;
const who = (s, extra) => Object.assign({}, f3, { ls: { "gl.onboarded": true }, settings: Object.assign({}, f3.settings, { name: "Sam", coachOwn: "samcoach" }, s), ...(extra || {}) });
(async () => {
  let h = await open(who({ age: 16, dob: "2010-06-01", ageOk: { band: "teen", guardian: true } }));
  await h.page.waitForTimeout(700);
  check("16 years old with a coach code typed: role is user, so no filming", await h.ev(`myRole() === "user" && !canFilm()`), await h.ev(`myRole()`));
  check("16 years old: Me has no 'I coach people' field", !(await h.ev(`demoRows().includes("pCoachOwn")`)));
  check("16 years old: Me keeps the Coach code field for clients", await h.ev(`demoRows().includes("pCoach\\"")`));
  check("16 years old: a shared session link has no name", await h.ev(`workoutData(week, day).by`) === "", await h.ev(`workoutData(week, day).by`));
  await h.ev(`settings.dob = ""; settings.age = ""; 1`);
  check("13-17 answer with no birth date or age: counts as under 18", await h.ev(`u18() && calmMode() && myRole() === "user"`));
  check("16 years old: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open(who({ age: 30, dob: "1996-06-01", ageOk: { band: "adult" } }));
  await h.page.waitForTimeout(700);
  check("adult with a coach code: role is coach", await h.ev(`myRole() === "coach" && canFilm()`), await h.ev(`myRole()`));
  check("adult: Me has the 'I coach people' field", await h.ev(`demoRows().includes("pCoachOwn")`));
  check("adult: a shared session link keeps the name", await h.ev(`workoutData(week, day).by`) === "Sam");
  // the library refuses the row (no edit access): the public link the app just opened is closed again
  const calls = await h.ev(`(async () => { const log = []; const of = window.fetch, og = gfetch;
    gfetch = async (u, o = {}) => { log.push((o.method || "GET") + " " + u.replace(/^.*files\\//, "")); return { ok: true, json: async () => ({}) }; };
    window.fetch = async (u, o = {}) => /sheets\\.googleapis/.test(u) ? { ok: false, status: 403, json: async () => ({}) } : of(u, o);
    const msg = await demoPublish("CLIP1", "Bench press", "", "setup", true); gfetch = og; window.fetch = of; return { msg, log }; })()`);
  check("library refused the clip: an error is shown", /cannot write/.test(calls.msg), calls.msg);
  check("library refused the clip: public link opened, then closed", calls.log.length === 2 && /^POST CLIP1\/permissions$/.test(calls.log[0]) && /^DELETE CLIP1\/permissions\/anyoneWithLink$/.test(calls.log[1]), calls.log);
  const again = await h.ev(`(async () => { const log = []; const of = window.fetch, og = gfetch; demoLib.rows.push({ row: 9, owner: "samcoach", ex: "bench press", mach: "", tier: "setup", clip: "CLIP2" });
    gfetch = async (u, o = {}) => { log.push((o.method || "GET") + " " + u.replace(/^.*files\\//, "")); return { ok: true, json: async () => ({}) }; };
    window.fetch = async (u, o = {}) => /sheets\\.googleapis/.test(u) ? { ok: false, status: 500, json: async () => ({}) } : of(u, o);
    await demoPublish("CLIP2", "Bench press", "", "opt", true);
    window.fetch = async (u, o = {}) => { if (/sheets\\.googleapis/.test(u)) throw { code: "offline" }; return of(u, o); };
    await demoPublish("CLIP3", "Bench press", "", "opt", true); gfetch = og; window.fetch = of; return log; })()`);
  check("failed publish of a clip already in the library: its public link stays open", !again.includes("DELETE CLIP2/permissions/anyoneWithLink"), again);
  check("no connection after the link opened: the link is closed", again.includes("DELETE CLIP3/permissions/anyoneWithLink"), again);
  check("adult: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
